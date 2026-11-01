import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, Inbox } from "lucide-react";
import { cn, initials } from "@/lib/utils";
import { humanize } from "@/lib/constants";

const GREEN = new Set(["approved", "completed", "resolved", "published", "pass", "active", "done"]);
const AMBER = new Set([
  "awaiting_inspection",
  "awaiting_review",
  "awaiting_verification",
  "under_review",
  "pending_review",
  "pending",
  "acknowledged",
  "returned",
  "in_progress",
  "assigned",
  "planned",
  "received",
  "draft",
  "not_started",
]);
const RED = new Set(["rejected", "blocked", "delayed", "overdue", "urgent", "escalated", "fail", "open"]);
const BLUE = new Set(["submitted", "closed", "archived", "corrections_required"]);

export function StatusPill({ status, label, className }: { status?: string | null; label?: string; className?: string }) {
  const tone = !status ? "neutral" : GREEN.has(status) ? "green" : RED.has(status) ? "red" : AMBER.has(status) ? "amber" : BLUE.has(status) ? "blue" : "neutral";
  return (
    <span className={cn("pill", `pill-${tone}`, className)}>
      <span
        aria-hidden
        className="size-1.5 rounded-full"
        style={{
          background:
            tone === "green" ? "#1b6b4e" : tone === "red" ? "#a3282c" : tone === "amber" ? "#b4761b" : tone === "blue" ? "#3a6480" : "#7a8880",
        }}
      />
      {label ?? humanize(status)}
    </span>
  );
}

export function PriorityTag({ priority }: { priority?: string | null }) {
  if (!priority) return null;
  const map: Record<string, string> = { urgent: "pill-red", high: "pill-amber", normal: "pill-neutral", low: "pill-neutral" };
  return <span className={cn("pill", map[priority] ?? "pill-neutral")}>{humanize(priority)} priority</span>;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  breadcrumb,
}: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  breadcrumb?: { label: string; href?: string }[];
}) {
  return (
    <header className="mb-6">
      {breadcrumb && breadcrumb.length > 0 && (
        <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-500">
          {breadcrumb.map((crumb, index) => (
            <span key={`${crumb.label}-${index}`} className="flex items-center gap-1.5">
              {index > 0 && <span aria-hidden>/</span>}
              {crumb.href ? (
                <Link href={crumb.href} className="hover:text-forest-800 hover:underline">
                  {crumb.label}
                </Link>
              ) : (
                <span className="text-ink-700">{crumb.label}</span>
              )}
            </span>
          ))}
        </nav>
      )}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
          <h1 className="text-[1.375rem] font-semibold leading-tight text-ink-950 md:text-[1.625rem]">{title}</h1>
          {description && <div className="mt-1.5 max-w-3xl text-[13px] leading-relaxed text-ink-500">{description}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

export function EmptyState({
  title,
  description,
  action,
  compact,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-lg border border-dashed border-ink-950/15 bg-sand-50/60 text-center", compact ? "px-4 py-8" : "px-6 py-14")}>
      <span className="mb-3 grid size-9 place-items-center rounded-md border border-ink-950/10 bg-white text-ink-400">
        <Inbox className="size-4" aria-hidden />
      </span>
      <p className="text-sm font-semibold text-ink-900">{title}</p>
      {description && <p className="mt-1 max-w-md text-xs leading-relaxed text-ink-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Stat({
  label,
  value,
  help,
  href,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  help?: ReactNode;
  href?: string;
  tone?: "default" | "attention" | "positive" | "muted";
}) {
  const body = (
    <div
      className={cn(
        "group flex h-full flex-col justify-between gap-2 rounded-lg border p-3.5 transition-colors",
        tone === "attention"
          ? "border-danger/25 bg-danger-tint/60 hover:border-danger/40"
          : tone === "positive"
            ? "border-forest-700/20 bg-forest-50/70 hover:border-forest-700/40"
            : tone === "muted"
              ? "border-ink-950/8 bg-white/60"
              : "border-ink-950/10 bg-white hover:border-forest-700/35",
      )}
    >
      <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-500">{label}</p>
      <p
        className={cn(
          "text-[1.75rem] font-semibold leading-none",
          tone === "attention" ? "text-danger" : tone === "positive" ? "text-forest-800" : "text-ink-950",
        )}
        data-numeric
      >
        {value}
      </p>
      {help && <p className="text-[11px] leading-snug text-ink-500">{help}</p>}
    </div>
  );
  if (!href) return body;
  return (
    <Link href={href} className="block h-full rounded-lg focus-visible:outline-forest-700">
      {body}
    </Link>
  );
}

export function Progress({ value, label }: { value: number; label?: string }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[11px] text-ink-500">
        <span>{label ?? "Milestones approved"}</span>
        <span data-numeric className="font-semibold text-ink-700">
          {clamped}%
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-sand-200" role="progressbar" aria-valuenow={clamped} aria-valuemin={0} aria-valuemax={100} aria-label={label ?? "Progress"}>
        <div className="h-full rounded-full bg-forest-600 transition-[width] duration-500" style={{ width: `${clamped}%` }} />
      </div>
    </div>
  );
}

export function Avatar({ name, size = 28 }: { name: string; size?: number }) {
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-full bg-forest-800 text-[10px] font-semibold text-white ring-1 ring-black/5"
      style={{ width: size, height: size }}
    >
      {initials(name)}
    </span>
  );
}

export function Alert({
  tone = "info",
  title,
  children,
  icon,
}: {
  tone?: "info" | "warning" | "danger" | "success";
  title?: string;
  children?: ReactNode;
  icon?: ReactNode;
}) {
  const tones = {
    info: "border-forest-700/20 bg-forest-50 text-forest-900",
    warning: "border-amber-soft/30 bg-amber-tint text-[#6d440c]",
    danger: "border-danger/25 bg-danger-tint text-[#7f2226]",
    success: "border-forest-700/25 bg-forest-50 text-forest-900",
  };
  return (
    <div className={cn("flex gap-2.5 rounded-md border px-3 py-2.5 text-xs leading-relaxed", tones[tone])} role={tone === "danger" ? "alert" : "status"}>
      {icon && <span className="mt-0.5 shrink-0">{icon}</span>}
      <div>
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(title && "mt-0.5")}>{children}</div>}
      </div>
    </div>
  );
}

export function InfoPair({ label, value, mono }: { label: string; value: ReactNode; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-400">{label}</dt>
      <dd className={cn("mt-0.5 text-[13px] text-ink-900", mono && "font-mono text-xs")}>{value ?? "—"}</dd>
    </div>
  );
}

export function ActionRow({ href, children, meta }: { href: string; children: ReactNode; meta?: ReactNode }) {
  return (
    <Link
      href={href}
      className="group flex items-start justify-between gap-3 border-b border-ink-950/6 px-3.5 py-3 transition-colors last:border-0 hover:bg-forest-50/60"
    >
      <div className="min-w-0">
        <p className="text-[13px] font-medium leading-snug text-ink-900 group-hover:text-forest-800">{children}</p>
        {meta && <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-ink-500">{meta}</div>}
      </div>
      <ArrowRight className="mt-0.5 size-3.5 shrink-0 text-ink-400 transition-transform group-hover:translate-x-0.5 group-hover:text-forest-700" aria-hidden />
    </Link>
  );
}

export function SectionHeader({
  title,
  action,
  description,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-ink-950/8 px-3.5 py-3">
      <div>
        <h2 className="text-[13px] font-semibold text-ink-900">{title}</h2>
        {description && <p className="mt-0.5 text-[11px] text-ink-500">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function BarChart({
  data,
  unit,
  height = 132,
}: {
  data: { label: string; value: number; tone?: "forest" | "amber" | "danger" }[];
  unit?: string;
  height?: number;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex items-end gap-2 px-1" style={{ height }} role="img" aria-label={data.map((d) => `${d.label}: ${d.value}${unit ?? ""}`).join(", ")}>
      {data.map((d) => (
        <div key={d.label} className="group flex min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
          <span data-numeric className="text-[10px] font-semibold text-ink-700">
            {d.value}
          </span>
          <div
            className={cn(
              "w-full rounded-t-[3px] transition-all",
              d.tone === "danger" ? "bg-danger/70" : d.tone === "amber" ? "bg-amber-soft/70" : "bg-forest-700/80",
              "group-hover:opacity-100",
            )}
            style={{ height: `${Math.max(4, (d.value / max) * (height - 34))}px` }}
          />
          <span className="w-full truncate text-center text-[9.5px] leading-tight text-ink-500">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

export function Sparkline({ values, tone = "forest" }: { values: number[]; tone?: "forest" | "amber" }) {
  const max = Math.max(1, ...values);
  const points = values
    .map((value, index) => `${(index / Math.max(1, values.length - 1)) * 100},${30 - (value / max) * 26}`)
    .join(" ");
  return (
    <svg viewBox="0 0 100 30" className="h-7 w-full" preserveAspectRatio="none" aria-hidden>
      <polyline points={points} fill="none" stroke={tone === "amber" ? "#b4761b" : "#1b6b4e"} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
