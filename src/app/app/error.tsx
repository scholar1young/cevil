"use client";

import Link from "next/link";
import { ShieldAlert } from "lucide-react";

export default function CommandError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const denied = /permit|access|sign in|scope/i.test(error.message);
  return (
    <div className="mx-auto max-w-lg py-12">
      <div className="card p-6 text-center">
        <span className="mx-auto grid size-11 place-items-center rounded-md border border-danger/25 bg-danger-tint text-danger">
          <ShieldAlert className="size-5" aria-hidden />
        </span>
        <h1 className="mt-3 text-lg font-semibold text-ink-950">{denied ? "This area is outside your access" : "Something went wrong"}</h1>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-600">
          {denied
            ? "Your role or ward assignment does not permit this action. Access is enforced on the server and the attempt has been refused; no records were changed."
            : "The page could not be completed. Nothing has been saved. Try again, and contact the Chief of Staff if the problem continues."}
        </p>
        {error.digest && <p className="mt-2 font-mono text-[10px] text-ink-400">Reference: {error.digest}</p>}
        <div className="mt-4 flex justify-center gap-2">
          <button type="button" className="btn btn-primary btn-sm" onClick={() => reset()}>
            Try again
          </button>
          <Link href="/app/dashboard" className="btn btn-secondary btn-sm">
            Back to the overview
          </Link>
        </div>
      </div>
    </div>
  );
}
