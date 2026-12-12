import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { ToastProvider } from "@/components/providers/toast-provider";

export const metadata: Metadata = {
  title: "HuquqLab — Huquq fanidan milliy sertifikat va OTMga tayyorgarlik platformasi",
  description:
    "O'zbekistonlik abituriyentlar uchun o'zbek tilida ishlaydigan, AI yordamida shaxsiylashtirilgan huquqiy ta'lim va imtihon tayyorgarlik platformasi.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="uz" suppressHydrationWarning>
      <body className="min-h-screen font-sans antialiased">
        <ThemeProvider>
          <ToastProvider>{children}</ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
