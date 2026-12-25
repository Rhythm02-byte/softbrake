import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rider Voice Support",
  description: "Hands-free voice support for motorcycle riders",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
