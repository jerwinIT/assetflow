import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, JetBrains_Mono } from "next/font/google";
import "./globals.css";

// Variable names match docs/design.md: --font (sans) and --mono.
// Set on <body> so they override the :root fallback stacks in globals.css.
const sans = Bricolage_Grotesque({
  variable: "--font",
  subsets: ["latin"],
  axes: ["opsz"],
  fallback: ["ui-sans-serif", "system-ui", "sans-serif"],
});

const mono = JetBrains_Mono({
  variable: "--mono",
  subsets: ["latin"],
  weight: "400",
  fallback: ["ui-monospace", "Consolas", "monospace"],
});

export const metadata: Metadata = {
  title: "AssetFlow",
  description: "Track your agency's business assets in one place.",
};

export const viewport: Viewport = {
  themeColor: "#0A0E14",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // Dark only (docs/design.md): the `dark` class turns on shadcn's dark: variants.
    <html lang="en" className="dark h-full">
      <body className={`${sans.variable} ${mono.variable} flex min-h-full flex-col`}>
        {children}
      </body>
    </html>
  );
}
