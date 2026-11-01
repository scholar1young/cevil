"use client";
import { Printer } from "lucide-react";
export function PrintButton({ label = "Print / save as PDF" }: { label?: string }) {
  return <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.print()}><Printer className="size-3.5" aria-hidden /> {label}</button>;
}
