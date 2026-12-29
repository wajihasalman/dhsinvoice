import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Northstar CRM — Client workspace",
  description: "A thoughtful workspace for customers, invoices, and client communication.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
