import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import AppFrame from "@/components/shell/AppFrame";
const plusJakarta = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap", variable: "--font-plus-jakarta" });
export const metadata: Metadata = {
  title: "FaultPlane — AI Runtime Control Plane",
  applicationName: "FaultPlane",
  description: "Runtime resilience for long-running AI workloads. Detect infrastructure signals, evaluate policies and verify recovery.",
  icons: {
    icon: "/icon.png",
    shortcut: "/icon.png",
    apple: "/icon.png",
  },
};
export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en" suppressHydrationWarning><body className={plusJakarta.variable}><AppFrame>{children}</AppFrame></body></html>;
}
