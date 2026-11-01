import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { PwaRuntime } from "@/components/pwa-runtime";

export const metadata: Metadata = {
  title: {
    default: "Cevil — Local Government Command Platform",
    template: "%s · Cevil",
  },
  description:
    "Cevil connects a Local Government Chairman, administrative team, ward coordinators, field officers and residents through one secure platform for development monitoring, citizen services and field operations.",
  applicationName: "Cevil",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
  openGraph: {
    title: "Cevil — Local Government Command Platform",
    description: "Digital governance, public engagement and field operations in one secure platform.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#0a3226",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-NG">
      <body className="min-h-dvh antialiased">
        {children}
        <PwaRuntime />
      </body>
    </html>
  );
}
