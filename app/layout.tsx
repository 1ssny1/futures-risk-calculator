import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Futures Risk Calculator",
  description: "Responsive calculator for futures trade risk (RB, MCL, and more).",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
