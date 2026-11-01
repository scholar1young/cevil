import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { and, eq, inArray, isNotNull, lt, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { complaints, notifications, projectIssues, tasks } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { APP_NAV, permissionsFor } from "@/lib/rbac";
import { getBranding } from "@/lib/settings";
import { AppShell, type ShellNavItem } from "@/components/app-shell";

export const dynamic = "force-dynamic";

export default async function CommandLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const branding = await getBranding();

  const allowed = permissionsFor(user.role);
  const navItems: ShellNavItem[] = APP_NAV.filter((item) => allowed.includes(item.permission)).map((item) => ({
    href: item.href,
    label: item.label,
    icon: item.icon as ShellNavItem["icon"],
  }));
  navItems.push({ href: "/app/settings", label: "Profile & settings", icon: "shield-check" });

  const [unreadRows, overdueTasks, urgentIssues, overdueComplaints] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(notifications).where(and(eq(notifications.userId, user.id), eq(notifications.isRead, false))),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(tasks)
      .where(and(lt(tasks.dueAt, new Date()), isNotNull(tasks.dueAt), inArray(tasks.status, ["not_started", "in_progress", "awaiting_review", "blocked"]), user.role === "field_officer" ? eq(tasks.assigneeId, user.id) : undefined)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(projectIssues)
      .where(and(inArray(projectIssues.severity, ["urgent", "high"]), inArray(projectIssues.status, ["open", "acknowledged", "in_progress"]))),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(complaints)
      .where(and(lt(complaints.responseDueAt, new Date()), ne(complaints.status, "resolved"), ne(complaints.status, "closed"))),
  ]);

  const attentionCount =
    (user.role === "chairman" || user.role === "chief_of_staff" || user.role === "ward_manager"
      ? (urgentIssues[0]?.count ?? 0) + (overdueComplaints[0]?.count ?? 0)
      : 0) + (overdueTasks[0]?.count ?? 0);

  return (
    <AppShell
      user={{ name: user.name, role: user.role, title: user.title }}
      nav={navItems}
      unread={unreadRows[0]?.count ?? 0}
      lgaName={branding.lgaName}
      attentionCount={attentionCount}
    >
      {children}
    </AppShell>
  );
}
