import { KeyRound } from "lucide-react";
import { TrackReportForm } from "@/components/public-forms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Track a report" };

export default function TrackReportPage() {
  return (
    <div className="wrap max-w-3xl py-10">
      <p className="eyebrow">Citizen service desk</p>
      <h1 className="mt-2 font-display text-3xl text-forest-950">Track a report you submitted</h1>
      <p className="mt-2 text-[13.5px] leading-relaxed text-ink-600">
        Enter the reference number and tracking key you received when you submitted your report. Both are required so that nobody
        can view your report using a guessed reference.
      </p>
      <div className="mt-6">
        <TrackReportForm />
      </div>
      <div className="mt-5 flex gap-3 rounded-md border border-ink-950/10 bg-white p-4">
        <KeyRound className="mt-0.5 size-4 shrink-0 text-forest-700" aria-hidden />
        <div>
          <p className="text-[12px] font-semibold text-ink-900">Lost your tracking key?</p>
          <p className="mt-1 text-[11.5px] leading-relaxed text-ink-600">
            For your protection, tracking keys cannot be recovered automatically. Contact the council with the reference number and
            the contact detail you used, and an officer will verify your request.
          </p>
        </div>
      </div>
      </div>
  );
}
