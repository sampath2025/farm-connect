import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "sonner";
import { Connection } from "@/components/connection";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "FarmConnect",
  description: "Vegetables, fruit and rice straight from farmers around Nizamabad, for homes and restaurants.",
  applicationName: "FarmConnect",
  appleWebApp: { capable: true, title: "FarmConnect", statusBarStyle: "default" },
  icons: {
    icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }],
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#2e5232",
  colorScheme: "light",
  // Lets the page reach the screen edges, so the tab bar can leave room for the phone's own home bar.
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <Connection />
        {children}
        {/* Top of the screen, so a toast never covers the cart bar or the phone tab bar at the bottom. */}
        <Toaster position="top-center" richColors closeButton />
      </body>
    </html>
  );
}
