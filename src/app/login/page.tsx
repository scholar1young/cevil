import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Lock, ShieldCheck } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getBranding } from "@/lib/settings";
import { LoginForm } from "@/components/login-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Staff sign in" };

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect("/app/dashboard");
  const branding = await getBranding();

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_0.95fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-forest-950 p-10 text-sand-100 lg:flex">
        <div className="grid-lines pointer-events-none absolute inset-0 opacity-40" aria-hidden />
        <div className="relative">
          <Link href="/" className="flex items-center gap-3">
            <svg viewBox="0 0 128 128" className="size-10" aria-hidden>
              <rect width="128" height="128" rx="26" fill="#06231a" />
              <path d="M64 20l34 15v27c0 22-14 37-34 46-20-9-34-24-34-46V35z" fill="#14543e" stroke="#86b7a2" strokeWidth="3" />
              <path d="M80 51a20 20 0 1 0 0 26" fill="none" stroke="#f5f1e8" strokeWidth="8" strokeLinecap="round" />
            </svg>
            <span>
              <span className="block text-sm font-semibold tracking-[0.2em] text-sand-50">CEVIL</span>
              <span className="block text-[10px] uppercase tracking-[0.1em] text-sand-300/80">Governance command platform</span>
            </span>
          </Link>
        </div>
        <div className="relative max-w-md">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-forest-300">Private command centre</p>
          <h1 className="mt-3 font-display text-[2.2rem] leading-[1.12] text-sand-50">
            One operational picture.
            <br />
            Every ward, every commitment.
          </h1>
          <p className="mt-3 text-[13px] leading-relaxed text-sand-300">
            {branding.lgaName} — monitor development projects, review field evidence, coordinate tasks and respond to residents from a
            single secure workspace.
          </p>
          <ul className="mt-6 space-y-2.5 text-[12px] text-sand-200">
            {[
              "Role and ward scope enforced on the server for every request",
              "Field reporting that keeps working without connectivity",
              "Publication and privilege changes recorded in an audit trail",
            ].map((line) => (
              <li key={line} className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-forest-300" aria-hidden />
                {line}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-[10.5px] leading-relaxed text-sand-300/60">
          Authorised officers only. Access is logged.
        </p>
      </div>

      <div className="flex flex-col justify-center px-5 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-sm">
          <Link href="/" className="mb-8 inline-flex items-center gap-1.5 text-[11.5px] font-medium text-forest-800 hover:underline">
            <ArrowLeft className="size-3.5" aria-hidden /> Back to the public portal
          </Link>
          <div className="mb-5 flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-sm bg-forest-800 text-white"><Lock className="size-4" aria-hidden /></span>
            <div>
              <h2 className="text-lg font-semibold text-ink-950">Staff sign in</h2>
              <p className="text-[11px] text-ink-500">Authorised accounts only</p>
            </div>
          </div>

          <LoginForm/>
          <p className="mt-5 text-[10.5px] leading-relaxed text-ink-400">
          Authorised officers only. Access is logged.
          </p>
        </div>
      </div>
    </div>
  );
}
