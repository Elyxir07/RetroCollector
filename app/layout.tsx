import Link from "next/link";
import './globals.css';
import type { Metadata } from "next";

export const metadata: Metadata = {
    title: {
      default: 'Retro Collector',
      template: 'Retro Collector - %s',
    },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
