import type { Metadata } from "next";
import { Archivo, Public_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import raw from "@/data/fleet.json";
import { FleetProvider } from "@/components/fleet-provider";
import { AppShell } from "@/components/app-shell";
import { LIVE } from "@/lib/supabase/env";
import type { FleetData } from "@/lib/types";

const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo", axes: ["wdth"] });
const publicSans = Public_Sans({ subsets: ["latin"], variable: "--font-public" });
const jbmono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jbmono" });

export const metadata: Metadata = {
  title: "Velocity Fleet Control",
  description: "Fleet maintenance actions for Velocity Transport Solutions",
};

async function Body({ children }: { children: React.ReactNode }) {
  if (!LIVE) {
    return (
      <FleetProvider initial={raw as unknown as FleetData} live={false} meta={null} user={null}>
        <AppShell>{children}</AppShell>
      </FleetProvider>
    );
  }
  const { currentMember, loadFleet } = await import("@/lib/fleet-data");
  const { email, member } = await currentMember();
  // Not signed in: only /login and /auth reach here (the proxy redirects everything else).
  if (!email) return <main className="px-4">{children}</main>;
  if (!member) {
    return (
      <main className="mx-auto mt-16 max-w-md rounded-xl border border-ink/10 bg-white p-8 text-sm">
        <h1 className="mb-2 font-display text-lg font-bold">No access yet</h1>
        <p className="mb-6 text-ink/70">{email} is signed in but is not on the Velocity Fleet Control user list. Ask your fleet manager to add you.</p>
        <form action="/auth/signout" method="post"><button className="underline">Sign out</button></form>
      </main>
    );
  }
  const { data, meta } = await loadFleet();
  return (
    <FleetProvider initial={data} live meta={meta} user={{ email, role: member.role }}>
      <AppShell>{children}</AppShell>
    </FleetProvider>
  );
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-AU" className={`${archivo.variable} ${publicSans.variable} ${jbmono.variable}`}>
      <body><Body>{children}</Body></body>
    </html>
  );
}
