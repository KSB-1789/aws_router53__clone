"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  CreditCard,
  Globe,
  HelpCircle,
  Info,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Network,
  Route,
  Search,
  Server,
  Shield,
  Sun,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { useConsole } from "@/context/ConsoleContext";
import { AwsCubeLogo, Route53BadgeIcon } from "@/components/AwsIcons";
import { SignInView } from "@/components/SignInView";
import type { HostedZone } from "@/types/route53";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

const NAV_SECTIONS: { title?: string; items: NavItem[] }[] = [
  {
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    ],
  },
  {
    title: "DNS management",
    items: [
      { label: "Hosted zones", href: "/hosted-zones", icon: Globe },
      { label: "Traffic policies", href: "/traffic-policies", icon: Route, badge: "Soon" },
      { label: "Health checks", href: "/health-checks", icon: Activity, badge: "Soon" },
    ],
  },
  {
    title: "Resolver",
    items: [
      { label: "Resolver", href: "/resolver", icon: Server, badge: "Soon" },
      { label: "Profiles", href: "/profiles", icon: Layers, badge: "Soon" },
    ],
  },
];

const GLOBAL_NAV_TARGETS = [
  { label: "Hosted zones", sub: "DNS management", href: "/hosted-zones" },
  { label: "Dashboard", sub: "Route 53 overview", href: "/dashboard" },
  { label: "Traffic policies", sub: "DNS management (Coming Soon)", href: "/traffic-policies" },
  { label: "Health checks", sub: "DNS management (Coming Soon)", href: "/health-checks" },
  { label: "Resolver", sub: "Route 53 Resolver (Coming Soon)", href: "/resolver" },
  { label: "Profiles", sub: "Route 53 Profiles (Coming Soon)", href: "/profiles" },
];

export function ConsoleShell({
  breadcrumbs,
  children,
}: {
  breadcrumbs: BreadcrumbItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    session,
    authReady,
    awsContext,
    darkMode,
    sidebarOpen,
    notifications,
    signOut,
    toggleDarkMode,
    toggleSidebar,
    dismissNotification,
    notify,
  } = useConsole();

  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [globalInfoOpen, setGlobalInfoOpen] = useState(false);
  const [servicesMenuOpen, setServicesMenuOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState("");
  const [globalDropdownOpen, setGlobalDropdownOpen] = useState(false);
  const [quickZones, setQuickZones] = useState<HostedZone[]>([]);

  const accountRef = useRef<HTMLDivElement>(null);
  const globalRef = useRef<HTMLDivElement>(null);
  const servicesRef = useRef<HTMLDivElement>(null);
  const searchDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
      if (globalRef.current && !globalRef.current.contains(e.target as Node)) {
        setGlobalInfoOpen(false);
      }
      if (servicesRef.current && !servicesRef.current.contains(e.target as Node)) {
        setServicesMenuOpen(false);
      }
      if (searchDropdownRef.current && !searchDropdownRef.current.contains(e.target as Node)) {
        setGlobalDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    if (!session || !globalDropdownOpen) return;
    let active = true;
    api
      .listHostedZones({ search: globalQuery, page: 1, page_size: 5 })
      .then((res) => {
        if (active) setQuickZones(res.items);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [session, globalQuery, globalDropdownOpen]);

  const filteredSections = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return GLOBAL_NAV_TARGETS;
    return GLOBAL_NAV_TARGETS.filter(
      (t) =>
        t.label.toLowerCase().includes(q) || t.sub.toLowerCase().includes(q)
    );
  }, [globalQuery]);

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f2f3f3] dark:bg-[#0f141a] text-sm text-[#5f6b7a] dark:text-[#9ba7b6]">
        Loading AWS Management Console...
      </div>
    );
  }

  if (!session) {
    return <SignInView />;
  }

  const copyAccountId = () => {
    navigator.clipboard?.writeText(session.account_id);
    notify({
      type: "info",
      title: "Account ID copied",
      message: `${session.account_id} copied to clipboard.`,
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f2f3f3] dark:bg-[#0f141a] text-[#16191f] dark:text-[#eaeded]">
      {/* Top AWS Console Header */}
      <header className="h-11 bg-[#0f141a] text-white border-b border-[#232f3e] px-3 flex items-center justify-between gap-3 sticky top-0 z-40">
        {/* Left: Cube + Services + Route 53 + Global Search */}
        <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
          <Link
            href="/hosted-zones"
            className="flex items-center gap-2 px-1.5 py-1 rounded hover:bg-[#1f2937] transition-colors shrink-0"
            title="AWS Route 53 Home"
          >
            <AwsCubeLogo className="w-7 h-5" />
          </Link>

          {/* Services Dropdown */}
          <div className="relative shrink-0" ref={servicesRef}>
            <button
              type="button"
              onClick={() => setServicesMenuOpen((v) => !v)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium hover:bg-[#1f2937] transition-colors cursor-pointer"
            >
              <Menu className="w-3.5 h-3.5 text-[#9ba7b6]" />
              <span className="hidden sm:inline">Services</span>
              <ChevronDown className="w-3 h-3 text-[#9ba7b6]" />
            </button>
            {servicesMenuOpen && (
              <div className="absolute left-0 mt-1.5 w-72 rounded-md bg-[#161e2d] border border-[#2a3848] shadow-xl p-2 z-50 text-xs">
                <div className="px-2 py-1 text-[11px] uppercase tracking-wider text-[#9ba7b6] font-semibold">
                  Networking &amp; Content Delivery
                </div>
                <Link
                  href="/hosted-zones"
                  onClick={() => setServicesMenuOpen(false)}
                  className="flex items-center gap-2.5 px-2 py-2 rounded hover:bg-[#232f3e] text-white"
                >
                  <Route53BadgeIcon className="w-5 h-5" />
                  <div>
                    <div className="font-semibold">Route 53</div>
                    <div className="text-[11px] text-[#9ba7b6]">
                      Scalable DNS &amp; Domain Management
                    </div>
                  </div>
                </Link>
                <div className="mt-1 pt-1 border-t border-[#2a3848] px-2 py-1 text-[11px] text-[#9ba7b6]">
                  Mocked AWS Dependencies: IAM, Organizations, Billing, VPC Resolver
                </div>
              </div>
            )}
          </div>

          <Link
            href="/hosted-zones"
            className="hidden md:flex items-center gap-1.5 text-xs font-semibold text-white hover:text-[#ff9900] transition-colors shrink-0"
          >
            <span>Route 53</span>
          </Link>

          {/* Global Search Bar */}
          <div className="relative flex-1 max-w-md ml-1" ref={searchDropdownRef}>
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-[#9ba7b6] absolute left-2.5 pointer-events-none" />
              <input
                type="text"
                value={globalQuery}
                onFocus={() => setGlobalDropdownOpen(true)}
                onChange={(e) => {
                  setGlobalQuery(e.target.value);
                  setGlobalDropdownOpen(true);
                }}
                placeholder="Search hosted zones, services, or Route 53 views..."
                className="w-full h-7 pl-8 pr-8 rounded bg-[#1f2937] border border-[#3d4d5e] text-xs text-white placeholder-[#9ba7b6] focus:outline-none focus:border-[#539fe5] focus:bg-[#0f141a]"
              />
              {globalQuery && (
                <button
                  type="button"
                  onClick={() => setGlobalQuery("")}
                  className="absolute right-2 text-[#9ba7b6] hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {globalDropdownOpen && (
              <div className="absolute left-0 right-0 mt-1 rounded-md bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] shadow-xl z-50 text-xs overflow-hidden text-[#16191f] dark:text-[#eaeded]">
                {quickZones.length > 0 && (
                  <div className="p-1.5 border-b border-[#eaeded] dark:border-[#2a3848]">
                    <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#5f6b7a] dark:text-[#9ba7b6]">
                      Hosted zones
                    </div>
                    {quickZones.map((hz) => (
                      <button
                        key={hz.id}
                        type="button"
                        onClick={() => {
                          setGlobalDropdownOpen(false);
                          router.push(`/hosted-zones/${hz.id}`);
                        }}
                        className="w-full flex items-center justify-between px-2 py-1.5 rounded hover:bg-[#f2f8fd] dark:hover:bg-[#1f2d3d] text-left cursor-pointer"
                      >
                        <span className="font-medium text-[#0972d3] dark:text-[#539fe5]">
                          {hz.domain_name}
                        </span>
                        <span className="font-mono text-[11px] text-[#5f6b7a] dark:text-[#9ba7b6]">
                          {hz.id}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                <div className="p-1.5">
                  <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#5f6b7a] dark:text-[#9ba7b6]">
                    Route 53 Console Sections
                  </div>
                  {filteredSections.map((sec) => (
                    <button
                      key={sec.href}
                      type="button"
                      onClick={() => {
                        setGlobalDropdownOpen(false);
                        router.push(sec.href);
                      }}
                      className="w-full flex items-center justify-between px-2 py-1.5 rounded hover:bg-[#f2f8fd] dark:hover:bg-[#1f2d3d] text-left cursor-pointer"
                    >
                      <span className="font-medium">{sec.label}</span>
                      <span className="text-[11px] text-[#5f6b7a] dark:text-[#9ba7b6]">
                        {sec.sub}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Global scope, Help/Bell, Dark Mode, Account Menu */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Global Scope Indicator */}
          <div className="relative" ref={globalRef}>
            <button
              type="button"
              onClick={() => setGlobalInfoOpen((v) => !v)}
              className="flex items-center gap-1 px-2 py-1 rounded text-xs hover:bg-[#1f2937] text-[#eaeded] cursor-pointer"
              title="Route 53 is a global service"
            >
              <Globe className="w-3.5 h-3.5 text-[#ff9900]" />
              <span className="font-medium">Global</span>
              <ChevronDown className="w-3 h-3 text-[#9ba7b6] hidden sm:inline" />
            </button>
            {globalInfoOpen && (
              <div className="absolute right-0 mt-1.5 w-72 rounded-md bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] shadow-xl p-3 text-xs text-[#16191f] dark:text-[#eaeded] z-50">
                <div className="font-semibold mb-1">Route 53 does not require region selection</div>
                <p className="text-[#5f6b7a] dark:text-[#9ba7b6] leading-relaxed">
                  Amazon Route 53 is a global authoritative DNS service. Hosted zones and records apply globally across AWS edge locations.
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() =>
              notify({
                type: "info",
                title: "Keyboard shortcuts",
                message:
                  "Press '/' to focus search, 'n' to create a zone/record, and 'Esc' to close modals.",
              })
            }
            className="hidden sm:flex p-1.5 rounded hover:bg-[#1f2937] text-[#d1d5db] hover:text-white cursor-pointer"
            title="Keyboard shortcuts & help"
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={toggleDarkMode}
            className="p-1.5 rounded hover:bg-[#1f2937] text-[#d1d5db] hover:text-[#ff9900] transition-colors cursor-pointer"
            title={darkMode ? "Switch to Cloudscape Light Mode" : "Switch to Dark Mode"}
            aria-label="Toggle Dark Mode"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Mocked Account / IAM Menu */}
          <div className="relative" ref={accountRef}>
            <button
              type="button"
              onClick={() => setAccountMenuOpen((v) => !v)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs hover:bg-[#1f2937] border border-transparent hover:border-[#3d4d5e] transition-colors cursor-pointer"
            >
              <span className="w-2 h-2 rounded-full bg-[#1d8102] inline-block" />
              <span className="font-medium max-w-[140px] truncate hidden sm:inline">
                {session.user_name}
              </span>
              <span className="text-[#9ba7b6] font-mono hidden lg:inline">
                | {session.account_id}
              </span>
              <ChevronDown className="w-3 h-3 text-[#9ba7b6]" />
            </button>

            {accountMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-80 rounded-md bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] shadow-xl z-50 text-xs text-[#16191f] dark:text-[#eaeded] overflow-hidden">
                <div className="p-3.5 bg-[#f8f9fa] dark:bg-[#121a24] border-b border-[#eaeded] dark:border-[#2a3848]">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm">{session.user_name}</span>
                    <span className="px-1.5 py-0.5 rounded bg-[#e7f3ff] dark:bg-[#1b2b3b] text-[#0972d3] dark:text-[#539fe5] font-semibold uppercase text-[10px]">
                      {session.auth_mode}
                    </span>
                  </div>
                  <div className="text-[#5f6b7a] dark:text-[#9ba7b6] mt-0.5 font-mono text-[11px] truncate">
                    {session.arn}
                  </div>
                </div>

                <div className="p-3 space-y-2.5 border-b border-[#eaeded] dark:border-[#2a3848]">
                  <div className="flex items-center justify-between">
                    <span className="text-[#5f6b7a] dark:text-[#9ba7b6]">Account ID</span>
                    <button
                      type="button"
                      onClick={copyAccountId}
                      className="flex items-center gap-1 font-mono font-medium text-[#0972d3] dark:text-[#539fe5] hover:underline cursor-pointer"
                    >
                      {session.account_id}
                      <Copy className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#5f6b7a] dark:text-[#9ba7b6] flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5" /> Organization
                    </span>
                    <span className="font-mono">
                      {awsContext?.organization_id || "o-8f3k92x1m0"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#5f6b7a] dark:text-[#9ba7b6] flex items-center gap-1">
                      <Shield className="w-3.5 h-3.5" /> IAM Policy
                    </span>
                    <span className="font-medium">
                      {awsContext?.iam_policy || "AmazonRoute53FullAccess"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#5f6b7a] dark:text-[#9ba7b6] flex items-center gap-1">
                      <CreditCard className="w-3.5 h-3.5" /> Est. Monthly Bill
                    </span>
                    <span className="font-semibold">
                      ${(awsContext?.estimated_monthly_route53_usd ?? 2.25).toFixed(2)} USD
                    </span>
                  </div>
                </div>

                <div className="p-2 flex items-center justify-between bg-[#fafafa] dark:bg-[#121a24]">
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      toggleDarkMode();
                    }}
                    className="px-2.5 py-1.5 rounded hover:bg-[#eaeded] dark:hover:bg-[#1f2d3d] flex items-center gap-1.5 cursor-pointer"
                  >
                    {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                    {darkMode ? "Light mode" : "Dark mode"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      signOut();
                    }}
                    className="px-3 py-1.5 rounded bg-[#d91515]/10 text-[#d91515] dark:text-[#ff8a8a] hover:bg-[#d91515]/20 font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Body: Left Rail + Main Workspace */}
      <div className="flex-1 flex min-h-0">
        {/* Left Navigation Rail */}
        <aside
          className={`${
            sidebarOpen ? "w-60" : "w-12"
          } shrink-0 bg-white dark:bg-[#16202c] border-r border-[#d5dbdb] dark:border-[#2a3848] transition-all duration-200 flex flex-col justify-between select-none`}
        >
          <div>
            {/* Rail Header */}
            <div className="h-11 px-3 border-b border-[#eaeded] dark:border-[#2a3848] flex items-center justify-between">
              {sidebarOpen && (
                <div className="flex items-center gap-2 min-w-0">
                  <Route53BadgeIcon className="w-5 h-5 shrink-0" />
                  <span className="font-bold text-sm truncate">Route 53</span>
                </div>
              )}
              <button
                type="button"
                onClick={toggleSidebar}
                className="p-1 rounded hover:bg-[#f2f3f3] dark:hover:bg-[#1f2d3d] text-[#5f6b7a] dark:text-[#9ba7b6] cursor-pointer"
                title={sidebarOpen ? "Collapse navigation" : "Expand navigation"}
                aria-label="Toggle sidebar"
              >
                {sidebarOpen ? (
                  <ChevronLeft className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
              </button>
            </div>

            {/* Rail Links */}
            <nav className="py-3 space-y-4">
              {NAV_SECTIONS.map((section, idx) => (
                <div key={idx} className="px-2">
                  {sidebarOpen && section.title && (
                    <div className="px-2.5 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#5f6b7a] dark:text-[#9ba7b6]">
                      {section.title}
                    </div>
                  )}
                  <ul className="space-y-0.5">
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      const isActive =
                        item.href === "/hosted-zones"
                          ? pathname === "/" || pathname.startsWith("/hosted-zones")
                          : pathname === item.href;

                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            title={item.label}
                            className={`flex items-center justify-between px-2.5 py-1.5 rounded text-xs transition-colors ${
                              isActive
                                ? "bg-[#f2f8fd] dark:bg-[#1b2b3b] text-[#0972d3] dark:text-[#539fe5] font-semibold border-l-2 border-[#0972d3] dark:border-[#539fe5]"
                                : "text-[#16191f] dark:text-[#d5dbdb] hover:bg-[#f2f3f3] dark:hover:bg-[#1f2d3d]"
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <Icon className="w-4 h-4 shrink-0" />
                              {sidebarOpen && <span className="truncate">{item.label}</span>}
                            </span>
                            {sidebarOpen && item.badge && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#eaeded] dark:bg-[#232f3e] text-[#5f6b7a] dark:text-[#9ba7b6] font-medium">
                                {item.badge}
                              </span>
                            )}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </nav>
          </div>

          {/* Bottom Mocked Quotas Card */}
          {sidebarOpen && (
            <div className="m-2.5 p-3 rounded border border-[#eaeded] dark:border-[#2a3848] bg-[#f8f9fa] dark:bg-[#121a24] text-[11px]">
              <div className="flex items-center gap-1.5 font-semibold mb-1.5 text-[#16191f] dark:text-[#eaeded]">
                <Network className="w-3.5 h-3.5 text-[#ec7211] dark:text-[#ff9900]" />
                Service Quotas
              </div>
              <div className="flex justify-between text-[#5f6b7a] dark:text-[#9ba7b6]">
                <span>Hosted zones</span>
                <span className="font-mono text-[#16191f] dark:text-[#eaeded]">
                  {awsContext?.service_quotas.hosted_zones_used ?? "–"} /{" "}
                  {awsContext?.service_quotas.hosted_zones_limit ?? 500}
                </span>
              </div>
              <div className="flex justify-between text-[#5f6b7a] dark:text-[#9ba7b6] mt-1">
                <span>Records / zone</span>
                <span className="font-mono text-[#16191f] dark:text-[#eaeded]">
                  10,000
                </span>
              </div>
            </div>
          )}
        </aside>

        {/* Main Content Area */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Breadcrumb Bar */}
          <div className="h-10 bg-white dark:bg-[#16202c] border-b border-[#d5dbdb] dark:border-[#2a3848] px-4 sm:px-6 flex items-center justify-between text-xs">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 min-w-0 overflow-x-auto">
              <Link
                href="/hosted-zones"
                className="text-[#0972d3] dark:text-[#539fe5] hover:underline shrink-0"
              >
                Route 53
              </Link>
              {breadcrumbs.map((bc, idx) => (
                <React.Fragment key={idx}>
                  <ChevronRight className="w-3.5 h-3.5 text-[#879596] shrink-0" />
                  {bc.href ? (
                    <Link
                      href={bc.href}
                      className="text-[#0972d3] dark:text-[#539fe5] hover:underline truncate"
                    >
                      {bc.label}
                    </Link>
                  ) : (
                    <span className="text-[#5f6b7a] dark:text-[#9ba7b6] font-medium truncate">
                      {bc.label}
                    </span>
                  )}
                </React.Fragment>
              ))}
            </nav>

            <div className="hidden md:flex items-center gap-3 text-[11px] text-[#5f6b7a] dark:text-[#9ba7b6] shrink-0">
              <span>
                Shortcuts: <kbd className="px-1 py-0.5 rounded border border-[#d5dbdb] dark:border-[#3d4d5e] font-mono">/</kbd> search
              </span>
              <span>
                <kbd className="px-1 py-0.5 rounded border border-[#d5dbdb] dark:border-[#3d4d5e] font-mono">n</kbd> new
              </span>
              <span>
                <kbd className="px-1 py-0.5 rounded border border-[#d5dbdb] dark:border-[#3d4d5e] font-mono">Esc</kbd> close
              </span>
            </div>
          </div>

          {/* Flash Notifications Stack */}
          {notifications.length > 0 && (
            <div className="px-4 sm:px-6 pt-3 space-y-2">
              {notifications.map((n) => {
                const styles =
                  n.type === "success"
                    ? "bg-[#f2f8f0] dark:bg-[#122618] border-[#1d8102] text-[#145d01] dark:text-[#7ce366]"
                    : n.type === "error"
                    ? "bg-[#fdf3f3] dark:bg-[#2c1518] border-[#d91515] text-[#a31010] dark:text-[#ff8a8a]"
                    : "bg-[#f2f8fd] dark:bg-[#152433] border-[#0972d3] text-[#0972d3] dark:text-[#7bbef9]";
                const Icon =
                  n.type === "success"
                    ? CheckCircle2
                    : n.type === "error"
                    ? AlertCircle
                    : Info;
                return (
                  <div
                    key={n.id}
                    role="status"
                    className={`flex items-start justify-between gap-3 px-4 py-2.5 rounded border text-xs shadow-xs ${styles}`}
                  >
                    <div className="flex items-start gap-2.5">
                      <Icon className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold">{n.title}</span>
                        {n.message && <span className="ml-1.5 opacity-90">{n.message}</span>}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => dismissNotification(n.id)}
                      className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                      aria-label="Dismiss notification"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Page Content */}
          <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
