import Link from "next/link";
import { WifiOff } from "lucide-react";

export const metadata = { title: "You are offline" };

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <span className="grid size-11 place-items-center rounded-md border border-ink-950/10 bg-white text-forest-800">
        <WifiOff className="size-5" aria-hidden />
      </span>
      <h1 className="mt-4 font-display text-2xl text-forest-950">You are currently offline</h1>
      <p className="mt-2 text-[13px] leading-relaxed text-ink-600">
        Public pages you have opened before may still be available on this device. Field reports saved in the command centre remain on
        the device until connectivity returns and you sync them.
      </p>
      <p className="mt-3 rounded-md bg-sand-100 px-3 py-2 text-[11px] leading-relaxed text-ink-600">
        If you are a field officer: open the command centre and use <strong>Sync now</strong>. Do not clear this browser&apos;s site data
        before unsynced reports are uploaded — queued work can be lost.
      </p>
      <Link href="/" className="btn btn-primary mt-5">
        Try the public portal again
      </Link>
    </main>
  );
}
