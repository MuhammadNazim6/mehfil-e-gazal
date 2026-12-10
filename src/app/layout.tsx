import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Kalam, Noto_Nastaliq_Urdu, Rozha_One } from "next/font/google";
import "./globals.css";

const serif = Cormorant_Garamond({ variable: "--font-serif", subsets: ["latin"], weight: ["400", "500", "600"], style: ["normal", "italic"] });
const display = Rozha_One({ variable: "--font-display", subsets: ["latin"], weight: "400" });
const hand = Kalam({ variable: "--font-hand", subsets: ["latin"], weight: ["300", "400"] });
const urdu = Noto_Nastaliq_Urdu({ variable: "--font-urdu", subsets: ["arabic"], weight: ["400", "600"] });

export const metadata: Metadata = {
  title: "Mehfil-e-Ghazal · Jagjit Singh & Gulzar",
  description: "An evening of ghazals: Jagjit Singh, Gulzar, Ghalib and a long night.",
  appleWebApp: { capable: true, title: "Mehfil", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { themeColor: "#1a0f14" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${serif.variable} ${display.variable} ${hand.variable} ${urdu.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
