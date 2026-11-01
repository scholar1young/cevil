import type { ReactNode } from "react";
import { PublicFooter, PublicHeader } from "@/components/public-shell";
import { getBranding } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function PublicLayout({ children }: { children: ReactNode }) {
  const branding = await getBranding();
  return (
    <div className="flex min-h-dvh flex-col bg-sand-50">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-sm focus:bg-forest-900 focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>
      <PublicHeader branding={branding} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <PublicFooter branding={branding} />
    </div>
  );
}
