import { timingSafeEqual } from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { complaintUpdates, complaints, wards } from "@/db/schema";
import { clientIdentifier, rateLimit } from "@/lib/auth";
import { humanize } from "@/lib/constants";

export async function POST(request: Request) {
  const ip = await clientIdentifier();
  const limit = await rateLimit("track", ip, 20, 600);
  if (!limit.allowed) return Response.json({ ok: false, message: "Too many lookups. Wait a few minutes." }, { status: 429 });

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ ok: false, message: "Malformed request." }, { status: 400 });
  }
  const ref = String(body.ref ?? "").trim().toUpperCase();
  const token = String(body.token ?? "").trim();
  if (!ref || !token) return Response.json({ ok: false, message: "Enter both the reference number and the tracking key." }, { status: 400 });

  const rows = await db
    .select({
      id: complaints.id,
      ref: complaints.ref,
      trackingToken: complaints.trackingToken,
      category: complaints.category,
      description: complaints.description,
      status: complaints.status,
      priority: complaints.priority,
      createdAt: complaints.createdAt,
      resolvedAt: complaints.resolvedAt,
      resolutionSummary: complaints.resolutionSummary,
      wardName: wards.name,
    })
    .from(complaints)
    .leftJoin(wards, eq(wards.id, complaints.wardId))
    .where(eq(complaints.ref, ref))
    .limit(1);
  const complaint = rows[0];
  const generic = { ok: false as const, message: "No report matches that reference and tracking key. Check both values and try again." };
  if (!complaint) return Response.json(generic, { status: 404 });
  const a = Buffer.from(complaint.trackingToken);
  const b = Buffer.from(token);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return Response.json(generic, { status: 404 });

  const updates = await db
    .select({ body: complaintUpdates.body, statusChange: complaintUpdates.statusChange, createdAt: complaintUpdates.createdAt })
    .from(complaintUpdates)
    .where(and(eq(complaintUpdates.complaintId, complaint.id), eq(complaintUpdates.isPublic, true)))
    .orderBy(asc(complaintUpdates.createdAt));

  return Response.json({
    ok: true,
    complaint: {
      ref: complaint.ref,
      category: humanize(complaint.category),
      description: complaint.description,
      status: complaint.status,
      statusLabel: humanize(complaint.status),
      priority: complaint.priority,
      ward: complaint.wardName ?? "Not specified",
      submittedAt: complaint.createdAt,
      resolvedAt: complaint.resolvedAt,
      resolutionSummary: complaint.resolutionSummary,
      updates: updates.map((update) => ({
        body: update.body,
        status: update.statusChange ? humanize(update.statusChange) : null,
        at: update.createdAt,
      })),
    },
  });
}
