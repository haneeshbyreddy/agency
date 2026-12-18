import type { Metadata } from "next";
import { Bacasime_Antique, Public_Sans } from "next/font/google";
import { SeenScript } from "@/components/Seen";
import "./globals.css";

const display = Bacasime_Antique({
  subsets: ["latin", "latin-ext"],
  weight: "400",
  variable: "--font-bacasime",
  display: "swap",
});

const ui = Public_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-public-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "agency.", template: "%s · agency." },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${display.variable} ${ui.variable}`} suppressHydrationWarning>
      <head>
        <SeenScript />
      </head>
      <body>{children}</body>
    </html>
  );
}
