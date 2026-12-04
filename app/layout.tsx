import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const title = "HospitalBuddy — Know the price before you go";
const description =
  "Compare what Atlanta hospitals charge for the same procedure: cash prices, insurer rates and list prices, from the hospitals' own published price files.";

export const metadata: Metadata = {
  metadataBase: new URL("https://hospitalbuddy.org"),
  title,
  description,
  openGraph: {
    title,
    description: "Compare hospital prices near you, personalized to your insurance and needs.",
    type: "website",
    url: "https://hospitalbuddy.org/",
  },
};

export const viewport: Viewport = {
  themeColor: "#0f766e",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        <Nav />
        <main className="container page">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
