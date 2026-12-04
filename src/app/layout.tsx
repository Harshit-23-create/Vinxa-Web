import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { ToastProvider } from "@/contexts/ToastContext";
import { CapabilityProvider } from "@/contexts/CapabilityContext";
import { AuthProvider } from "@/contexts/AuthContext";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Vinxa Web — Real-Time Meeting Intelligence",
  description:
    "AI-powered real-time meeting transcription, speaker attribution, evidence-linked decisions, action items, and RAG meeting assistant.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body
        className={`${inter.variable} ${jetbrains.variable} font-sans min-h-screen bg-background text-foreground`}
      >
        <ThemeProvider>
          <ToastProvider>
            <CapabilityProvider>
              <AuthProvider>{children}</AuthProvider>
            </CapabilityProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
