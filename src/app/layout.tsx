import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { Nav } from "@/components/Nav";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "WHU Warehouse Dashboard",
  description: "Database & dashboard gudang: WHU, Incoming, Outgoing, Item Summary, Warehouse Condition Report",
};

// Diterapkan sebelum paint agar tema tersimpan langsung aktif (anti-flash).
const themeScript = `(function(){try{var t=localStorage.getItem('whu-theme');if(t!=='light'&&t!=='dark'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}var e=document.documentElement;e.setAttribute('data-theme',t);e.style.colorScheme=t;}catch(_){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <Script id="theme-init" strategy="beforeInteractive">
          {themeScript}
        </Script>
        <div className="flex min-h-screen flex-col md:flex-row">
          <Nav />
          <main className="flex-1 min-w-0 p-4 sm:p-5 lg:p-7">{children}</main>
        </div>
      </body>
    </html>
  );
}
