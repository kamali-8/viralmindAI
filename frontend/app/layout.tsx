import type { Metadata } from "next";
import "./globals.css";
import { Sidebar } from "@/components/Sidebar";

export const metadata: Metadata = {
  title: "VIRALMIND AI — Written Video Script Analyzer & Optimizer",
  description:
    "Paste a written video script and generate a grounded analysis report powered by local Ollama models.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="font-sans antialiased bg-[#070b18] text-slate-100 min-h-screen flex flex-col">
        <Sidebar />
        <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-7">
          {children}
        </main>
      </body>
    </html>
  );
}
