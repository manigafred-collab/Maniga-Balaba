import type { Metadata, Viewport } from "next";
import { PLATFORM } from "@/config/platform";

// Espace client installable comme une application (manifeste + icônes).
export const metadata: Metadata = {
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: PLATFORM.name, statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#2f2a85" };

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return children;
}
