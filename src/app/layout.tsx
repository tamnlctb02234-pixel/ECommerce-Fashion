import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Playfair_Display } from "next/font/google";
import "./globals.css";
import { SITE_NAME, SITE_URL } from "@/lib/env";

const fontSans = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans-google",
  display: "swap",
});

const fontDisplay = Playfair_Display({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-display-google",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME} — Thời trang tối giản`, template: `%s — ${SITE_NAME}` },
  description: "Cửa hàng thời trang tối giản: áo, quần, váy, túi xách và phụ kiện tinh tế, chất liệu chọn lọc, dễ phối mỗi ngày.",
  openGraph: { type: "website", siteName: SITE_NAME, locale: "vi_VN" },
  alternates: { canonical: "/" },
};
export const viewport: Viewport = { themeColor: "#f6f1e7", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={`${fontSans.variable} ${fontDisplay.variable}`} suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
