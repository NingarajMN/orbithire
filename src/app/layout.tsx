import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "OrbitHire — Global, India & Middle East IT Job Radar",
  description:
    "OrbitHire: Automated Worldwide, US Remote, India Tech & IT Services, and Middle East IT job radar (Entry Level & 3+ Years) with daily 9:00 PM US email alerts.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased min-h-screen">{children}</body>
    </html>
  );
}
