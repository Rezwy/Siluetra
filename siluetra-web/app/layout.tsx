import type { Metadata } from "next";
import { Space_Grotesk, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const space = Space_Grotesk({ variable: "--font-space", subsets: ["latin"] });
const mono = JetBrains_Mono({ variable: "--font-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Siluetra — Every detail, beautifully separated",
  description: "Remove image backgrounds and export a full-resolution transparent PNG with Siluetra.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="en" className={`${space.variable} ${mono.variable}`}><body>{children}</body></html>;
}
