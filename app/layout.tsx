'use client';

import { Inter } from "next/font/google";
import "./globals.css";
import { SessionProvider } from "next-auth/react";
import { ToastProvider } from "@/components/shared/Toast";
import SessionWatcher from "@/components/shared/SessionWatcher";
import Navbar from "@/components/shared/Navbar";
import WalletStatusBar from "@/components/shared/WalletStatusBar";
import Footer from "@/components/shared/Footer";
import { usePathname } from "next/navigation";

import { WalletProvider } from "@/context/WalletContext";
import { EventProvider } from "@/context/EventContext";
import { Toaster } from "sonner";
import EventNotifier from "@/components/shared/EventNotifier";

const inter = Inter({ subsets: ["latin"] });

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pathname = usePathname();
  const isDashboard = pathname.startsWith('/staker') || pathname.startsWith('/admin');

  return (
    <html lang="en">
      <body className={inter.className}>
        <SessionProvider>
          <WalletProvider>
            <EventProvider>
              <ToastProvider>
                <SessionWatcher>
                  <EventNotifier />
                  <WalletStatusBar />
                  {!isDashboard && <Navbar />}
                  <main className={!isDashboard ? "pt-12" : ""}>
                    <div className="blob blob-violet" />
                    <div className="blob blob-indigo" />
                    <div className="blob blob-fuchsia" />
                    {children}
                  </main>
                  {!isDashboard && <Footer />}
                  <Toaster position="top-right" theme="dark" richColors />
                </SessionWatcher>
              </ToastProvider>
            </EventProvider>
          </WalletProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
