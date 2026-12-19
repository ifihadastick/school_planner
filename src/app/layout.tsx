import type { Metadata } from "next";
import { Fraunces, Source_Sans_3 } from "next/font/google";
import { Gate } from "@/components/gate";
import "./globals.css";

const sourceSans = Source_Sans_3({
  variable: "--font-source",
  subsets: ["latin"],
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "School Planner",
  description: "Homework, events, and the school tasks that need you.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sourceSans.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="min-h-full">
        <Gate>{children}</Gate>
      </body>
    </html>
  );
}
