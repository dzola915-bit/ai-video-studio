import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "AI Video Studio Pro – Vídeos com IA em minutos", template: "%s · AI Video Studio Pro" },
  description: "Crie vídeos publicitários, de produto e cinematográficos com inteligência artificial. Pagamento em Kwanza via Multicaixa.",
};
export const viewport: Viewport = { themeColor: "#07070c", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-AO">
      <body className="min-h-screen bg-glow">{children}</body>
    </html>
  );
}
