import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { publicPriorities, settings } from "@/db/schema";

import { DEFAULT_BRANDING, SETTINGS_KEY, type Branding } from "@/lib/branding";

export { DEFAULT_BRANDING, SETTINGS_KEY };
export type { Branding };

export async function getBranding(): Promise<Branding> {
  const rows = await db.select().from(settings).where(eq(settings.key, SETTINGS_KEY)).limit(1);
  const stored = (rows[0]?.value ?? {}) as Partial<Branding>;
  return { ...DEFAULT_BRANDING, ...stored };
}

export async function saveBranding(next: Partial<Branding>) {
  const current = await getBranding();
  const merged = { ...current, ...next };
  await db
    .insert(settings)
    .values({ key: SETTINGS_KEY, value: merged })
    .onConflictDoUpdate({ target: settings.key, set: { value: merged, updatedAt: new Date() } });
  return merged;
}

export async function getPublicPriorities() {
  return db.select().from(publicPriorities).where(eq(publicPriorities.isActive, true)).orderBy(asc(publicPriorities.position));
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const rows = await db.select().from(settings).where(eq(settings.key, key)).limit(1);
  return (rows[0]?.value as T) ?? fallback;
}

export async function setSetting(key: string, value: unknown) {
  await db
    .insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
}
