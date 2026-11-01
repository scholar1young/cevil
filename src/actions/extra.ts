"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { projectUpdates, projects } from "@/db/schema";
import { audit, requirePermission, type SessionUser } from "@/lib/auth";
import { canAccessWard } from "@/lib/scope";
import { str } from "@/lib/utils";
import type { ActionResult } from "@/lib/action-result";

export async function addProjectUpdateAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("projects.edit");
  } catch {
    return { ok: false, message: "Your role cannot add project timeline entries." };
  }
  const projectId = Number(formData.get("projectId"));
  const title = str(formData.get("title"));
  const body = str(formData.get("body"));
  if (!projectId || title.length < 3) return { ok: false, message: "Enter a timeline title." };
  const rows = await db.select({ wardId: projects.wardId, title: projects.title }).from(projects).where(eq(projects.id, projectId)).limit(1);
  if (!rows[0] || !canAccessWard(user, rows[0].wardId)) return { ok: false, message: "Project not found in your scope." };
  await db.insert(projectUpdates).values({
    projectId,
    authorId: user.id,
    kind: "note",
    title,
    body: body || null,
    isPublic: false,
  });
  await audit(user, "project.update_note", "project", projectId, { title });
  revalidatePath(`/app/projects/${projectId}`);
  return { ok: true, message: "Timeline entry added." };
}
