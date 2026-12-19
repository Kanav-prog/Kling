import type { Metadata } from "next";
import "@fontsource-variable/inter/index.css";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: {
    default: "KLING — Intelligent Cloud Infrastructure & Cost Optimization Platform",
    template: "%s · KLING",
  },
  description:
    "Understand infrastructure costs, predict scaling requirements, and discover smarter ways to run your cloud with deterministic modelling, 24-hour elasticity simulation, and cost optimization.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body>{children}</body>
    </html>
  );
}
