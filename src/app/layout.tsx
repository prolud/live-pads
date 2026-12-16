import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { assetUrl } from "@/lib/pads";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const TOAST_OFFSET = { top: "var(--content-top)" };

export const metadata: Metadata = {
  title: "Live Pads",
  description: "Ambient pad player for live performance.",
  applicationName: "Live Pads",
  appleWebApp: {
    capable: true,
    title: "Live Pads",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: assetUrl("icons/icon-192.png"),
    apple: assetUrl("icons/apple-touch-icon.png"),
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#323233",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
      <body>
        <TooltipProvider delay={400}>{children}</TooltipProvider>
        <Toaster position="top-center" offset={TOAST_OFFSET} mobileOffset={TOAST_OFFSET} />
      </body>
    </html>
  );
}
