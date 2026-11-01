import { can, getCurrentUser, requireUser } from "@/lib/auth";
import { getBranding, getSetting } from "@/lib/settings";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { PageHeader, Alert } from "@/components/ui";
import { BrandingForm, ChangePasswordForm, NotificationSettingsForm, ProfileForm } from "@/components/forms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Profile and settings" };

export default async function SettingsPage() {
  await requireUser();
  const user = await getCurrentUser();
  if (!user) return null;
  const [branding, preferences, profileRows] = await Promise.all([
    getBranding(),
    getSetting<{ emailEnabled?: boolean; digest?: string; escalateUrgentAfterHours?: number; escalateToChairmanHours?: number; quietHours?: string }>("notifications", {}),
    db.select({ name: users.name, title: users.title, phone: users.phone }).from(users).where(eq(users.id, user.id)).limit(1),
  ]);
  const profile = profileRows[0];
  const canConfigure = can(user, "settings.manage");
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader eyebrow="Account" title="Profile and settings" description="Your account details, security, institutional configuration and notification preferences." />
      <div className="grid gap-3 md:grid-cols-2">
        <section className="card p-3.5">
          <h2 className="mb-2 text-[12.5px] font-semibold text-ink-900">Your profile</h2>
          <ProfileForm name={profile?.name ?? user.name} title={profile?.title ?? user.title} phone={profile?.phone ?? null} />
        </section>
        <section className="card p-3.5">
          <h2 className="mb-2 text-[12.5px] font-semibold text-ink-900">Password</h2>
          <ChangePasswordForm />
          <p className="mt-2 text-[10px] leading-relaxed text-ink-500">Changing your password revokes other active sessions. Sessions expire after seven days.</p>
        </section>
        {canConfigure && (
          <>
            <section className="card p-3.5 md:col-span-2">
              <h2 className="mb-2 text-[12.5px] font-semibold text-ink-900">Institutional details</h2>
              <p className="mb-3 text-[10.5px] leading-relaxed text-ink-500">These values drive the public portal. Do not enter invented ward data, achievements or population figures.</p>
              <BrandingForm branding={branding} />
            </section>
            <section className="card p-3.5">
              <h2 className="mb-2 text-[12.5px] font-semibold text-ink-900">Notifications and escalation</h2>
              <NotificationSettingsForm value={preferences} />
            </section>
            <section className="card p-3.5">
              <h2 className="mb-2 text-[12.5px] font-semibold text-ink-900">Security and data</h2>
              <ul className="space-y-1.5 text-[11px] leading-relaxed text-ink-600">
                <li>• Role and ward scope are enforced on the server for every request.</li>
                <li>• Private media is served through short-lived signed links; storage keys are never public.</li>
                <li>• Authentication and public submission endpoints are rate limited.</li>
                <li>• Audit records are append-only from within the application.</li>
                <li>• Configure DATABASE_URL, MEDIA_SIGNING_SECRET and DEMO_MODE as deployment secrets.</li>
              </ul>

            </section>
          </>
        )}
        {!canConfigure && (
          <section className="card p-3.5 md:col-span-2">
            <h2 className="mb-2 text-[12.5px] font-semibold text-ink-900">Install Cevil on your phone</h2>
            <ol className="space-y-1 text-[11px] leading-relaxed text-ink-600">
              <li>1. Open this site in your mobile browser and sign in.</li>
              <li>2. Use the browser menu and choose “Add to home screen” or “Install app”.</li>
              <li>3. Open Cevil from the home screen before field work so the shell is available offline.</li>
              <li>4. Reports saved while offline remain in your device outbox until you tap Sync now.</li>
            </ol>
            <Alert tone="warning" title="Protect unsynced work">Clearing browser data before syncing will delete queued reports. Export unsynced reports if you are switching devices.</Alert>
          </section>
        )}
      </div>
    </div>
  );
}
