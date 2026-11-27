import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "qordrz Voice POS",
  description:
    "Voice-first Point of Sale for Bharat's small businesses. Speak your order in Hindi or English.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50">{children}</body>
    </html>
  );
}
