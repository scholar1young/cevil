"use client";

import { createContext, useContext, useId, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, Copy, Loader2, X } from "lucide-react";
import type { ActionResult } from "@/lib/action-result";
import { cn } from "@/lib/utils";

const PendingContext = createContext(false);

export function SubmitButton({
  children,
  variant = "primary",
  size,
  className,
  name,
  value,
  disabled,
  ariaLabel,
}: {
  children: ReactNode;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm";
  className?: string;
  name?: string;
  value?: string;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  const pending = useContext(PendingContext);
  return (
    <button
      type="submit"
      name={name}
      value={value}
      aria-label={ariaLabel}
      disabled={pending || disabled}
      className={cn("btn", `btn-${variant}`, size === "sm" && "btn-sm", className)}
    >
      {pending && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess,
  confirm,
  successMessage,
  compactStatus,
}: {
  action: (formData: FormData) => Promise<ActionResult>;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  confirm?: string;
  successMessage?: string;
  compactStatus?: boolean;
}) {
  const [state, setState] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();

  return (
    <PendingContext.Provider value={pending}>
      <form
        ref={formRef}
        className={className}
        onSubmit={(event) => {
          event.preventDefault();
          if (confirm && !window.confirm(confirm)) return;
          const formData = new FormData(
  event.currentTarget,
  event.nativeEvent.submitter as HTMLButtonElement
);
          startTransition(async () => {
            try {
              const result = await action(formData);
              setState(result);
              if (result.ok) {
                if (resetOnSuccess) formRef.current?.reset();
                router.refresh();
                if (result.redirect) router.push(result.redirect);
              }
            } catch {
              setState({ ok: false, message: "Something went wrong. Please try again." });
            }
          });
        }}
      >
        {children}
        {state?.message && (
          <p
            role="status"
            aria-live="polite"
            className={cn(
              "mt-2 flex items-start gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] leading-relaxed",
              state.ok ? "border-forest-700/25 bg-forest-50 text-forest-900" : "border-danger/25 bg-danger-tint text-[#7f2226]",
              compactStatus && "py-1",
            )}
          >
            {state.ok ? <Check className="mt-0.5 size-3 shrink-0" aria-hidden /> : <X className="mt-0.5 size-3 shrink-0" aria-hidden />}
            <span>{state.ok ? successMessage ?? state.message : state.message}</span>
          </p>
        )}
      </form>
    </PendingContext.Provider>
  );
}

export function Modal({
  trigger,
  title,
  description,
  children,
  wide,
}: {
  trigger: ReactNode;
  title: string;
  description?: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  return (
    <>
      <button type="button" className="contents" onClick={() => ref.current?.showModal()}>
        {trigger}
      </button>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        className={cn(
          "m-auto w-[calc(100%-1.5rem)] rounded-lg border border-ink-950/12 bg-white p-0 text-ink-900 shadow-2xl backdrop:bg-forest-950/45 backdrop:backdrop-blur-[1px]",
          wide ? "max-w-3xl" : "max-w-lg",
        )}
        onClick={(event) => {
          if (event.target === ref.current) ref.current?.close();
        }}
      >
        <div className="flex items-start justify-between gap-4 border-b border-ink-950/8 px-4 py-3">
          <div>
            <h2 id={titleId} className="text-sm font-semibold">
              {title}
            </h2>
            {description && <p className="mt-0.5 text-[11px] text-ink-500">{description}</p>}
          </div>
          <button type="button" onClick={() => ref.current?.close()} className="btn btn-ghost btn-sm -mr-1" aria-label="Close dialog">
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <div className="max-h-[75vh] overflow-y-auto px-4 py-4">{children}</div>
      </dialog>
    </>
  );
}

export function Disclosure({ summary, children, defaultOpen }: { summary: ReactNode; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details className="group border-b border-ink-950/8 last:border-0" open={defaultOpen}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3.5 py-2.5 text-[12px] font-medium text-ink-700 hover:bg-sand-100/60">
        {summary}
        <ChevronDown className="size-3.5 shrink-0 text-ink-400 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="px-3.5 pb-3.5">{children}</div>
    </details>
  );
}

export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-secondary btn-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
      {copied ? "Copied" : label}
    </button>
  );
}

export function ChipLinks({
  options,
  value,
  baseHref,
  param,
}: {
  options: { label: string; value: string }[];
  value?: string;
  baseHref: string;
  param: string;
}) {
  return (
    <div className="scrollbar-thin -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
      {options.map((option) => {
        const params = new URLSearchParams();
        if (option.value) params.set(param, option.value);
        const href = params.toString() ? `${baseHref}?${params.toString()}` : baseHref;
        const active = (value ?? "") === option.value;
        return (
          <a
            key={option.value || "all"}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
              active
                ? "border-forest-800 bg-forest-800 text-white"
                : "border-ink-950/12 bg-white text-ink-700 hover:border-forest-700/40 hover:text-forest-800",
            )}
          >
            {option.label}
          </a>
        );
      })}
    </div>
  );
}
