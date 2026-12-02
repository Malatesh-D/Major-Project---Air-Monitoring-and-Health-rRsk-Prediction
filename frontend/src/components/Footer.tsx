"use client";

import React from "react";
import NextLink from "next/link";
import { Wind } from "lucide-react";

export const Footer: React.FC = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-slate-800 bg-slate-950 text-slate-400 text-xs py-8 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
        {/* Left Section: Brand, Tagline, Dynamic Copyright */}
        <div className="flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-left gap-3 sm:gap-4">
          <NextLink href="/" className="flex items-center space-x-2 group">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center shadow-md shadow-emerald-500/20 group-hover:scale-105 transition-transform">
              <Wind className="w-4 h-4 text-white" />
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="font-bold text-sm text-white tracking-tight">AirGuard</span>
              <span className="text-[10px] px-1 py-0.2 rounded font-mono bg-emerald-500/20 text-emerald-400 font-bold border border-emerald-500/30">
                AI
              </span>
            </div>
          </NextLink>

          <div className="sm:border-l sm:border-slate-800 sm:pl-4 space-y-0.5">
            <p className="text-[11px] text-slate-300 font-medium">
              Intelligent air quality insights for a healthier tomorrow.
            </p>
            <p className="text-[11px] text-slate-500">
              © {currentYear} AirGuard AI. All rights reserved.
            </p>
          </div>
        </div>

        {/* Right Section: Professional Clean Navigation Links */}
        <nav aria-label="Footer Navigation">
          <ul className="flex flex-wrap items-center justify-center gap-6 sm:gap-8 text-xs font-medium text-slate-400">
            <li>
              <NextLink
                href="/privacy"
                className="hover:text-emerald-400 transition-colors focus:outline-none focus:text-emerald-400"
              >
                Privacy Policy
              </NextLink>
            </li>
            <li>
              <NextLink
                href="/terms"
                className="hover:text-emerald-400 transition-colors focus:outline-none focus:text-emerald-400"
              >
                Terms of Service
              </NextLink>
            </li>
            <li>
              <NextLink
                href="/data-sources"
                className="hover:text-emerald-400 transition-colors focus:outline-none focus:text-emerald-400"
              >
                Data Sources
              </NextLink>
            </li>
            <li>
              <NextLink
                href="/contact"
                className="hover:text-emerald-400 transition-colors focus:outline-none focus:text-emerald-400"
              >
                Contact Us
              </NextLink>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
};
