"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { List, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import { humanize } from "@/lib/constants";

export type GeoPoint = {
  id: string;
  label: string;
  type: "project" | "issue" | "inspection";
  status: string;
  lat: number;
  lng: number;
  ward: string | null;
  meta?: string;
  href?: string;
};

const TYPE_LABEL = { project: "Project", issue: "Issue", inspection: "Inspection" } as const;
const TYPE_TONE = {
  project: "bg-forest-700",
  issue: "bg-danger",
  inspection: "bg-amber-soft",
} as const;

export function GeoOverview({ points, notes }: { points: GeoPoint[]; notes?: string }) {
  const [filter, setFilter] = useState<"all" | GeoPoint["type"]>("all");
  const [selected, setSelected] = useState<string | null>(null);
  const [view, setView] = useState<"map" | "list">("map");

  const filtered = useMemo(() => points.filter((point) => filter === "all" || point.type === filter), [points, filter]);
  const bounds = useMemo(() => {
    if (points.length === 0) return { minLat: 0, maxLat: 1, minLng: 0, maxLng: 1 };
    const lats = points.map((p) => p.lat);
    const lngs = points.map((p) => p.lng);
    const padLat = Math.max(0.01, (Math.max(...lats) - Math.min(...lats)) * 0.18);
    const padLng = Math.max(0.01, (Math.max(...lngs) - Math.min(...lngs)) * 0.18);
    return { minLat: Math.min(...lats) - padLat, maxLat: Math.max(...lats) + padLat, minLng: Math.min(...lngs) - padLng, maxLng: Math.max(...lngs) + padLng };
  }, [points]);

  const current = filtered.find((point) => point.id === selected) ?? null;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-950/8 px-3.5 py-2.5">
        <div className="flex flex-wrap gap-1">
          {(["all", "project", "issue", "inspection"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setFilter(option)}
              className={cn(
                "rounded-full border px-2 py-0.5 text-[10.5px] font-medium transition-colors",
                filter === option ? "border-forest-800 bg-forest-800 text-white" : "border-ink-950/12 bg-white text-ink-600 hover:border-forest-700/40",
              )}
            >
              {option === "all" ? "All records" : `${TYPE_LABEL[option]}s`}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setView(view === "map" ? "list" : "map")} className="btn btn-ghost btn-sm text-[10.5px]">
          {view === "map" ? <><List className="size-3.5" aria-hidden /> List view</> : <><MapPin className="size-3.5" aria-hidden /> Map view</>}
        </button>
      </div>

      {view === "map" ? (
        <div className="relative m-3.5 h-[260px] overflow-hidden rounded-md border border-ink-950/10 bg-[linear-gradient(180deg,#f2f6f3_0%,#e9efe9_100%)]">
          <svg viewBox="0 0 100 100" className="absolute inset-0 size-full opacity-[0.35]" aria-hidden preserveAspectRatio="none">
            {Array.from({ length: 6 }).map((_, index) => (
              <line key={`v${index}`} x1={index * 20} y1="0" x2={index * 20} y2="100" stroke="#14543e" strokeWidth="0.25" strokeDasharray="2 3" />
            ))}
            {Array.from({ length: 6 }).map((_, index) => (
              <line key={`h${index}`} x1="0" y1={index * 20} x2="100" y2={index * 20} stroke="#14543e" strokeWidth="0.25" strokeDasharray="2 3" />
            ))}
          </svg>
          {filtered.length === 0 && (
            <p className="absolute inset-0 grid place-items-center px-6 text-center text-[11.5px] text-ink-500">
              No mapped records for this filter. Records without verified coordinates are shown in the list view only.
            </p>
          )}
          {filtered.map((point) => {
            const left = ((point.lng - bounds.minLng) / (bounds.maxLng - bounds.minLng)) * 100;
            const top = 100 - ((point.lat - bounds.minLat) / (bounds.maxLat - bounds.minLat)) * 100;
            return (
              <button
                key={point.id}
                type="button"
                onClick={() => setSelected(point.id)}
                style={{ left: `${Math.min(94, Math.max(6, left))}%`, top: `${Math.min(90, Math.max(8, top))}%` }}
                className={cn(
                  "absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-md transition-transform hover:z-10 hover:scale-125",
                  TYPE_TONE[point.type],
                  selected === point.id ? "z-20 size-4 ring-2 ring-forest-900/40" : "size-3",
                )}
                aria-label={`${TYPE_LABEL[point.type]}: ${point.label}`}
                title={`${point.label} — ${point.ward ?? "LGA-wide"}`}
              />
            );
          })}
          <div className="absolute bottom-2 left-2 flex gap-2 rounded-sm bg-white/90 px-2 py-1 text-[9.5px] text-ink-600 shadow-sm">
            {(["project", "issue", "inspection"] as const).map((type) => (
              <span key={type} className="flex items-center gap-1">
                <span className={cn("size-1.5 rounded-full", TYPE_TONE[type])} aria-hidden /> {TYPE_LABEL[type]}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <ul className="max-h-[300px] divide-y divide-ink-950/8 overflow-y-auto scrollbar-thin">
          {filtered.length === 0 && <li className="px-3.5 py-6 text-center text-[11.5px] text-ink-500">No records for this filter.</li>}
          {filtered.map((point) => (
            <li key={point.id}>
              <button type="button" onClick={() => setSelected(point.id)} className="flex w-full items-start gap-2 px-3.5 py-2.5 text-left hover:bg-sand-50">
                <span className={cn("mt-1 size-2 shrink-0 rounded-full", TYPE_TONE[point.type])} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12px] font-medium text-ink-900">{point.label}</span>
                  <span className="block text-[10.5px] text-ink-500">{point.ward ?? "LGA-wide"} · {humanize(point.status)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {current && (
        <div className="mx-3.5 mb-3.5 rounded-md border border-forest-700/25 bg-forest-50/70 px-3 py-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-forest-700">{TYPE_LABEL[current.type]} · {current.ward ?? "LGA-wide"}</p>
              <p className="mt-0.5 text-[12.5px] font-semibold text-forest-950">{current.label}</p>
              <p className="mt-0.5 text-[11px] text-ink-600">{humanize(current.status)}{current.meta ? ` · ${current.meta}` : ""}</p>
            </div>
            {current.href && <Link href={current.href} className="btn btn-secondary btn-sm shrink-0">Open</Link>}
          </div>
        </div>
      )}
      <p className="px-3.5 pb-3 text-[10px] leading-relaxed text-ink-400">
        {notes ?? "Markers use configured coordinates. Ward boundaries are not drawn because verified boundary data has not been imported."}
      </p>
    </div>
  );
}
