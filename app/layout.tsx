import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Digital Hub Sol CRM",
  description: "A thoughtful workspace for customers, invoices, and client communication.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
