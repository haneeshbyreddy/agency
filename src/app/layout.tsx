import type { Metadata } from "next";
import { loadAgencyName } from "@/lib/agency";
import { Bacasime_Antique, Public_Sans } from "next/font/google";
import localFont from "next/font/local";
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

/*
 * Numbers in the display face. Bacasime's own figures are old-style: small,
 * light and bobbing up and down, so "₹3,10,000" read as smaller than its
 * words. The digits and the rupee sign come from Public Sans instead (the UI
 * face, regular), placed first in the display stack with a unicode-range, so
 * every other character is still Bacasime. The two files are Public Sans as
 * Google Fonts serves it (SIL Open Font License 1.1); see src/fonts/README.md.
 * No fallback font: one without a unicode-range would take every character.
 */
const digits = localFont({
  src: "../fonts/public-sans-latin.woff2",
  weight: "400",
  variable: "--font-display-digits",
  display: "swap",
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0030-0039" }],
});

// Preloaded like the digits: a headline that opens with "₹3,10,000" would
// otherwise be drawn with Bacasime's ₹ first and reflow when this arrives.
const rupee = localFont({
  src: "../fonts/public-sans-latin-ext.woff2",
  weight: "400",
  variable: "--font-display-rupee",
  display: "swap",
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+20B9" }],
});

// Tabs carry the studio's own name, as set on Agency.
export async function generateMetadata(): Promise<Metadata> {
  // Only the tab's title: if the database can't answer, the page itself says "Stuck.", and the tab still reads "agency.".
  const name = `${await loadAgencyName().catch(() => "agency")}.`;
  return { title: { default: name, template: `%s · ${name}` } };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${display.variable} ${ui.variable} ${digits.variable} ${rupee.variable}`} suppressHydrationWarning>
      <head>
        <SeenScript />
      </head>
      <body>{children}</body>
    </html>
  );
}
