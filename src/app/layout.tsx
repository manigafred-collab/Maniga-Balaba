import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import { PLATFORM } from "@/config/platform";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(PLATFORM.url),
  title: { default: `${PLATFORM.name} · Votre site internet créé par l'IA`, template: `%s · ${PLATFORM.name}` },
  description: "Décrivez votre activité : l'IA prépare un site vitrine complet, que vous modifiez sans coder et publiez en un clic.",
};

export const viewport: Viewport = { themeColor: "#2f2a85", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${inter.variable} ${fraunces.variable}`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
