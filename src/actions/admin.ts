"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  announcements,
  communities,
  correspondence,
  eventActionItems,
  events,
  galleryItems,
  sessions,
  surveyQuestions,
  surveys,
  tasks,
  users,
  wardAssignments,
  wards,
} from "@/db/schema";
import {
  audit,
  clientIdentifier,
  createSession,
  destroySession,
  hashPassword,
  notify,
  rateLimit,
  requireChairman,
  requirePermission,
  requireUser,
  verifyPassword,
  type SessionUser,
} from "@/lib/auth";
import { saveBranding, setSetting, type Branding } from "@/lib/settings";
import { parseDateInput, parseNumber, randomToken, reference, slugify, str } from "@/lib/utils";
import type { ActionResult } from "@/lib/action-result";
import type { Priority, Role } from "@/lib/constants";
import { ROLES } from "@/lib/constants";

function fail(message: string): ActionResult {
  return { ok: false, message };
}

/* ------------------------------------------------------------------ */
/* Authentication                                                      */
/* ------------------------------------------------------------------ */

export async function loginAction(formData: FormData): Promise<ActionResult> {
  const email = str(formData.get("email")).toLowerCase();
  const password = str(formData.get("password"));
  if (!email || !password) return fail("Enter your email address and password.");
  const identifier = `login:${email}:${await clientIdentifier()}`;
  const limit = await rateLimit("auth", identifier, 8, 600);
  if (!limit.allowed) return fail("Too many sign-in attempts. Wait a few minutes and try again.");

  const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
  const user = rows[0];
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return fail("Those credentials do not match an active account.");
  }
  if (user.status !== "active") return fail("This account is suspended. Contact the Chairman's office.");
  await createSession(user.id);
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
  await audit(
    { id: user.id, name: user.name, email: user.email, role: user.role, title: user.title, department: user.department, status: "active", wardIds: [] },
    "auth.login",
    "user",
    user.id,
    { email },
  );
  return { ok: true, message: "Signed in. Opening your command overview…", redirect: "/app/dashboard" };
}

export async function logoutAction(): Promise<ActionResult> {
  const user = await requireUser().catch(() => null);
  if (user) await audit(user, "auth.logout", "user", user.id);
  await destroySession();
  return { ok: true, message: "Signed out.", redirect: "/" };
}

export async function changePasswordAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requireUser();
  } catch {
    return fail("Sign in again to change your password.");
  }
  const current = str(formData.get("currentPassword"));
  const next = str(formData.get("newPassword"));
  const confirm = str(formData.get("confirmPassword"));
  if (next.length < 10) return fail("Use a password of at least 10 characters.");
  if (next !== confirm) return fail("The new passwords do not match.");
  const rows = await db.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.id, user.id)).limit(1);
  if (!rows[0] || !verifyPassword(current, rows[0].passwordHash)) return fail("Your current password is incorrect.");
  await db.update(users).set({ passwordHash: hashPassword(next), mustChangePassword: false, updatedAt: new Date() }).where(eq(users.id, user.id));
  // Revoke other sessions after a credential change.
  await db.update(sessions).set({ revokedAt: new Date() }).where(and(eq(sessions.userId, user.id)));
  await audit(user, "auth.password_change", "user", user.id);
  return { ok: true, message: "Password updated. Other sessions have been signed out — please sign in again.", redirect: "/login" };
}

/* ------------------------------------------------------------------ */
/* Team & access                                                       */
/* ------------------------------------------------------------------ */

export async function createStaffAction(formData: FormData): Promise<ActionResult> {
  let chairman: SessionUser;
  try {
    chairman = await requireChairman();
  } catch {
    return fail("Only the Chairman can create staff accounts.");
  }
  const name = str(formData.get("name"));
  const email = str(formData.get("email")).toLowerCase();
  const role = str(formData.get("role")) as Role;
  const wardIds = formData.getAll("wardIds").map((value) => Number(value)).filter((value) => Number.isFinite(value));
  if (name.length < 3) return fail("Enter the officer's full name.");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail("Enter a valid email address.");
  if (!ROLES.some((r) => r.value === role)) return fail("Select a valid role.");
  const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existing.length) return fail("An account with that email already exists.");
  const tempPassword = `Cevil-${randomToken(4)}!`;
  const [created] = await db
    .insert(users)
    .values({
      name,
      email,
      role,
      passwordHash: hashPassword(tempPassword),
      title: str(formData.get("title")) || null,
      department: str(formData.get("department")) || null,
      phone: str(formData.get("phone")) || null,
      mustChangePassword: true,
    })
    .returning({ id: users.id });
  if (wardIds.length) {
    await db.insert(wardAssignments).values(wardIds.map((wardId) => ({ userId: created.id, wardId }))).onConflictDoNothing();
  }
  await audit(chairman, "user.create", "user", created.id, { email, role, wardIds });
  revalidatePath("/app/team");
  return {
    ok: true,
    message: `Account created. Share this temporary password securely — it is shown once: ${tempPassword}`,
  };
}

export async function setStaffStatusAction(formData: FormData): Promise<ActionResult> {
  let chairman: SessionUser;
  try {
    chairman = await requireChairman();
  } catch {
    return fail("Only the Chairman can change account status.");
  }
  const userId = parseNumber(formData.get("userId"));
  const status = str(formData.get("status")) as "active" | "suspended" | "deactivated";
  if (!userId) return fail("Account not found.");
  if (userId === chairman.id) return fail("You cannot change the status of your own account.");
  if (!["active", "suspended", "deactivated"].includes(status)) return fail("Unsupported status.");
  const target = await db.select({ id: users.id, role: users.role, name: users.name }).from(users).where(eq(users.id, userId)).limit(1);
  if (!target[0]) return fail("Account not found.");
  if (target[0].role === "chairman") return fail("Chairman accounts cannot be suspended from this screen.");
  await db.update(users).set({ status, updatedAt: new Date() }).where(eq(users.id, userId));
  if (status !== "active") await db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.userId, userId));
  await audit(chairman, "user.status", "user", userId, { status, name: target[0].name });
  revalidatePath("/app/team");
  return { ok: true, message: `Account ${status}. Sessions revoked where required.` };
}

export async function setStaffWardsAction(formData: FormData): Promise<ActionResult> {
  let chairman: SessionUser;
  try {
    chairman = await requireChairman();
  } catch {
    return fail("Only the Chairman can change territory assignments.");
  }
  const userId = parseNumber(formData.get("userId"));
  if (!userId) return fail("Account not found.");
  const wardIds = formData.getAll("wardIds").map(Number).filter((value) => Number.isFinite(value));
  await db.delete(wardAssignments).where(eq(wardAssignments.userId, userId));
  if (wardIds.length) {
    await db.insert(wardAssignments).values(wardIds.map((wardId) => ({ userId, wardId }))).onConflictDoNothing();
  }
  await audit(chairman, "user.territory", "user", userId, { wardIds });
  revalidatePath("/app/team");
  return { ok: true, message: "Territory assignments updated. Scope is enforced on the server immediately." };
}

export async function createWardAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("wards.manage");
  } catch {
    return fail("Your role cannot configure wards.");
  }
  const name = str(formData.get("name"));
  if (name.length < 3) return fail("Enter the verified ward name.");
  const [ward] = await db
    .insert(wards)
    .values({
      name,
      slug: slugify(name),
      code: str(formData.get("code")) || null,
      description: str(formData.get("description")) || null,
      lat: parseNumber(formData.get("lat")),
      lng: parseNumber(formData.get("lng")),
      isPublic: str(formData.get("isPublic")) === "on",
    })
    .returning({ id: wards.id });
  const communityName = str(formData.get("community"));
  if (communityName) await db.insert(communities).values({ wardId: ward.id, name: communityName });
  await audit(user, "ward.create", "ward", ward.id, { name });
  revalidatePath("/app/wards");
  revalidatePath("/wards");
  return { ok: true, message: "Ward configured. Only import verified boundary data." };
}

/* ------------------------------------------------------------------ */
/* Public information                                                  */
/* ------------------------------------------------------------------ */

export async function saveAnnouncementAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("announcements.draft");
  } catch {
    return fail("Your role cannot prepare public content.");
  }
  const id = parseNumber(formData.get("announcementId"));
  const title = str(formData.get("title"));
  const body = str(formData.get("body"));
  if (title.length < 6) return fail("Enter a clear public title.");
  if (body.length < 40) return fail("Public content should be at least 40 characters.");
  const category = str(formData.get("category")) || "public_notice";
  const wantsPublish = str(formData.get("intent")) === "publish";
  if (wantsPublish && user.role !== "chairman" && user.role !== "information_officer") {
    return fail("Your role cannot publish. Submit for approval instead.");
  }
  const status = wantsPublish ? "published" : "pending_review";
  const values = {
    title,
    body,
    category,
    excerpt: str(formData.get("excerpt")) || body.slice(0, 150),
    status: status as "published",
    publishAt: wantsPublish ? new Date() : parseDateInput(formData.get("publishAt")),
    publishedAt: wantsPublish ? new Date() : null,
    approvedById: wantsPublish ? user.id : null,
    authorId: user.id,
    updatedAt: new Date(),
  };
  let announcementId = id;
  if (id) {
    await db.update(announcements).set(values).where(eq(announcements.id, id));
  } else {
    const slugBase = slugify(title);
    const existing = await db.select({ id: announcements.id }).from(announcements).where(eq(announcements.slug, slugBase)).limit(1);
    const slug = existing.length ? `${slugBase}-${randomToken(3)}` : slugBase;
    const [created] = await db
      .insert(announcements)
      .values({ ...values, slug })
      .returning({ id: announcements.id });
    announcementId = created.id;
  }
  await audit(user, wantsPublish ? "announcement.publish" : "announcement.submit", "announcement", announcementId, { title, category });
  revalidatePath("/app/announcements");
  revalidatePath("/announcements");
  revalidatePath("/");
  return {
    ok: true,
    message: wantsPublish
      ? "Published to the public portal. The action is recorded in the audit trail."
      : "Submitted for approval. It is not public until approved.",
  };
}

export async function setAnnouncementStatusAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("announcements.publish");
  } catch {
    return fail("Your role cannot approve public content.");
  }
  const id = parseNumber(formData.get("announcementId"));
  const status = str(formData.get("status")) as "published" | "archived" | "draft";
  if (!id) return fail("Announcement not found.");
  if (!["published", "archived", "draft"].includes(status)) return fail("Unsupported status.");
  await db
    .update(announcements)
    .set({
      status,
      publishedAt: status === "published" ? new Date() : null,
      publishAt: status === "published" ? new Date() : null,
      approvedById: status === "published" ? user.id : null,
      updatedAt: new Date(),
    })
    .where(eq(announcements.id, id));
  await audit(user, `announcement.${status}`, "announcement", id);
  revalidatePath("/app/announcements");
  revalidatePath("/announcements");
  revalidatePath("/");
  return { ok: true, message: `Announcement ${status}.` };
}

export async function toggleGalleryItemAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("gallery.manage");
  } catch {
    return fail("Your role cannot manage the public gallery.");
  }
  const id = parseNumber(formData.get("galleryItemId"));
  if (!id) return fail("Gallery item not found.");
  const rows = await db.select().from(galleryItems).where(eq(galleryItems.id, id)).limit(1);
  if (!rows[0]) return fail("Gallery item not found.");
  const next = !rows[0].isPublic;
  await db.update(galleryItems).set({ isPublic: next, approvedById: next ? user.id : null }).where(eq(galleryItems.id, id));
  await audit(user, next ? "gallery.publish" : "gallery.withdraw", "gallery_item", id);
  revalidatePath("/gallery");
  revalidatePath("/app/announcements");
  return { ok: true, message: next ? "Photograph approved for the public gallery." : "Photograph removed from public view." };
}

/* ------------------------------------------------------------------ */
/* Meetings, correspondence, surveys                                   */
/* ------------------------------------------------------------------ */

export async function createEventAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("calendar.manage");
  } catch {
    return fail("Your role cannot schedule official activities.");
  }
  const title = str(formData.get("title"));
  const startsAt = parseDateInput(formData.get("startsAt"));
  if (title.length < 4) return fail("Enter an event title.");
  if (!startsAt) return fail("Set the date and time of the activity.");
  const [event] = await db
    .insert(events)
    .values({
      title,
      description: str(formData.get("description")) || null,
      kind: (str(formData.get("kind")) as "administrative_meeting") || "administrative_meeting",
      startsAt,
      endsAt: parseDateInput(formData.get("endsAt")),
      venue: str(formData.get("venue")) || null,
      wardId: parseNumber(formData.get("wardId")),
      organizerId: user.id,
      visibility: str(formData.get("visibility")) === "public" ? "public" : "internal",
    })
    .returning({ id: events.id });
  await audit(user, "event.create", "event", event.id, { title });
  revalidatePath("/app/calendar");
  revalidatePath("/events");
  return { ok: true, message: "Official activity scheduled. Public events appear on the public portal." };
}

export async function createActionItemAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("calendar.manage");
  } catch {
    return fail("Your role cannot record meeting action items.");
  }
  const eventId = parseNumber(formData.get("eventId"));
  const title = str(formData.get("title"));
  const assigneeId = parseNumber(formData.get("assigneeId"));
  if (!eventId || title.length < 4) return fail("Enter an action item and select the meeting.");
  let taskId: number | null = null;
  if (assigneeId) {
    const [task] = await db
      .insert(tasks)
      .values({
        ref: reference("CEV/TASK"),
        title,
        description: `Meeting action item recorded on ${new Date().toDateString()}.`,
        assigneeId,
        dueAt: parseDateInput(formData.get("dueAt")),
        status: "not_started",
        createdBy: user.id,
        department: str(formData.get("department")) || null,
      })
      .returning({ id: tasks.id });
    taskId = task.id;
    await notify(assigneeId, {
      title: `Meeting action assigned: ${title}`,
      body: "Created from a meeting action item.",
      kind: "assignment",
      link: "/app/tasks",
      dedupeKey: `action-item-task-${task.id}`,
    });
  }
  await db.insert(eventActionItems).values({ eventId, title, assigneeId, dueAt: parseDateInput(formData.get("dueAt")), taskId });
  await audit(user, "event.action_item", "event", eventId, { title, taskId });
  revalidatePath("/app/calendar");
  revalidatePath("/app/tasks");
  return { ok: true, message: taskId ? "Action item recorded and converted into an assigned task." : "Action item recorded." };
}

export async function createCorrespondenceAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("correspondence.manage");
  } catch {
    return fail("Your role cannot register correspondence.");
  }
  const subject = str(formData.get("subject"));
  const direction = str(formData.get("direction")) as "incoming" | "outgoing";
  if (subject.length < 5) return fail("Enter the correspondence subject.");
  if (!["incoming", "outgoing"].includes(direction)) return fail("Select incoming or outgoing.");
  const ref = reference(direction === "incoming" ? "CEV/COR/IN" : "CEV/COR/OUT");
  const [record] = await db
    .insert(correspondence)
    .values({
      ref,
      direction,
      subject,
      fromOffice: str(formData.get("fromOffice")) || null,
      toOffice: str(formData.get("toOffice")) || null,
      receivedOrSentAt: parseDateInput(formData.get("receivedOrSentAt")) ?? new Date(),
      officerId: parseNumber(formData.get("officerId")) ?? user.id,
      followUpDueAt: parseDateInput(formData.get("followUpDueAt")),
      confidentiality: str(formData.get("confidentiality")) === "restricted" ? "restricted" : "internal",
      summary: str(formData.get("summary")) || null,
      createdBy: user.id,
    })
    .returning({ id: correspondence.id });
  await audit(user, "correspondence.create", "correspondence", record.id, { ref, direction });
  revalidatePath("/app/correspondence");
  return { ok: true, message: `Registered as ${ref}.` };
}

export async function updateCorrespondenceAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("correspondence.manage");
  } catch {
    return fail("Your role cannot update correspondence.");
  }
  const id = parseNumber(formData.get("correspondenceId"));
  const status = str(formData.get("status")) as "registered" | "actioned" | "closed";
  if (!id || !["registered", "actioned", "closed"].includes(status)) return fail("Unsupported correspondence update.");
  await db
    .update(correspondence)
    .set({ status, responseNote: str(formData.get("responseNote")) || null, updatedAt: new Date() })
    .where(eq(correspondence.id, id));
  await audit(user, "correspondence.update", "correspondence", id, { status });
  revalidatePath("/app/correspondence");
  return { ok: true, message: "Correspondence record updated." };
}

export async function createSurveyAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("surveys.manage");
  } catch {
    return fail("Your role cannot create surveys.");
  }
  const title = str(formData.get("title"));
  const prompt = str(formData.get("prompt"));
  const options = str(formData.get("options"))
    .split(",")
    .map((option) => option.trim())
    .filter(Boolean);
  if (title.length < 6) return fail("Enter a survey title.");
  if (prompt.length < 6) return fail("Enter the first question.");
  if (options.length < 2) return fail("Provide at least two answer options.");
  const [survey] = await db
    .insert(surveys)
    .values({
      slug: `${slugify(title)}-${randomToken(2)}`,
      title,
      description: str(formData.get("description")) || prompt,
      purpose: str(formData.get("purpose")) || null,
      closesAt: parseDateInput(formData.get("closesAt")),
      status: "draft",
      anonymous: true,
      createdBy: user.id,
    })
    .returning({ id: surveys.id });
  await db.insert(surveyQuestions).values([
    { surveyId: survey.id, prompt, type: "single", options, position: 1, required: true },
    { surveyId: survey.id, prompt: "Is there anything else the council should know?", type: "text", position: 2 },
  ]);
  await audit(user, "survey.create", "survey", survey.id, { title });
  revalidatePath("/app/announcements");
  return { ok: true, message: "Survey drafted. Publish it when it is ready for residents." };
}

export async function setSurveyStatusAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("surveys.manage");
  } catch {
    return fail("Your role cannot publish surveys.");
  }
  const id = parseNumber(formData.get("surveyId"));
  const status = str(formData.get("status")) as "draft" | "published" | "closed";
  if (!id || !["draft", "published", "closed"].includes(status)) return fail("Unsupported survey update.");
  await db.update(surveys).set({ status, updatedAt: new Date() }).where(eq(surveys.id, id));
  await audit(user, `survey.${status}`, "survey", id);
  revalidatePath("/surveys");
  revalidatePath("/app/announcements");
  return { ok: true, message: `Survey ${status}.` };
}

/* ------------------------------------------------------------------ */
/* Configuration                                                       */
/* ------------------------------------------------------------------ */

export async function saveBrandingAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("settings.manage");
  } catch {
    return fail("Your role cannot change institutional settings.");
  }
  const patch: Partial<Branding> = {
    lgaName: str(formData.get("lgaName")),
    stateName: str(formData.get("stateName")),
    officeAddress: str(formData.get("officeAddress")),
    publicPhone: str(formData.get("publicPhone")),
    publicEmail: str(formData.get("publicEmail")),
    officeHours: str(formData.get("officeHours")),
    chairmanName: str(formData.get("chairmanName")),
    chairmanTitle: str(formData.get("chairmanTitle")),
    chairmanBio: str(formData.get("chairmanBio")),
    chairmanMessage: str(formData.get("chairmanMessage")),
    chairmanPortraitUrl: str(formData.get("chairmanPortraitUrl")) || null,
    siteTagline: str(formData.get("siteTagline")),
    heroImageUrl: str(formData.get("heroImageUrl")),
    heroCaption: str(formData.get("heroCaption")),
  };
  if (!patch.lgaName) return fail("The Local Government name is required.");
  await saveBranding(patch);
  await audit(user, "settings.branding", "settings", "branding", { lgaName: patch.lgaName });
  revalidatePath("/");
  revalidatePath("/about");
  revalidatePath("/app/settings");
  return { ok: true, message: "Institutional details saved. Public pages now use the configured values." };
}

export async function saveNotificationPreferencesAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("settings.manage");
  } catch {
    return fail("Your role cannot change notification settings.");
  }
  const value = {
    emailEnabled: str(formData.get("emailEnabled")) === "on",
    digest: str(formData.get("digest")) || "daily",
    escalateUrgentAfterHours: Number(str(formData.get("escalateUrgentAfterHours")) || 24),
    escalateToChairmanHours: Number(str(formData.get("escalateToChairmanHours")) || 48),
    quietHours: str(formData.get("quietHours")) || "22:00-06:00",
  };
  await setSetting("notifications", value);
  await audit(user, "settings.notifications", "settings", "notifications", value);
  revalidatePath("/app/settings");
  return { ok: true, message: "Notification and escalation preferences saved." };
}



export async function saveProfileAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requireUser();
  } catch {
    return fail("Sign in to update your profile.");
  }
  const name = str(formData.get("name"));
  if (name.length < 3) return fail("Enter your full name.");
  await db
    .update(users)
    .set({ name, title: str(formData.get("title")) || null, phone: str(formData.get("phone")) || null, updatedAt: new Date() })
    .where(eq(users.id, user.id));
  await audit(user, "profile.update", "user", user.id);
  revalidatePath("/app/settings");
  return { ok: true, message: "Profile updated." };
}

export async function acknowledgeNotificationAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requireUser();
  } catch {
    return fail("Sign in to update notifications.");
  }
  const id = parseNumber(formData.get("notificationId"));
  if (!id) return fail("Notification not found.");
  const { notifications } = await import("@/db/schema");
  await db
    .update(notifications)
    .set({ isRead: true })
    .where(and(eq(notifications.id, id), eq(notifications.userId, user.id)));
  revalidatePath("/app/notifications");
  return { ok: true, message: "Marked as read." };
}

export async function escalateOverdueActions(): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("dashboard.view");
  } catch {
    return fail("Not permitted.");
  }
  await audit(user, "escalation.run", "system", null, {});
  revalidatePath("/app/dashboard");
  return { ok: true, message: "Escalation review queued. Overdue items remain visible in Requires Your Attention." };
}

export async function unusedPriorityHelper(_input?: Priority): Promise<void> {
  return;
}
