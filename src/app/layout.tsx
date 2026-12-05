import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "AI Video Studio Pro – Vos vidéos IA en quelques minutes", template: "%s · AI Video Studio Pro" },
  description: "Créez des vidéos publicitaires, produit et cinématiques avec l'intelligence artificielle.",
};
export const viewport: Viewport = { themeColor: "#07070c", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="min-h-screen bg-glow">{children}</body>
    </html>
  );
}
