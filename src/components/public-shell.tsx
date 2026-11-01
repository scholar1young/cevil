"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ArrowUpRight, Mail, MapPin, Menu, Phone, ShieldCheck, X } from "lucide-react";
import type { Branding } from "@/lib/settings";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/projects", label: "Development projects" },
  { href: "/announcements", label: "Announcements" },
  { href: "/wards", label: "Wards" },
  { href: "/services", label: "Public services" },
  { href: "/events", label: "Events" },
  { href: "/gallery", label: "Gallery" },
  { href: "/about", label: "About the LGA" },
];

export function BrandMark({ compact }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 128 128" className="size-9 shrink-0" aria-hidden>
        <rect width="128" height="128" rx="26" fill="#0a3226" />
        <path d="M64 20l34 15v27c0 22-14 37-34 46-20-9-34-24-34-46V35z" fill="#14543e" stroke="#86b7a2" strokeWidth="3" />
        <path d="M80 51a20 20 0 1 0 0 26" fill="none" stroke="#f5f1e8" strokeWidth="8" strokeLinecap="round" />
      </svg>
      <span className="leading-none">
        <span className="block text-[15px] font-semibold tracking-[0.16em] text-forest-950">CEVIL</span>
        {!compact && <span className="mt-1 block max-w-[13rem] truncate text-[10px] font-medium uppercase tracking-[0.08em] text-ink-500">Local Government</span>}
      </span>
    </span>
  );
}

export function PublicHeader({ branding }: { branding: Branding }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-ink-950/8 bg-sand-50/95 backdrop-blur">
      <div className="hidden border-b border-forest-900/10 bg-forest-950 text-sand-100 md:block">
        <div className="wrap flex h-8 items-center justify-between text-[11px]">
          <p className="flex items-center gap-1.5 text-sand-200">
            <ShieldCheck className="size-3" aria-hidden />
            Official portal of the {branding.lgaName}, {branding.stateName}
          </p>
          <div className="flex items-center gap-4 text-sand-300">
            <span className="flex items-center gap-1.5">
              <Phone className="size-3" aria-hidden /> {branding.publicPhone}
            </span>
            <span className="flex items-center gap-1.5">
              <Mail className="size-3" aria-hidden /> {branding.publicEmail}
            </span>
          </div>
        </div>
      </div>
      <div className="wrap flex h-16 items-center justify-between gap-4">
        <Link href="/" aria-label={`${branding.lgaName} public portal home`} className="shrink-0">
          <BrandMark />
        </Link>
        <nav aria-label="Public navigation" className="hidden items-center gap-0.5 lg:flex">
          {NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-sm px-2.5 py-2 text-[12.5px] font-medium transition-colors",
                  active ? "bg-forest-50 text-forest-900" : "text-ink-700 hover:bg-sand-100 hover:text-forest-900",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/track-report" className="hidden text-[12.5px] font-medium text-forest-800 underline-offset-4 hover:underline md:block">
            Track a report
          </Link>
          <Link href="/report-issue" className="btn btn-primary btn-sm hidden sm:inline-flex">
            Report a problem
          </Link>
          <button
            type="button"
            className="btn btn-secondary btn-sm lg:hidden"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="public-mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
          >
            {open ? <X className="size-4" aria-hidden /> : <Menu className="size-4" aria-hidden />}
          </button>
        </div>
      </div>
      {open && (
        <nav id="public-mobile-nav" aria-label="Public navigation" className="border-t border-ink-950/8 bg-white lg:hidden">
          <div className="wrap grid grid-cols-2 gap-1 py-3">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="rounded-sm px-2.5 py-2.5 text-[13px] font-medium text-ink-800 hover:bg-sand-100"
              >
                {item.label}
              </Link>
            ))}
            <Link href="/report-issue" onClick={() => setOpen(false)} className="rounded-sm bg-forest-800 px-2.5 py-2.5 text-[13px] font-semibold text-white">
              Report a problem
            </Link>
            <Link href="/track-report" onClick={() => setOpen(false)} className="rounded-sm px-2.5 py-2.5 text-[13px] font-medium text-ink-800 hover:bg-sand-100">
              Track a report
            </Link>
            <Link href="/login" onClick={() => setOpen(false)} className="col-span-2 rounded-sm border border-ink-950/10 px-2.5 py-2.5 text-[13px] font-medium text-forest-900">
              Staff sign in
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}

export function PublicFooter({ branding }: { branding: Branding }) {
  return (
    <footer className="mt-16 border-t border-forest-900/20 bg-forest-950 text-sand-200">
      <div className="wrap grid gap-8 py-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <svg viewBox="0 0 128 128" className="size-9" aria-hidden>
              <rect width="128" height="128" rx="26" fill="#06231a" />
              <path d="M64 20l34 15v27c0 22-14 37-34 46-20-9-34-24-34-46V35z" fill="#14543e" stroke="#86b7a2" strokeWidth="3" />
              <path d="M80 51a20 20 0 1 0 0 26" fill="none" stroke="#f5f1e8" strokeWidth="8" strokeLinecap="round" />
            </svg>
            <div>
              <p className="text-sm font-semibold tracking-[0.16em] text-sand-50">CEVIL</p>
              <p className="text-[11px] text-sand-300">Digital governance platform</p>
            </div>
          </div>
          <p className="mt-4 max-w-xs text-[12px] leading-relaxed text-sand-300">
            The official public portal of the {branding.lgaName}. Published information is approved for public release by authorised officers.
          </p>
          <div className="mt-4 space-y-1.5 text-[12px] text-sand-300">
            <p className="flex items-start gap-2">
              <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {branding.officeAddress}
            </p>
            <p className="flex items-center gap-2">
              <Phone className="size-3.5 shrink-0" aria-hidden /> {branding.publicPhone}
            </p>
            <p className="flex items-center gap-2">
              <Mail className="size-3.5 shrink-0" aria-hidden /> {branding.publicEmail}
            </p>
          </div>
        </div>
        <FooterColumn
          title="Public services"
          links={[
            { href: "/report-issue", label: "Report a community problem" },
            { href: "/track-report", label: "Track a report" },
            { href: "/services", label: "Services & offices" },
            { href: "/contact", label: "Contact the council" },
          ]}
        />
        <FooterColumn
          title="Governance"
          links={[
            { href: "/projects", label: "Development projects" },
            { href: "/announcements", label: "Official announcements" },
            { href: "/wards", label: "Wards & communities" },
            { href: "/surveys", label: "Community consultations" },
          ]}
        />
        <FooterColumn
          title="Transparency"
          links={[
            { href: "/about", label: "About the administration" },
            { href: "/privacy", label: "Privacy & data protection" },
            { href: "/gallery", label: "Public activity gallery" },
            { href: "/login", label: "Staff sign in" },
          ]}
        />
      </div>
      <div className="border-t border-sand-100/12">
        <div className="wrap flex flex-col gap-2 py-4 text-[11px] text-sand-300 md:flex-row md:items-center md:justify-between">
          <p>
            © {new Date().getFullYear()} {branding.lgaName}. All rights reserved.
          </p>
          <p className="flex items-center gap-3">
            <span>{branding.officeHours}</span>
            <Link href="/privacy" className="inline-flex items-center gap-1 underline-offset-2 hover:underline">
              Accessibility & privacy <ArrowUpRight className="size-3" aria-hidden />
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-sand-100/70">{title}</p>
      <ul className="mt-3 space-y-2">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="text-[12px] text-sand-300 transition-colors hover:text-sand-50">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
