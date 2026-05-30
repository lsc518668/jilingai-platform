import type { Metadata } from "next";
import ShellLayout from "@/components/ShellLayout";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import "./globals.css";

export const metadata: Metadata = {
  title: "极灵AI",
  description: "极灵AI — AI创作平台",
  icons: { icon: "/images/logo.png" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" className="h-full antialiased">
      <head>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/npm/remixicon@4.6.0/fonts/remixicon.css"
          crossOrigin="anonymous"
        />
      </head>
      <body className="h-full overflow-hidden">
        <ErrorBoundary>
          <ShellLayout>{children}</ShellLayout>
        </ErrorBoundary>
      </body>
    </html>
  );
}
