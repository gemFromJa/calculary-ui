import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Header from "@/components/ui/header";
import Footer from "@/components/ui/footer";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import TanstackWrapper from "@/components/TanstackWrapper";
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
        {/* <QueryClientProvider client={queryClient}> */}
        {/* <AuthProvider> */}
        <TanstackWrapper>
          <Header />
          {children}
          <Footer />
          {/* </QueryClientProvider> */}
        </TanstackWrapper>
        {/* </AuthProvider> */}
      </body>
    </html>
  );
}
