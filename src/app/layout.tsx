import type { Metadata } from "next";
import { IBM_Plex_Sans, Roboto } from "next/font/google";
import { Providers } from "@/components/providers";
import { ensureDbReady } from "@/db";
import { ensureSiteCompetition } from "@/lib/competition";
import "./globals.css";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const plex = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex",
});
const roboto = Roboto({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-roboto" });

export const metadata: Metadata = {
  title: "WADL Tab",
  description: "Draws, results and team records for the Western Australian Debating League",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.png", type: "image/png", sizes: "32x32" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await ensureDbReady();
  await ensureSiteCompetition();

  return (
    <html lang="en" className={`${plex.variable} ${roboto.variable}`} suppressHydrationWarning>
      <body suppressHydrationWarning>
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
