import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Inkshift · open-source paraphraser",
  description: "Rephrase whole documents in the tone and English you want. Free and open source.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
