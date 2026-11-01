import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center px-6 text-center">
      <p className="eyebrow">Page not found</p>
      <h1 className="mt-2 font-display text-3xl text-forest-950">This page is not available</h1>
      <p className="mt-2 text-[13px] leading-relaxed text-ink-600">
        The page may have moved, or the record may not be published. Published project and announcement pages are only available when
        approved for public release.
      </p>
      <div className="mt-5 flex gap-2">
        <Link href="/" className="btn btn-primary">Public portal</Link>
        <Link href="/app/dashboard" className="btn btn-secondary">Command centre</Link>
      </div>
    </main>
  );
}
