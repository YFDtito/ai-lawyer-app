import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const runtime = "edge";

export const metadata: Metadata = {
  title: "AI Lawyer",
  description:
    "AI-powered legal research, document intake, and drafting (informational only, not legal advice).",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <nav className="nav">
          <Link href="/" className="brand">
            AI Lawyer
          </Link>
          <Link href="/intake">Intake</Link>
          <Link href="/upload">Upload</Link>
          <Link href="/ask">Ask</Link>
          <Link href="/draft">Draft</Link>
        </nav>
        <main className="container">{children}</main>
      </body>
    </html>
  );
}
