import type { Metadata } from "next";
import "@fontsource-variable/jetbrains-mono/index.css";

import "./globals.css";
import { Navbar } from "@/components/layout/Navbar";

export const metadata: Metadata = {
  title: "Revision Lab · Visual coding practice",
  description: "LeetCode + DSA Learning + Revision + Coding IDE",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="terminal-body">
        <div className="min-h-screen flex flex-col relative z-10">
          <Navbar />
          <main className="flex-1 terminal-main">{children}</main>
        </div>
      </body>
    </html>
  );
}
