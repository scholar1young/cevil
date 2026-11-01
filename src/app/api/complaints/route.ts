import { eq } from "drizzle-orm";
import { db } from "@/db";
import { complaintUpdates, complaints, users, wardAssignments, wards } from "@/db/schema";
import { audit, clientIdentifier, notify, rateLimit } from "@/lib/auth";
import { COMPLAINT_CATEGORIES } from "@/lib/constants";
import { randomToken, reference } from "@/lib/utils";

export async function POST(request: Request) {
  const ip = await clientIdentifier();
  const limit = await rateLimit("complaint", ip, 6, 3600);
  if (!limit.allowed) {
    return Response.json({ ok: false, message: "Too many submissions from this connection. Please try again later." }, { status: 429 });
  }
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ ok: false, message: "Malformed submission." }, { status: 400 });
  }
  const category = String(body.category ?? "");
  const wardId = Number(body.wardId);
  const description = String(body.description ?? "").trim();
  const locationNote = String(body.locationNote ?? "").trim();
  const contactChannel = ["none", "phone", "email", "sms"].includes(String(body.contactChannel)) ? String(body.contactChannel) : "none";
  const contactValue = String(body.contactValue ?? "").trim();
  const contactName = String(body.contactName ?? "").trim();
  const consent = body.consent === true;

  if (!COMPLAINT_CATEGORIES.includes(category as (typeof COMPLAINT_CATEGORIES)[number])) {
    return Response.json({ ok: false, message: "Choose the type of problem you are reporting." }, { status: 400 });
  }
  if (!Number.isFinite(wardId)) return Response.json({ ok: false, message: "Select the ward where the problem is located." }, { status: 400 });
  const wardRows = await db.select({ id: wards.id }).from(wards).where(eq(wards.id, wardId)).limit(1);
  if (!wardRows[0]) return Response.json({ ok: false, message: "Select a valid ward." }, { status: 400 });
  if (description.length < 20) return Response.json({ ok: false, message: "Describe the problem in at least 20 characters." }, { status: 400 });
  if (description.length > 4000) return Response.json({ ok: false, message: "Keep the description under 4000 characters." }, { status: 400 });
  if (contactChannel !== "none" && contactValue.length < 5) {
    return Response.json({ ok: false, message: "Provide a contact detail for the channel you selected, or choose no contact." }, { status: 400 });
  }
  if (!consent) return Response.json({ ok: false, message: "Please confirm the privacy notice before submitting." }, { status: 400 });

  const ref = reference("CMP");
  const trackingToken = randomToken(18);
  const [created] = await db
    .insert(complaints)
    .values({
      ref,
      trackingToken,
      category,
      wardId,
      locationNote: locationNote || null,
      description,
      contactName: contactName || null,
      contactChannel: contactChannel as "none",
      contactValue: contactValue || null,
      status: "received",
      priority: description.match(/urgent|danger|collapse|injur|child/i) ? "high" : "normal",
      responseDueAt: new Date(Date.now() + 5 * 86_400_000),
      source: "public_portal",
    })
    .returning({ id: complaints.id });

  await db.insert(complaintUpdates).values({
    complaintId: created.id,
    body: "Report received by the Cevil citizen service desk and queued for review.",
    isPublic: true,
    statusChange: "received",
  });

  const managers = await db
    .select({ id: users.id })
    .from(wardAssignments)
    .innerJoin(users, eq(users.id, wardAssignments.userId))
    .where(eq(wardAssignments.wardId, wardId));
  for (const manager of managers) {
    await notify(manager.id, {
      title: `New citizen report: ${ref}`,
      body: description.slice(0, 140),
      kind: "assignment",
      link: `/app/complaints/${created.id}`,
      dedupeKey: `complaint-${created.id}-${manager.id}`,
    });
  }
  await audit(null, "complaint.create", "complaint", created.id, { ref, category, wardId, source: "public_portal" });

  return Response.json({
    ok: true,
    ref,
    trackingToken,
    message: "Your report has been received. Keep the reference and tracking key safe.",
  });
}
