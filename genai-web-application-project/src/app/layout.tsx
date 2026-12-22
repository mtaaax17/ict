import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "DineWise - AI-powered smart menus that care about your health",
  description:
    "Scan a QR code, tell DineWise how you feel, and get AI-picked dishes that are safe and delicious for you. Cart, live order tracking, waiter call, bill request and a full owner dashboard.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f3d2e",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
