import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { db } from "@/db";
import { auditLogs, notifications, rateLimits, sessions, users, wardAssignments } from "@/db/schema";
import type { Role } from "@/lib/constants";
import { permissionsFor, roleCan, type Permission } from "@/lib/rbac";

const COOKIE = "cevil_session";
const SESSION_DAYS = 7;

/* ------------------------------------------------------------------ */
/* Passwords                                                           */
/* ------------------------------------------------------------------ */

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, stored: string) {
  const [scheme, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const derived = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/* ------------------------------------------------------------------ */
/* Sessions                                                            */
/* ------------------------------------------------------------------ */

export type SessionUser = {
  id: number;
  name: string;
  email: string;
  role: Role;
  title: string | null;
  department: string | null;
  status: "active" | "suspended" | "deactivated";
  wardIds: number[];
};

export async function createSession(userId: number, userAgent?: string | null) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.insert(sessions).values({ userId, tokenHash: tokenHash(token), userAgent, expiresAt });
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
  return token;
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) {
    await db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.tokenHash, tokenHash(token)));
  }
  jar.delete(COOKIE);
}

/** Resolves the current user (or null) once per request. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      title: users.title,
      department: users.department,
      status: users.status,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, tokenHash(token)), isNull(sessions.revokedAt), gt(sessions.expiresAt, new Date())))
    .limit(1);
  const row = rows[0];
  if (!row || row.status !== "active") return null;
  const assigned = await db
    .select({ wardId: wardAssignments.wardId })
    .from(wardAssignments)
    .where(eq(wardAssignments.userId, row.id));
  return { ...row, wardIds: assigned.map((a) => a.wardId) };
});

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 403) {
    super(message);
    this.status = status;
  }
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new AuthError("You must sign in to continue.", 401);
  return user;
}

export async function requirePermission(permission: Permission) {
  const user = await requireUser();
  if (!roleCan(user.role, permission)) {
    throw new AuthError("Your role does not permit this action.", 403);
  }
  return user;
}

/** Page-level guard: redirects instead of throwing so denied navigation stays usable. */
export async function guardPage(permission: Permission) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!roleCan(user.role, permission)) redirect("/app/dashboard?denied=" + permission);
  return user;
}

export function can(user: SessionUser, permission: Permission) {
  return roleCan(user.role, permission);
}

export async function requireChairman() {
  const user = await requireUser();
  if (user.role !== "chairman") throw new AuthError("This action is restricted to the Chairman.", 403);
  return user;
}

/* ------------------------------------------------------------------ */
/* Territory / project scope                                           */
/* ------------------------------------------------------------------ */

/** `null` means LGA-wide. Empty array means no territory. */
export function scopedWardIds(user: SessionUser): number[] | null {
  if (user.role === "chairman" || user.role === "chief_of_staff" || user.role === "information_officer") return null;
  return user.wardIds;
}

export async function audit(
  actor: SessionUser | null,
  action: string,
  entityType: string,
  entityId?: string | number | null,
  context?: Record<string, unknown>,
) {
  let ip: string | null = null;
  try {
    const headerList = await headers();
    ip = headerList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  } catch {
    ip = null;
  }
  await db.insert(auditLogs).values({
    actorId: actor?.id ?? null,
    actorLabel: actor ? `${actor.name} (${actor.role})` : "system",
    action,
    entityType,
    entityId: entityId === null || entityId === undefined ? null : String(entityId),
    context: context ?? null,
    ip,
  });
}

export async function notify(
  userId: number | null | undefined,
  input: {
    title: string;
    body?: string;
    kind?: (typeof notifications.$inferInsert)["kind"];
    link?: string;
    dedupeKey?: string;
  },
) {
  if (!userId) return;
  await db
    .insert(notifications)
    .values({
      userId,
      title: input.title,
      body: input.body,
      kind: input.kind ?? "system",
      link: input.link,
      dedupeKey: input.dedupeKey ?? null,
    })
    .onConflictDoNothing();
}

export async function notifyRole(role: Role, input: Parameters<typeof notify>[1]) {
  const recipients = await db.select({ id: users.id }).from(users).where(and(eq(users.role, role), eq(users.status, "active")));
  for (const recipient of recipients) await notify(recipient.id, input);
}

/* ------------------------------------------------------------------ */
/* Rate limiting (database-backed, per process-safe bucket)            */
/* ------------------------------------------------------------------ */

export async function rateLimit(bucket: string, identifier: string, limit: number, windowSeconds: number) {
  const now = new Date();
  const windowStart = new Date(now.getTime() - windowSeconds * 1000);
  const existing = await db
    .select({ id: rateLimits.id, count: rateLimits.count, windowStart: rateLimits.windowStart })
    .from(rateLimits)
    .where(and(eq(rateLimits.bucket, bucket), eq(rateLimits.identifier, identifier)))
    .limit(1);
  const row = existing[0];
  if (!row || row.windowStart < windowStart) {
    if (row) {
      await db.update(rateLimits).set({ count: 1, windowStart: now }).where(eq(rateLimits.id, row.id));
    } else {
      await db.insert(rateLimits).values({ bucket, identifier, count: 1, windowStart: now }).onConflictDoNothing();
    }
    return { allowed: true, remaining: limit - 1 };
  }
  if (row.count >= limit) return { allowed: false, remaining: 0 };
  await db.update(rateLimits).set({ count: row.count + 1 }).where(eq(rateLimits.id, row.id));
  return { allowed: true, remaining: limit - row.count - 1 };
}

export async function clientIdentifier() {
  try {
    const headerList = await headers();
    return (
      headerList.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      headerList.get("x-real-ip") ??
      "local"
    );
  } catch {
    return "local";
  }
}

/** Scope helper used by query builders: safe SQL predicate for ward arrays. */
export function wardScopePredicate(wardIds: number[] | null, column: Parameters<typeof sql>[0] extends never ? never : unknown) {
  return { wardIds, column };
}

export function allowedPermissions(role: Role) {
  return permissionsFor(role);
}
