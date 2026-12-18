import type { Metadata } from "next";
import { Bacasime_Antique, Public_Sans } from "next/font/google";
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

// Rows rise once per visit (Motion board). If Home was already seen in this
// tab, mark it before first paint so the rows are simply in place.
const seenHomeScript = `try{if(sessionStorage.getItem("agency:seen-home"))document.documentElement.setAttribute("data-seen-home","")}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${display.variable} ${ui.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: seenHomeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
