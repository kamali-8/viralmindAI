"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText, FileBarChart2, Settings, BrainCircuit } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Script Input", icon: FileText },
  { href: "/report", label: "Report", icon: FileBarChart2 },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-blue-500 shadow-lg shadow-violet-200">
            <BrainCircuit className="h-5 w-5 text-white" />
          </div>
          <div className="leading-tight">
            <p className="text-sm font-bold tracking-wide text-slate-900">
              VIRALMIND <span className="text-violet-600">AI</span>
            </p>
            <p className="text-[10px] text-slate-500 hidden sm:block">
              Written Script Analyzer
            </p>
          </div>
        </Link>

        <nav className="flex items-center gap-1.5">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/"
                ? pathname === "/" || pathname === "/analyze"
                : pathname.startsWith(href) ||
                  (href === "/report" && pathname.startsWith("/results"));
            return (
              <Link
                key={href}
                href={href}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium transition-all ${
                  active
                    ? "bg-gradient-to-r from-violet-50 to-blue-50 text-violet-700 border border-violet-200"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-transparent"
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${active ? "text-violet-600" : "text-slate-500"}`}
                />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
