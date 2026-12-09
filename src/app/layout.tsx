import type { Metadata } from "next";
import { Archivo, Public_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { FleetProvider } from "@/components/fleet-provider";
import { AppShell } from "@/components/app-shell";

const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo", axes: ["wdth"] });
const publicSans = Public_Sans({ subsets: ["latin"], variable: "--font-public" });
const jbmono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jbmono" });

export const metadata: Metadata = {
  title: "Velocity Fleet Control",
  description: "Fleet maintenance actions for Velocity Transport Solutions",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-AU" className={`${archivo.variable} ${publicSans.variable} ${jbmono.variable}`}>
      <body>
        <FleetProvider>
          <AppShell>{children}</AppShell>
        </FleetProvider>
      </body>
    </html>
  );
}
