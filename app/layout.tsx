import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import TanstackWrapper from "@/components/TanstackWrapper";
import "./globals.css";
// import { AuthProvider } from "@/store/AuthContext";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Calculary",
  description: "Test your investment strategies with historical stock data",
};

// const queryClient = new QueryClient();

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <TanstackWrapper>{children}</TanstackWrapper>
      </body>
    </html>
  );
}
