import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rentium — MCP Agent Network",
  description:
    "Rentium is an MCP agent network and AI agent marketplace. Swarm Radar alerts you when traders pile into one token; Rug Scanner scores every contract for risk.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
