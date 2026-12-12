"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Activity,
  ExternalLink,
  Globe,
  Info,
  Route,
  Search,
  Server,
  X,
} from "lucide-react";
import { ConsoleShell } from "@/components/ConsoleShell";
import { Route53BadgeIcon } from "@/components/AwsIcons";
import { useConsole } from "@/context/ConsoleContext";

export function DashboardClient() {
  const { awsContext, notify } = useConsole();
  const [domainCheckInput, setDomainCheckInput] = useState("");
  const [checkResult, setCheckResult] = useState<{
    domain: string;
    available: boolean;
    price: string;
  } | null>(null);
  const [pricingOpen, setPricingOpen] = useState(false);

  const zonesUsed = awsContext?.service_quotas.hosted_zones_used ?? 4;
  const zonesLimit = awsContext?.service_quotas.hosted_zones_limit ?? 500;
  const zonesPct = Math.min(100, Math.max(2, Math.round((zonesUsed / zonesLimit) * 100)));

  const healthUsed = awsContext?.service_quotas.health_checks_used ?? 0;
  const healthLimit = awsContext?.service_quotas.health_checks_limit ?? 200;

  const handleDomainInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setDomainCheckInput(val);
    if (!val.trim()) {
      setCheckResult(null);
    }
  };

  const handleClearDomainInput = () => {
    setDomainCheckInput("");
    setCheckResult(null);
  };

  const handleDomainCheck = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = domainCheckInput.trim().toLowerCase();
    if (!cleaned) return;
    const domain = cleaned.includes(".") ? cleaned : `${cleaned}.com`;
    const isTaken = domain === "example.com" || domain === "acme-cloud.io";
    setCheckResult({
      domain,
      available: !isTaken,
      price: domain.endsWith(".io") ? "$39.00 / year" : "$13.00 / year",
    });
  };

  return (
    <ConsoleShell
      breadcrumbs={[{ label: "Dashboard" }]}
      infoTitle="Amazon Route 53 Dashboard"
      infoDescription="Overview of your hosted zones, DNS quotas, domain registration, and Route 53 services."
      fullBleed
    >
      <div className="flex flex-col">
        {/* Full-Width Dark Hero Header (#0f1b2a) */}
        <section className="bg-[#0f1b2a] text-white border-b border-[#232f3e]">
          <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* Left Hero Info */}
            <div className="lg:col-span-7 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#9ba7b6]">
                Networking &amp; Content Delivery
              </div>
              <div className="flex items-center gap-3">
                <Route53BadgeIcon className="w-9 h-9 shrink-0 block" />
                <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight leading-tight text-white">
                  Amazon Route 53
                </h1>
              </div>
              <p className="text-[14px] text-[#d5dbdb] max-w-2xl leading-relaxed">
                Reliable and cost-effective way to route end users to Internet applications
              </p>
              <div className="pt-1 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setPricingOpen((v) => !v)}
                  className="px-4 py-1.5 rounded-full text-xs font-bold border border-white/70 text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  Pricing
                </button>
                <Link
                  href="/route53/hosted-zones"
                  className="px-5 py-1.5 rounded-full text-xs font-bold bg-[#ec7211] hover:bg-[#eb5f07] text-white transition-colors"
                >
                  View hosted zones
                </Link>
              </div>
              {pricingOpen && (
                <div className="mt-2 p-3 rounded-lg bg-[#16202c] border border-[#2a3848] text-xs text-[#d5dbdb] max-w-xl">
                  <strong className="text-white">Mocked Pricing Reference:</strong> $0.50 per hosted zone / month (first 25 zones), $0.40 per million standard DNS queries.
                </div>
              )}
            </div>

            {/* Right: Prominent White "Register domain" Card */}
            <div className="lg:col-span-5">
              <div className="bg-white dark:bg-[#16202c] text-[#000716] dark:text-[#eaeded] border border-[#d5dbdb] dark:border-[#2a3848] rounded-lg p-5 shadow-none">
                <h2 className="text-base font-bold mb-1">Register domain</h2>
                <p className="text-xs text-[#5f6b7a] dark:text-[#9ba7b6] mb-3">
                  Check domain availability to register a new domain or transfer an existing one.
                </p>
                <form onSubmit={handleDomainCheck} className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-[#5f6b7a] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={domainCheckInput}
                      onChange={handleDomainInputChange}
                      placeholder="Enter a domain name (e.g. mybrand.dev)"
                      className="w-full h-8 pl-8 pr-7 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] text-xs focus:outline-none focus:ring-2 focus:ring-[#0972d3]"
                    />
                    {domainCheckInput.length > 0 && (
                      <button
                        type="button"
                        onClick={handleClearDomainInput}
                        aria-label="Clear domain search"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[#5f6b7a] hover:text-[#000716] dark:text-[#9ba7b6] dark:hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={!domainCheckInput.trim()}
                    className="px-4 py-1.5 rounded-full text-xs font-bold bg-white dark:bg-[#16202c] border border-[#5f6b7a] dark:border-[#8d99a8] text-[#000716] dark:text-[#eaeded] hover:bg-[#f2f3f3] dark:hover:bg-[#1f2d3d] disabled:border-[#9ba7b6] disabled:text-[#9ba7b6] dark:disabled:border-[#3d4d5e] dark:disabled:text-[#5f6b7a] disabled:hover:bg-white dark:disabled:hover:bg-[#16202c] disabled:cursor-not-allowed cursor-pointer"
                  >
                    Check
                  </button>
                </form>

                {checkResult && (
                  <div className="mt-2.5 px-3 py-2 rounded border border-[#d5dbdb] dark:border-[#2a3848] bg-[#f8f9fa] dark:bg-[#121a24] text-xs flex items-center justify-between">
                    <span>
                      <strong className="font-mono">{checkResult.domain}</strong>{" "}
                      {checkResult.available ? (
                        <span className="text-[#037f0c] dark:text-[#7ce366] font-semibold">
                          is available ({checkResult.price})
                        </span>
                      ) : (
                        <span className="text-[#d91515] dark:text-[#ff8a8a] font-semibold">
                          is unavailable
                        </span>
                      )}
                    </span>
                    <span className="text-[11px] text-[#5f6b7a] dark:text-[#9ba7b6]">
                      Mocked lookup
                    </span>
                  </div>
                )}

                <div className="mt-3 pt-2.5 border-t border-[#e9ebed] dark:border-[#2a3848] flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      notify({
                        type: "info",
                        title: "Domain transfer",
                        message:
                          "Domain registration & transfer are mocked in this Route 53 sandbox. Use Hosted zones to manage DNS records.",
                      })
                    }
                    className="text-[#0972d3] hover:text-[#033160] dark:text-[#539fe5] hover:underline font-semibold cursor-pointer"
                  >
                    Transfer domain
                  </button>
                  <Link
                    href="/route53/hosted-zones"
                    className="text-[#0972d3] hover:text-[#033160] dark:text-[#539fe5] hover:underline"
                  >
                    Manage DNS zones →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Main Workspace Body */}
        <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-5 space-y-5">
          {/* Info Alert Banner (flex items-start gap-2 + mt-[2px] shrink-0 on w-4 h-4 icon) */}
          <div className="flex items-start gap-2 px-4 py-3 rounded-lg border border-[#0972d3] bg-[#f2f8fd] dark:bg-[#152433] text-[14px] leading-[20px] text-[#000716] dark:text-[#eaeded]">
            <Info className="w-4 h-4 mt-[2px] shrink-0 text-[#0972d3] dark:text-[#539fe5]" />
            <span>
              <strong>Route 53 Sandbox:</strong> Hosted Zones and DNS Records are backed by persistent FastAPI + SQLite storage. Visit{" "}
              <Link
                href="/route53/hosted-zones"
                className="text-[#0972d3] hover:text-[#033160] dark:text-[#539fe5] hover:underline font-semibold"
              >
                Hosted zones
              </Link>{" "}
              to create zones and manage DNS records.
            </span>
          </div>

          {/* Two-Column Body (~68% left / ~32% right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left ~68% (8 of 12 cols) */}
            <div className="lg:col-span-8 space-y-4">
              {/* DNS Management Card */}
              <div className="bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] rounded-lg shadow-none overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#e9ebed] dark:border-[#2a3848] flex items-center justify-between">
                  <div className="inline-flex items-center gap-2">
                    <Globe className="w-4 h-4 text-[#0972d3] dark:text-[#539fe5] shrink-0" />
                    <h2 className="text-base font-bold">DNS management</h2>
                  </div>
                  <Link
                    href="/route53/hosted-zones"
                    className="px-4 py-1.5 rounded-full text-xs font-bold bg-[#ec7211] hover:bg-[#eb5f07] text-white transition-colors"
                  >
                    Create hosted zone
                  </Link>
                </div>
                <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <div className="text-[#5f6b7a] dark:text-[#9ba7b6] mb-1">
                      Hosted zones
                    </div>
                    <Link
                      href="/route53/hosted-zones"
                      className="text-2xl font-bold text-[#0972d3] hover:text-[#033160] dark:text-[#539fe5] hover:underline font-mono"
                    >
                      {zonesUsed}
                    </Link>
                    <p className="text-[#5f6b7a] dark:text-[#9ba7b6] mt-1">
                      Public and private authoritative DNS containers with full record CRUD, BIND import/export, and bulk actions.
                    </p>
                  </div>
                  <div className="space-y-2 border-t sm:border-t-0 sm:border-l border-[#e9ebed] dark:border-[#2a3848] pt-3 sm:pt-0 sm:pl-4">
                    <div className="font-bold">Supported DNS record types</div>
                    <p className="text-[#5f6b7a] dark:text-[#9ba7b6] font-mono">
                      A, AAAA, CNAME, TXT, MX, NS, PTR, SRV, CAA, SOA
                    </p>
                    <Link
                      href="/route53/hosted-zones"
                      className="inline-block text-[#0972d3] hover:text-[#033160] dark:text-[#539fe5] hover:underline font-semibold"
                    >
                      Manage hosted zones →
                    </Link>
                  </div>
                </div>
              </div>

              {/* Traffic Management + Availability Monitoring + Resolver Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] rounded-lg p-4 shadow-none flex flex-col justify-between">
                  <div>
                    <div className="inline-flex items-center gap-2 font-bold text-sm mb-1.5">
                      <Route className="w-4 h-4 text-[#0972d3] dark:text-[#539fe5] shrink-0" />
                      <span>Traffic management</span>
                    </div>
                    <p className="text-xs text-[#5f6b7a] dark:text-[#9ba7b6] leading-relaxed">
                      Design weighted, latency-based, and geolocation routing policies with Traffic Flow.
                    </p>
                  </div>
                  <Link
                    href="/route53/traffic-policies"
                    className="mt-3 text-xs font-semibold text-[#0972d3] hover:text-[#033160] dark:text-[#539fe5] hover:underline inline-block"
                  >
                    Traffic policies →
                  </Link>
                </div>

                <div className="bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] rounded-lg p-4 shadow-none flex flex-col justify-between">
                  <div>
                    <div className="inline-flex items-center gap-2 font-bold text-sm mb-1.5">
                      <Activity className="w-4 h-4 text-[#0972d3] dark:text-[#539fe5] shrink-0" />
                      <span>Availability monitoring</span>
                    </div>
                    <p className="text-xs text-[#5f6b7a] dark:text-[#9ba7b6] leading-relaxed">
                      Configure HTTP/HTTPS/TCP health checks to monitor endpoint health and trigger failover.
                    </p>
                  </div>
                  <Link
                    href="/route53/health-checks"
                    className="mt-3 text-xs font-semibold text-[#0972d3] hover:text-[#033160] dark:text-[#539fe5] hover:underline inline-block"
                  >
                    Health checks →
                  </Link>
                </div>

                <div className="bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] rounded-lg p-4 shadow-none flex flex-col justify-between">
                  <div>
                    <div className="inline-flex items-center gap-2 font-bold text-sm mb-1.5">
                      <Server className="w-4 h-4 text-[#0972d3] dark:text-[#539fe5] shrink-0" />
                      <span>Resolver</span>
                    </div>
                    <p className="text-xs text-[#5f6b7a] dark:text-[#9ba7b6] leading-relaxed">
                      Forward hybrid DNS queries between Amazon VPCs and on-premises networks.
                    </p>
                  </div>
                  <Link
                    href="/route53/resolver"
                    className="mt-3 text-xs font-semibold text-[#0972d3] hover:text-[#033160] dark:text-[#539fe5] hover:underline inline-block"
                  >
                    Configure Resolver →
                  </Link>
                </div>
              </div>
            </div>

            {/* Right ~32% (4 of 12 cols) */}
            <div className="lg:col-span-4 space-y-4">
              {/* Service Quotas with Thin Cloudscape Progress Bars */}
              <div className="bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] rounded-lg shadow-none overflow-hidden">
                <div className="px-4 py-3 border-b border-[#e9ebed] dark:border-[#2a3848]">
                  <h2 className="text-sm font-bold">Service quotas</h2>
                </div>
                <div className="p-4 space-y-4 text-xs">
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="font-medium">Hosted zones</span>
                      <span className="font-mono font-semibold">
                        {zonesUsed} / {zonesLimit}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#e9ebed] dark:bg-[#232f3e] overflow-hidden">
                      <div
                        className="h-full bg-[#0972d3] dark:bg-[#539fe5] rounded-full"
                        style={{ width: `${zonesPct}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="font-medium">Health checks</span>
                      <span className="font-mono font-semibold">
                        {healthUsed} / {healthLimit}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#e9ebed] dark:bg-[#232f3e] overflow-hidden">
                      <div
                        className="h-full bg-[#0972d3] dark:bg-[#539fe5] rounded-full"
                        style={{ width: "0%" }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="font-medium">Records per hosted zone</span>
                      <span className="font-mono font-semibold">10,000</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#e9ebed] dark:bg-[#232f3e] overflow-hidden">
                      <div
                        className="h-full bg-[#0972d3] dark:bg-[#539fe5] rounded-full"
                        style={{ width: "4%" }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Getting Started / Documentation Card */}
              <div className="bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] rounded-lg shadow-none overflow-hidden">
                <div className="px-4 py-3 border-b border-[#e9ebed] dark:border-[#2a3848]">
                  <h2 className="text-sm font-bold">Getting started &amp; resources</h2>
                </div>
                <ul className="p-4 space-y-2.5 text-xs">
                  <li>
                    <Link
                      href="/route53/hosted-zones"
                      className="inline-flex items-center gap-1.5 text-[#0972d3] hover:text-[#033160] dark:text-[#539fe5] hover:underline"
                    >
                      <span>Create a public hosted zone and NS delegation</span>
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/route53/hosted-zones"
                      className="inline-flex items-center gap-1.5 text-[#0972d3] hover:text-[#033160] dark:text-[#539fe5] hover:underline"
                    >
                      <span>Import records from a standard BIND zone file</span>
                    </Link>
                  </li>
                  <li>
                    <a
                      href="https://docs.aws.amazon.com/route53/"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-[#0972d3] hover:text-[#033160] dark:text-[#539fe5] hover:underline"
                    >
                      <span>Amazon Route 53 Developer Guide</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </ConsoleShell>
  );
}
