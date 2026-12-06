import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { GoogleAnalytics } from "@next/third-parties/google";
import { Analytics } from "@vercel/analytics/next";
import "@/styles/globals.css";
import { readVariant } from "@/lib/variant-server";
import { readDeviceId } from "@/lib/device";
import { AnalyticsContext } from "@/components/ui/AnalyticsContext";

const pretendard = localFont({
  src: [
    { path: "../fonts/Pretendard-Regular.woff2", weight: "400" },
    { path: "../fonts/Pretendard-SemiBold.woff2", weight: "500 600" },
    { path: "../fonts/Pretendard-Bold.woff2", weight: "700" },
    { path: "../fonts/Pretendard-ExtraBold.woff2", weight: "800" },
  ],
  variable: "--font-pretendard",
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Pickorea", template: "%s · Pickorea" },
  description: "사람들의 취향이 모이는 곳. 정답 없는 질문에 각자의 리스트를 적고, 나와 겹친 사람을 봐요",
  openGraph: { siteName: "Pickorea", locale: "ko_KR", type: "website" },
};

export const viewport: Viewport = { themeColor: "#F6F4EF", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const gaId = process.env.NEXT_PUBLIC_GA_ID;
  const [variant, deviceId] = await Promise.all([readVariant(), readDeviceId()]);
  return (
    <html lang="ko" className={pretendard.variable} data-variant={variant}>
      <body className="min-h-dvh bg-paper font-sans text-ink antialiased [word-break:keep-all]">
        <AnalyticsContext variant={variant} deviceId={deviceId} />
        {children}
        <Analytics />
      </body>
      {gaId ? <GoogleAnalytics gaId={gaId} /> : null}
    </html>
  );
}
