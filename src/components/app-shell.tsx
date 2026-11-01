"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  BadgeCheck,
  Bell,
  Building2,
  CalendarDays,
  ChartNoAxesColumn,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  FolderOpen,
  LayoutDashboard,
  ListChecks,
  Map as MapIcon,
  Megaphone,
  Menu,
  MessagesSquare,
  Plus,
  SearchCheck,
  ShieldCheck,
  TriangleAlert,
  Users,
  X,
} from "lucide-react";
import { LogoutButton } from "@/components/forms";
import { ROLE_LABEL, type Role } from "@/lib/constants";
import { cn, initials } from "@/lib/utils";

const ICONS = {
  "layout-dashboard": LayoutDashboard,
  building: Building2,
  "clipboard-list": ClipboardList,
  "search-check": SearchCheck,
  "triangle-alert": TriangleAlert,
  "messages-square": MessagesSquare,
  "list-checks": ListChecks,
  "badge-check": BadgeCheck,
  "folder-open": FolderOpen,
  "calendar-days": CalendarDays,
  megaphone: Megaphone,
  map: MapIcon,
  "chart-no-axes-column": ChartNoAxesColumn,
  users: Users,
  "shield-check": ShieldCheck,
} as const;

export type ShellNavItem = { href: string; label: string; icon: keyof typeof ICONS };

const GROUPS: { title: string; hrefs: string[] }[] = [
  { title: "Operational picture", hrefs: ["/app/dashboard", "/app/projects", "/app/wards", "/app/issues"] },
  { title: "Field evidence", hrefs: ["/app/field-reports", "/app/inspections"] },
  { title: "Citizen services", hrefs: ["/app/complaints"] },
  { title: "Accountability", hrefs: ["/app/tasks", "/app/instructions", "/app/correspondence", "/app/calendar"] },
  { title: "Public information", hrefs: ["/app/announcements", "/app/reports"] },
  { title: "Administration", hrefs: ["/app/team", "/app/audit-logs", "/app/settings"] },
];

export function AppShell({
  children,
  user,
  nav,
  unread,
  lgaName,
  attentionCount,
}: {
  children: ReactNode;
  user: { name: string; role: Role; title: string | null };
  nav: ShellNavItem[];
  unread: number;
  lgaName: string;
  attentionCount: number;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const fieldMode = user.role === "field_officer";
  const navByHref = new Map(nav.map((item) => [item.href, item]));
  const groups = GROUPS.map((group) => ({ ...group, items: group.hrefs.map((href) => navByHref.get(href)).filter(Boolean) as ShellNavItem[] })).filter((group) => group.items.length > 0);

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className={cn("flex h-14 items-center gap-2 border-b border-white/10 px-3", collapsed && "lg:justify-center lg:px-2")}>
        <Link href="/app/dashboard" className="flex items-center gap-2.5" aria-label="Cevil command overview">
          <svg viewBox="0 0 128 128" className="size-7 shrink-0" aria-hidden>
            <rect width="128" height="128" rx="26" fill="#14543e" />
            <path d="M64 20l34 15v27c0 22-14 37-34 46-20-9-34-24-34-46V35z" fill="#0a3226" stroke="#86b7a2" strokeWidth="3" />
            <path d="M80 51a20 20 0 1 0 0 26" fill="none" stroke="#f5f1e8" strokeWidth="8" strokeLinecap="round" />
          </svg>
          {!collapsed && (
            <span className="leading-none">
              <span className="block text-[13px] font-semibold tracking-[0.18em] text-white">CEVIL</span>
              <span className="mt-1 block max-w-[10rem] truncate text-[9.5px] uppercase tracking-[0.06em] text-sand-300/80">{lgaName}</span>
            </span>
          )}
        </Link>
        <button type="button" onClick={() => setMobileOpen(false)} className="ml-auto text-sand-200 lg:hidden" aria-label="Close navigation">
          <X className="size-4" aria-hidden />
        </button>
      </div>

      <nav aria-label="Command centre navigation" className="scrollbar-thin flex-1 overflow-y-auto px-2 py-3">
        {groups.map((group) => (
          <div key={group.title} className="mb-3">
            {!collapsed && <p className="mb-1 px-2 text-[9px] font-semibold uppercase tracking-[0.14em] text-sand-300/50">{group.title}</p>}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = ICONS[item.icon] ?? LayoutDashboard;
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <li key={item.href}>
                    <Link href={item.href} data-active={active} className={cn("nav-link", collapsed && "lg:justify-center lg:px-1.5")} onClick={() => setMobileOpen(false)} title={item.label}>
                      <Icon className="size-[15px] shrink-0" aria-hidden />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                      {!collapsed && item.href === "/app/dashboard" && attentionCount > 0 && (
                        <span className="ml-auto rounded-full bg-[#d98b2b] px-1.5 text-[9.5px] font-bold text-[#241608]">{attentionCount}</span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-2">
        <Link href="/" className={cn("nav-link", collapsed && "lg:justify-center lg:px-1.5")} title="Public portal">
          <ExternalLink className="size-[15px] shrink-0" aria-hidden />
          {!collapsed && <span>Public portal</span>}
        </Link>
        <div className={cn("mt-1 rounded-sm bg-white/5 p-2", collapsed && "lg:hidden")}>
          <p className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-sand-300/70">
            <ShieldCheck className="size-3" aria-hidden /> Secure session
          </p>
          <p className="mt-1 truncate text-[11px] text-sand-200">{user.name}</p>
          <p className="truncate text-[10px] text-sand-300/70">{ROLE_LABEL[user.role]}</p>
          <div className="mt-1.5"><LogoutButton /></div>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setCollapsed((value) => !value)}
        className="hidden items-center justify-center gap-1 border-t border-white/10 py-1.5 text-[10px] text-sand-300/70 hover:bg-white/5 lg:flex"
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      >
        {collapsed ? <ChevronRight className="size-3.5" aria-hidden /> : <><ChevronLeft className="size-3.5" aria-hidden /> Collapse</>}
      </button>
    </div>
  );

  return (
    <div className="min-h-dvh bg-sand-50">
      <aside className={cn("fixed inset-y-0 left-0 z-40 hidden bg-forest-950 transition-[width] lg:block", collapsed ? "w-[58px]" : "w-56")}>{sidebar}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" className="absolute inset-0 bg-forest-950/60" onClick={() => setMobileOpen(false)} aria-label="Dismiss navigation" />
          <aside className="relative h-full w-64 max-w-[82%] bg-forest-950 shadow-2xl">{sidebar}</aside>
        </div>
      )}

      <div className={cn("flex min-h-dvh flex-col transition-[padding] lg:pl-56", collapsed && "lg:pl-[58px]")}>
        <header className="no-print sticky top-0 z-30 border-b border-ink-950/8 bg-white/92 backdrop-blur">
          <div className="flex h-14 items-center gap-2 px-3 md:px-5">
            <button type="button" className="btn btn-ghost btn-sm -ml-1 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation" aria-expanded={mobileOpen}>
              <Menu className="size-4" aria-hidden />
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-medium text-ink-500">
                {fieldMode ? "Field workspace" : "Command centre"} <span className="text-ink-300">/</span>{" "}
                <span className="text-ink-700">{user.title ?? ROLE_LABEL[user.role]}</span>
              </p>
            </div>
            {fieldMode && (
              <Link href="/app/field-reports/new" className="btn btn-primary btn-sm">
                <Plus className="size-3.5" aria-hidden /> Report
              </Link>
            )}
            <Link href="/app/notifications" className="relative btn btn-ghost btn-sm" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}>
              <Bell className="size-4" aria-hidden />
              {unread > 0 && <span className="absolute right-0.5 top-0.5 grid min-w-[15px] place-items-center rounded-full bg-danger px-1 text-[9px] font-bold text-white">{unread > 9 ? "9+" : unread}</span>}
            </Link>
            <span className="grid size-7 place-items-center rounded-full bg-forest-800 text-[10px] font-semibold text-white" title={`${user.name} — ${ROLE_LABEL[user.role]}`}>
              {initials(user.name)}
            </span>
          </div>
        </header>

        <main className={cn("flex-1 px-3 py-4 md:px-5 md:py-5", fieldMode && "pb-24 md:pb-6")}>{children}</main>

        {fieldMode && (
          <nav aria-label="Field shortcuts" className="fixed inset-x-0 bottom-0 z-30 border-t border-ink-950/10 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
            <ul className="grid grid-cols-4">
              {[
                { href: "/app/dashboard", label: "Overview", icon: LayoutDashboard },
                { href: "/app/field-reports", label: "Reports", icon: ClipboardList },
                { href: "/app/field-reports/new", label: "New", icon: Plus },
                { href: "/app/tasks", label: "Tasks", icon: ListChecks },
              ].map((item) => {
                const active = pathname === item.href;
                return (
                  <li key={item.href}>
                    <Link href={item.href} className={cn("flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium", active ? "text-forest-900" : "text-ink-500")} aria-current={active ? "page" : undefined}>
                      <item.icon className="size-4" aria-hidden />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}
      </div>
    </div>
  );
}
