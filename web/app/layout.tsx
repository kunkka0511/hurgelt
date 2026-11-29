import type { Metadata, Viewport } from "next";
import { Inter, Onest } from "next/font/google";
import "./globals.css";

// Ө ө Ү ү нь cyrillic-ext дотор байдаг
const inter = Inter({ subsets: ["latin", "cyrillic", "cyrillic-ext"], variable: "--font-body", display: "swap" });
// Гарчиг: Onest (Netflix Sans-тай төстэй grotesk). Unbounded-д Ө, Ү үсэг байхгүй тул сольсон.
const onest = Onest({
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  weight: ["600", "800"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Хүрлээ — захиалгаа хянах",
  description: "Курьерыг газрын зураг дээр бодит цагаар хянаж, хэзээ ирэхийг мэдээрэй",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#14213d",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="mn" className={`${inter.variable} ${onest.variable}`}>
      <body>{children}</body>
    </html>
  );
}
