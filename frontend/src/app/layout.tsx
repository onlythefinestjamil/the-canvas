import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "The Canvas — AI Creative Studio",
    template: "%s — The Canvas",
  },
  description:
    "Local AI creative studio from Momentum Labs. Generate on your own engine. The legal pages in this app are drafts and are not a public policy URL.",
  applicationName: "The Canvas",
  robots: { index: false, follow: false },
  openGraph: {
    title: "The Canvas — AI Creative Studio",
    description: "Local AI creative studio from Momentum Labs.",
    locale: "en_US",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#080612",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="bg-bg text-gray-100 antialiased">
        <a className="skip-link" href="#studio-main">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
