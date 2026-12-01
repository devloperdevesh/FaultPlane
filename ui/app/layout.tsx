import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import AppFrame from "@/components/shell/AppFrame";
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
  return <html lang="en" suppressHydrationWarning><body><AppFrame>{children}</AppFrame></body></html>;
}
