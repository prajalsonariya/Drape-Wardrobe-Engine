import type { Metadata, Viewport } from "next";
import { APP_FULL_TITLE, APP_NAME, APP_TAGLINE, APP_THEME_COLOR } from "@/config/app";
import "./globals.css";

export const metadata: Metadata = {
  title: APP_FULL_TITLE,
  description: APP_TAGLINE,
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: APP_NAME,
  },
};

export const viewport: Viewport = {
  themeColor: APP_THEME_COLOR,
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased bg-[#F4F2EE] text-[#1A1918] min-h-screen selection:bg-[#1A1918]/15">
        {children}
      </body>
    </html>
  );
}
