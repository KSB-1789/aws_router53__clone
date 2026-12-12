"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Info, ShieldCheck } from "lucide-react";
import { ConsoleShell, type BreadcrumbItem } from "@/components/ConsoleShell";

interface ComingSoonViewProps {
  title: string;
  subtitle: string;
  breadcrumbs: BreadcrumbItem[];
  description: string;
  plannedFeatures: string[];
}

export function ComingSoonView({
  title,
  subtitle,
  breadcrumbs,
  description,
  plannedFeatures,
}: ComingSoonViewProps) {
  return (
    <ConsoleShell
      breadcrumbs={breadcrumbs}
      infoTitle={title}
      infoDescription={subtitle}
    >
      <div className="space-y-4">
        {/* Page Header (plain h1, NO purple Route 53 icon) */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-[20px] font-bold tracking-tight text-[#000716] dark:text-[#eaeded]">
              {title}
            </h1>
            <p className="text-xs text-[#5f6b7a] dark:text-[#9ba7b6] mt-0.5">
              {subtitle}
            </p>
          </div>

          <Link
            href="/route53/hosted-zones"
            className="inline-flex items-center gap-2 px-5 py-1.5 rounded-full font-bold text-xs bg-[#ec7211] hover:bg-[#eb5f07] dark:bg-[#ff9900] dark:hover:bg-[#ec7211] text-white dark:text-[#0f141a] transition-colors self-start"
          >
            <span>Go to Hosted zones</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </Link>
        </div>

        {/* Cloudscape Info Alert Banner (flex items-start gap-2 + mt-[2px] shrink-0 on w-4 h-4 SVG) */}
        <div className="flex items-start gap-2 px-4 py-3 rounded-lg border border-[#0972d3] bg-[#f2f8fd] dark:bg-[#152433] text-[14px] leading-[20px] text-[#000716] dark:text-[#eaeded]">
          <Info className="w-4 h-4 mt-[2px] shrink-0 text-[#0972d3] dark:text-[#539fe5]" />
          <span>
            <strong>Coming soon:</strong> This feature is coming soon in this sandbox. Full Hosted Zones and DNS Record management is active under{" "}
            <Link
              href="/route53/hosted-zones"
              className="text-[#0972d3] hover:text-[#033160] dark:text-[#539fe5] font-semibold hover:underline"
            >
              Hosted zones
            </Link>
            .
          </span>
        </div>

        {/* Cloudscape Empty State / Capabilities Card */}
        <div className="bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] rounded-lg shadow-none overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#e9ebed] dark:border-[#2a3848]">
            <h2 className="text-sm font-bold">{title} overview</h2>
          </div>
          <div className="p-5 sm:p-6 space-y-5">
            <p className="text-sm text-[#000716] dark:text-[#d5dbdb] leading-relaxed max-w-3xl">
              {description}
            </p>

            <div>
              <h3 className="text-xs font-bold text-[#5f6b7a] dark:text-[#9ba7b6] mb-3">
                Planned Route 53 Capabilities
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {plannedFeatures.map((feat, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2 p-3 rounded-lg border border-[#e9ebed] dark:border-[#2a3848] bg-[#fafafa] dark:bg-[#121a24] text-xs"
                  >
                    <ShieldCheck className="w-4 h-4 mt-[1px] text-[#0972d3] dark:text-[#539fe5] shrink-0" />
                    <span>{feat}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-[#e9ebed] dark:border-[#2a3848] flex flex-wrap items-center gap-3">
              <Link
                href="/route53/hosted-zones"
                className="px-4 py-1.5 rounded-full text-xs font-bold bg-white dark:bg-[#16202c] border border-[#5f6b7a] text-[#000716] dark:border-[#8d99a8] dark:text-[#eaeded] hover:bg-[#f2f3f3] dark:hover:bg-[#1f2d3d] transition-colors"
              >
                Return to Hosted zones
              </Link>
            </div>
          </div>
        </div>
      </div>
    </ConsoleShell>
  );
}
