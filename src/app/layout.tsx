import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "IntuiStat - Study Design Visualization Tool",
  description: "A visual sandbox for understanding how study design choices and analysis flexibility affect the reliability, uncertainty, and reproducibility of scientific results.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased font-sans">
        {children}
      </body>
    </html>
  );
}
