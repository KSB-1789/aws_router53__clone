"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Clock, Globe, ShieldCheck } from "lucide-react";
import { ConsoleShell, type BreadcrumbItem } from "@/components/ConsoleShell";
import { useConsole } from "@/context/ConsoleContext";

interface ComingSoonViewProps {
  title: string;
  subtitle: string;
  breadcrumbs: BreadcrumbItem[];
  description: string;
  plannedFeatures: string[];
  showDashboardMetrics?: boolean;
}

export function ComingSoonView({
  title,
  subtitle,
  breadcrumbs,
  description,
  plannedFeatures,
  showDashboardMetrics = false,
}: ComingSoonViewProps) {
  const { awsContext } = useConsole();

  return (
    <ConsoleShell breadcrumbs={breadcrumbs}>
      <div className="space-y-5">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#fff4e5] dark:bg-[#332412] text-[#b45309] dark:text-[#ffb74d] border border-[#f59e0b]/40">
                <Clock className="w-3 h-3" />
                Coming Soon
              </span>
            </div>
            <p className="text-xs text-[#5f6b7a] dark:text-[#9ba7b6] mt-1">
              {subtitle}
            </p>
          </div>
          <Link
            href="/hosted-zones"
            className="inline-flex items-center gap-2 px-4 py-2 rounded font-semibold text-xs bg-[#ec7211] hover:bg-[#dd6b10] dark:bg-[#ff9900] dark:hover:bg-[#ec7211] text-white dark:text-[#0f141a] transition-colors self-start"
          >
            <Globe className="w-3.5 h-3.5" />
            Go to Hosted zones
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Optional Route 53 Summary Strip for Dashboard */}
        {showDashboardMetrics && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] rounded p-4">
              <div className="text-xs text-[#5f6b7a] dark:text-[#9ba7b6] font-medium">
                Active Hosted Zones
              </div>
              <div className="text-2xl font-bold mt-1 font-mono">
                {awsContext?.service_quotas.hosted_zones_used ?? "–"}
              </div>
              <Link
                href="/hosted-zones"
                className="text-xs text-[#0972d3] dark:text-[#539fe5] hover:underline mt-2 inline-block"
              >
                Manage hosted zones →
              </Link>
            </div>
            <div className="bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] rounded p-4">
              <div className="text-xs text-[#5f6b7a] dark:text-[#9ba7b6] font-medium">
                AWS Account Scope
              </div>
              <div className="text-lg font-bold mt-1">
                {awsContext?.account_alias || "acme-prod-dns"}
              </div>
              <div className="text-xs text-[#5f6b7a] dark:text-[#9ba7b6] mt-2 font-mono">
                {awsContext?.account_id || "4829-1039-5821"} · Global
              </div>
            </div>
            <div className="bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] rounded p-4">
              <div className="text-xs text-[#5f6b7a] dark:text-[#9ba7b6] font-medium">
                Estimated Monthly Route 53 Cost
              </div>
              <div className="text-2xl font-bold mt-1 font-mono">
                ${(awsContext?.estimated_monthly_route53_usd ?? 2.25).toFixed(2)}
              </div>
              <div className="text-xs text-[#5f6b7a] dark:text-[#9ba7b6] mt-2">
                {awsContext?.billing_status || "Active · Pay-As-You-Go"}
              </div>
            </div>
          </div>
        )}

        {/* Cloudscape Info Panel */}
        <div className="bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] rounded shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#eaeded] dark:border-[#2a3848] bg-[#fafafa] dark:bg-[#121a24] flex items-center justify-between">
            <h2 className="text-sm font-bold">{title} workspace preview</h2>
            <span className="text-[11px] font-mono text-[#5f6b7a] dark:text-[#9ba7b6]">
              Roadmap Module
            </span>
          </div>
          <div className="p-5 sm:p-6 space-y-5">
            <p className="text-sm text-[#16191f] dark:text-[#d5dbdb] leading-relaxed max-w-3xl">
              {description}
            </p>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#5f6b7a] dark:text-[#9ba7b6] mb-3">
                Planned Route 53 Capabilities
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {plannedFeatures.map((feat, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2.5 p-3 rounded border border-[#eaeded] dark:border-[#2a3848] bg-[#f8f9fa] dark:bg-[#121a24] text-xs"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#0972d3] dark:text-[#539fe5] shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-[#eaeded] dark:border-[#2a3848] flex flex-wrap items-center gap-3">
              <Link
                href="/hosted-zones"
                className="px-3.5 py-2 rounded text-xs font-semibold border border-[#0972d3] text-[#0972d3] dark:border-[#539fe5] dark:text-[#539fe5] hover:bg-[#f2f8fd] dark:hover:bg-[#1b2b3b] transition-colors"
              >
                Return to Hosted zones
              </Link>
              <span className="text-xs text-[#5f6b7a] dark:text-[#9ba7b6]">
                Full DNS zone &amp; record management is active in Hosted zones.
              </span>
            </div>
          </div>
        </div>
      </div>
    </ConsoleShell>
  );
}
