"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Camera, CheckCircle2, Image as ImageIcon, Loader2, Search, ShieldCheck, X } from "lucide-react";
import { CopyButton } from "@/components/interactive";
import { COMPLAINT_CATEGORIES, humanize } from "@/lib/constants";
import { formatDate, formatDateTime } from "@/lib/utils";

type WardOption = { id: number; name: string };

export function ComplaintForm({ wards }: { wards: WardOption[] }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ ref: string; trackingToken: string } | null>(null);
  const [contactChannel, setContactChannel] = useState("none");
  const formRef = useRef<HTMLFormElement>(null);

  if (result) {
    return (
      <div className="card p-5">
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-forest-700" aria-hidden />
          <div>
            <h2 className="text-base font-semibold text-ink-950">Your report has been received</h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-ink-600">
              Keep both values below. You will need them together to check progress — neither is enough on its own.
            </p>
          </div>
        </div>
        <dl className="mt-4 grid gap-2.5 sm:grid-cols-2">
          <div className="rounded-md border border-forest-700/25 bg-forest-50 px-3 py-2.5">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-forest-700">Reference number</dt>
            <dd className="mt-0.5 font-mono text-sm font-semibold text-forest-950">{result.ref}</dd>
          </div>
          <div className="rounded-md border border-forest-700/25 bg-forest-50 px-3 py-2.5">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-forest-700">Tracking key</dt>
            <dd className="mt-0.5 break-all font-mono text-[11px] font-semibold text-forest-950">{result.trackingToken}</dd>
          </div>
        </dl>
        <div className="mt-3 flex flex-wrap gap-2">
          <CopyButton value={`Reference: ${result.ref}\nTracking key: ${result.trackingToken}`} label="Copy both" />
          <Link href="/track-report" className="btn btn-primary btn-sm">
            Track this report
          </Link>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setResult(null);
              setPending(false);
            }}
          >
            Report another problem
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      ref={formRef}
      className="card p-5"
      onSubmit={async (event) => {
        event.preventDefault();
        setError(null);
        setPending(true);
        const data = new FormData(event.currentTarget);
        const payload = {
          category: data.get("category"),
          wardId: Number(data.get("wardId")),
          locationNote: data.get("locationNote"),
          description: data.get("description"),
          contactName: data.get("contactName"),
          contactChannel,
          contactValue: data.get("contactValue"),
          consent: data.get("consent") === "on",
        };
        try {
          const response = await fetch("/api/complaints", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(payload),
          });
          const json = (await response.json()) as { ok: boolean; message?: string; ref?: string; trackingToken?: string };
          if (!response.ok || !json.ok) {
            setError(json.message ?? "The report could not be submitted. Please try again.");
            setPending(false);
            return;
          }
          setResult({ ref: json.ref!, trackingToken: json.trackingToken! });
          formRef.current?.reset();
        } catch {
          setError("You appear to be offline. Reconnect and submit again — nothing was sent.");
        }
        setPending(false);
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="category">
            Type of problem
          </label>
          <select className="select" id="category" name="category" required defaultValue="">
            <option value="">Select the problem type</option>
            {COMPLAINT_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {humanize(category)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="wardId">
            Ward
          </label>
          <select className="select" id="wardId" name="wardId" required defaultValue="">
            <option value="">Select the ward</option>
            {wards.map((ward) => (
              <option key={ward.id} value={ward.id}>
                {ward.name}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="locationNote">
            Location or landmark
          </label>
          <input className="input" id="locationNote" name="locationNote" placeholder="Street, community or nearby landmark" />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="description">
            Describe the problem
          </label>
          <textarea
            className="textarea"
            id="description"
            name="description"
            rows={4}
            required
            minLength={20}
            placeholder="What is wrong, how long has it been happening, and who is affected?"
          />
          <p className="hint mt-1">At least 20 characters. Do not include personal or medical details.</p>
        </div>
        <div>
          <label className="label" htmlFor="contactChannel">
            How should we reach you? (optional)
          </label>
          <select className="select" id="contactChannel" name="contactChannel" value={contactChannel} onChange={(event) => setContactChannel(event.target.value)}>
            <option value="none">No contact needed</option>
            <option value="phone">Phone call</option>
            <option value="sms">SMS</option>
            <option value="email">Email</option>
          </select>
        </div>
        {contactChannel !== "none" && (
          <div>
            <label className="label" htmlFor="contactValue">
              Contact detail
            </label>
            <input className="input" id="contactValue" name="contactValue" required placeholder={contactChannel === "email" ? "you@example.com" : "Phone number"} />
            <p className="hint mt-1">Used only to follow up on this report.</p>
          </div>
        )}
        {contactChannel !== "none" && (
          <div className="sm:col-span-2">
            <label className="label" htmlFor="contactName">
              Your name (optional)
            </label>
            <input className="input" id="contactName" name="contactName" placeholder="How we should address you" />
          </div>
        )}
      </div>
      <div className="mt-4 rounded-md border border-ink-950/10 bg-sand-50 px-3 py-2.5">
        <label className="flex items-start gap-2 text-[11.5px] leading-relaxed text-ink-700">
          <input type="checkbox" name="consent" required className="mt-0.5 size-3.5 rounded-sm border-ink-950/30" />
          <span>
            I understand this report is stored by the council, may be shared with the relevant ward team, and may be published in a
            non-identifying form. I have read the{" "}
            <Link href="/privacy" className="font-medium text-forest-800 underline underline-offset-2">
              privacy notice
            </Link>
            .
          </span>
        </label>
      </div>
      {error && (
        <p role="alert" className="mt-3 flex items-start gap-1.5 rounded-md border border-danger/25 bg-danger-tint px-2.5 py-2 text-[11.5px] text-[#7f2226]">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {error}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending && <Loader2 className="size-3.5 animate-spin" aria-hidden />} Submit report
        </button>
        <p className="flex items-center gap-1.5 text-[11px] text-ink-500">
          <ShieldCheck className="size-3.5 text-forest-700" aria-hidden /> You will receive a reference and tracking key.
        </p>
      </div>
    </form>
  );
}

type TrackedComplaint = {
  ref: string;
  category: string;
  description: string;
  statusLabel: string;
  priority: string;
  ward: string;
  submittedAt: string;
  resolvedAt: string | null;
  resolutionSummary: string | null;
  updates: { body: string; status: string | null; at: string }[];
};

export function TrackReportForm() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [complaint, setComplaint] = useState<TrackedComplaint | null>(null);

  return (
    <div className="space-y-4">
      <form
        className="card p-5"
        onSubmit={async (event) => {
          event.preventDefault();
          setPending(true);
          setError(null);
          setComplaint(null);
          const data = new FormData(event.currentTarget);
          try {
            const response = await fetch("/api/complaints/track", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ ref: data.get("ref"), token: data.get("token") }),
            });
            const json = (await response.json()) as { ok: boolean; message?: string; complaint?: TrackedComplaint };
            if (!response.ok || !json.ok || !json.complaint) {
              setError(json.message ?? "No report matched those details.");
            } else {
              setComplaint(json.complaint);
            }
          } catch {
            setError("You appear to be offline. Reconnect and try again.");
          }
          setPending(false);
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="ref">
              Reference number
            </label>
            <input className="input font-mono" id="ref" name="ref" required placeholder="CMP/2026/0000"  autoComplete="off" />
          </div>
          <div>
            <label className="label" htmlFor="token">
              Tracking key
            </label>
            <input className="input font-mono" id="token" name="token" required placeholder="Provided when you submitted" autoComplete="off" />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Search className="size-3.5" aria-hidden />} Check progress
          </button>
          <p className="text-[11px] leading-relaxed text-ink-500">
            Tracking keys are private. Someone with only a reference number cannot view a report.
          </p>
        </div>
        {error && (
          <p role="alert" className="mt-3 rounded-md border border-danger/25 bg-danger-tint px-2.5 py-2 text-[11.5px] text-[#7f2226]">
            {error}
          </p>
        )}
      </form>

      {complaint && (
        <article className="card p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[11px] text-ink-500">{complaint.ref}</p>
              <h2 className="mt-0.5 text-base font-semibold text-ink-950">{complaint.category}</h2>
              <p className="mt-1 text-[11px] text-ink-500">
                {complaint.ward} · Submitted {formatDate(complaint.submittedAt)}
              </p>
            </div>
            <span className="pill pill-green">{complaint.statusLabel}</span>
          </div>
          <p className="mt-3 rounded-md bg-sand-50 px-3 py-2 text-[12px] leading-relaxed text-ink-700">{complaint.description}</p>
          {complaint.resolutionSummary && (
            <div className="mt-3 rounded-md border border-forest-700/25 bg-forest-50 px-3 py-2">
              <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-forest-700">Resolution</p>
              <p className="mt-1 text-[12px] leading-relaxed text-forest-900">{complaint.resolutionSummary}</p>
            </div>
          )}
          <h3 className="mt-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500">Public progress updates</h3>
          <ol className="mt-2 space-y-3 border-l border-forest-700/20 pl-4">
            {complaint.updates.length === 0 && <li className="text-xs text-ink-500">No public updates yet.</li>}
            {complaint.updates.map((update, index) => (
              <li key={index} className="relative">
                <span aria-hidden className="absolute -left-[21px] top-1 size-2 rounded-full border border-forest-700 bg-white" />
                <p className="text-[12px] leading-relaxed text-ink-800">{update.body}</p>
                <p className="mt-0.5 text-[10.5px] text-ink-400">
                  {update.status ? `${update.status} · ` : ""}
                  {formatDateTime(update.at)}
                </p>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-[10.5px] leading-relaxed text-ink-400">
            Internal notes, staff details and personal contact information are never shown here.
          </p>
        </article>
      )}
    </div>
  );
}

export function SurveyResponseForm({
  survey,
  questions,
}: {
  survey: { id: number; slug: string; title: string; purpose: string | null; closesAt: string | null };
  questions: { id: number; prompt: string; type: string; options: string[] | null; required: boolean }[];
}) {
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (done) {
    return (
      <div className="card p-6 text-center">
        <CheckCircle2 className="mx-auto size-7 text-forest-700" aria-hidden />
        <h2 className="mt-2 text-base font-semibold text-ink-950">Thank you — your response was recorded</h2>
        <p className="mx-auto mt-1 max-w-md text-[12px] leading-relaxed text-ink-600">
          Responses are reviewed in summary form by the responsible department. Voluntary responses are not presented as representative
          of the entire LGA population.
        </p>
        <Link href="/surveys" className="btn btn-secondary btn-sm mt-4">
          Back to consultations
        </Link>
      </div>
    );
  }

  return (
    <form
      className="card p-5"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError(null);
        const data = new FormData(event.currentTarget);
        const answers: Record<string, string | string[]> = {};
        for (const question of questions) {
          if (question.type === "multiple") {
            const values = data.getAll(`q_${question.id}`).map(String);
            if (values.length) answers[String(question.id)] = values;
          } else {
            const value = data.get(`q_${question.id}`);
            if (typeof value === "string" && value) answers[String(question.id)] = value;
          }
        }
        try {
          const response = await fetch(`/api/surveys/${survey.slug}/respond`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ answers }),
          });
          const json = (await response.json()) as { ok: boolean; message?: string };
          if (!response.ok || !json.ok) setError(json.message ?? "The response could not be recorded.");
          else setDone(true);
        } catch {
          setError("You appear to be offline. Reconnect and submit again.");
        }
        setPending(false);
      }}
    >
      <h2 className="text-base font-semibold text-ink-950">{survey.title}</h2>
      {survey.purpose && <p className="mt-1 text-[12px] leading-relaxed text-ink-600">{survey.purpose}</p>}
      <div className="mt-4 space-y-4">
        {questions.map((question, index) => (
          <fieldset key={question.id}>
            <legend className="text-[12.5px] font-semibold text-ink-900">
              {index + 1}. {question.prompt} {question.required && <span className="text-danger">*</span>}
            </legend>
            <div className="mt-2 space-y-1.5">
              {question.type === "text" && (
                <textarea className="textarea" name={`q_${question.id}`} rows={3} required={question.required} placeholder="Your response" />
              )}
              {(question.options ?? []).map((option) => (
                <label key={option} className="flex cursor-pointer items-start gap-2 rounded-sm border border-ink-950/10 px-2.5 py-2 text-[12px] text-ink-700 hover:bg-sand-50">
                  <input
                    type={question.type === "multiple" ? "checkbox" : "radio"}
                    name={`q_${question.id}`}
                    value={option}
                    required={question.required && question.type === "single"}
                    className="mt-0.5 size-3.5"
                  />
                  {option}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <p className="mt-4 rounded-md bg-sand-100/70 px-3 py-2 text-[11px] leading-relaxed text-ink-600">
        Responses are anonymous. Do not include personal details about yourself or other people.
        {survey.closesAt ? ` This consultation closes on ${formatDate(survey.closesAt)}.` : ""}
      </p>
      {error && <p role="alert" className="mt-2 text-[11.5px] font-medium text-danger">{error}</p>}
      <button type="submit" className="btn btn-primary mt-3" disabled={pending}>
        {pending && <Loader2 className="size-3.5 animate-spin" aria-hidden />} Submit response
      </button>
    </form>
  );
}

export function GalleryGrid({ items }: { items: { id: number; title: string; caption: string | null; imageUrl: string | null }[] }) {
  const [active, setActive] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const current = active === null ? null : items[active];

  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-ink-950/15 px-6 py-14 text-center">
        <ImageIcon className="mx-auto size-5 text-ink-400" aria-hidden />
        <p className="mt-2 text-sm font-medium text-ink-800">No approved photographs yet</p>
        <p className="mt-1 text-xs text-ink-500">Only photographs approved for public release appear in this gallery.</p>
      </div>
    );
  }

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((item, index) => (
          <li key={item.id}>
            <button
              type="button"
              className="group block w-full overflow-hidden rounded-md border border-ink-950/10 bg-sand-200 text-left"
              onClick={() => {
                setActive(index);
                dialogRef.current?.showModal();
              }}
              aria-label={`Open photograph: ${item.title}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.imageUrl ?? "/icon.svg"} alt={item.caption ?? item.title} className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" loading="lazy" />
              <span className="block bg-white px-2.5 py-2">
                <span className="block truncate text-[11.5px] font-medium text-ink-900">{item.title}</span>
                <span className="mt-0.5 flex items-center gap-1 text-[10px] text-ink-400">
                  <Camera className="size-2.5" aria-hidden /> Approved for publication
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <dialog
        ref={dialogRef}
        className="m-auto w-[calc(100%-1.5rem)] max-w-4xl rounded-lg border border-ink-950/15 bg-white p-0 shadow-2xl backdrop:bg-forest-950/70"
        onClick={(event) => {
          if (event.target === dialogRef.current) dialogRef.current?.close();
        }}
      >
        {current && (
          <div>
            <div className="flex items-start justify-between gap-3 border-b border-ink-950/10 px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-ink-950">{current.title}</p>
                {current.caption && <p className="mt-0.5 text-[11px] text-ink-500">{current.caption}</p>}
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => dialogRef.current?.close()} aria-label="Close viewer">
                <X className="size-4" aria-hidden />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={current.imageUrl ?? "/icon.svg"} alt={current.caption ?? current.title} className="max-h-[70vh] w-full object-contain bg-sand-100" />
            <div className="flex items-center justify-between gap-2 border-t border-ink-950/10 px-3 py-2">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setActive((value) => (value === null ? null : (value - 1 + items.length) % items.length))}>
                Previous
              </button>
              <p className="text-[10.5px] text-ink-500">
                Photographs are approved records. Cevil does not verify that an image is unaltered.
              </p>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setActive((value) => (value === null ? null : (value + 1) % items.length))}>
                Next
              </button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}

export function BeforeAfter({ before, after, beforeLabel, afterLabel }: { before: string; after: string; beforeLabel: string; afterLabel: string }) {
  const [position, setPosition] = useState(50);
  return (
    <figure>
      <div className="relative aspect-[16/10] overflow-hidden rounded-md border border-ink-950/10 bg-sand-200">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={after} alt={afterLabel} className="absolute inset-0 size-full object-cover" />
        <div className="absolute inset-0 overflow-hidden" style={{ width: `${position}%` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={before} alt={beforeLabel} className="h-full w-full object-cover" style={{ width: `${100 / Math.max(position, 1) * 100}%`, maxWidth: "none" }} />
        </div>
        <span className="absolute left-2 top-2 rounded-sm bg-forest-950/85 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">{beforeLabel}</span>
        <span className="absolute right-2 top-2 rounded-sm bg-forest-950/85 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">{afterLabel}</span>
      </div>
      <label className="mt-2 flex items-center gap-2 text-[11px] text-ink-600">
        <span className="sr-only">Comparison position</span>
        <input type="range" min={0} max={100} value={position} onChange={(event) => setPosition(Number(event.target.value))} className="w-full accent-[#14543e]" aria-label="Slide to compare before and after" />
        <span className="w-8 text-right" data-numeric>
          {position}%
        </span>
      </label>
    </figure>
  );
}
