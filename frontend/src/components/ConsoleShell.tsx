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
  ExternalLink,
  Globe,
  HelpCircle,
  Info,
  Layers,
  LayoutDashboard,
  LogOut,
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
import {
  AwsTopBarLogo,
  Route53BadgeIcon,
  WaffleIcon,
} from "@/components/AwsIcons";
import { SignInView } from "@/components/SignInView";
import type { HostedZone } from "@/types/route53";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface NavItem {
  label: string;
  href: string;
  matchPrefixes: string[];
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_SECTIONS: { title?: string; items: NavItem[] }[] = [
  {
    items: [
      {
        label: "Dashboard",
        href: "/route53/dashboard",
        matchPrefixes: ["/route53/dashboard", "/dashboard"],
        icon: LayoutDashboard,
      },
    ],
  },
  {
    title: "DNS management",
    items: [
      {
        label: "Hosted zones",
        href: "/route53/hosted-zones",
        matchPrefixes: ["/", "/route53/hosted-zones", "/hosted-zones"],
        icon: Globe,
      },
      {
        label: "Traffic policies",
        href: "/route53/traffic-policies",
        matchPrefixes: ["/route53/traffic-policies", "/traffic-policies"],
        icon: Route,
      },
      {
        label: "Health checks",
        href: "/route53/health-checks",
        matchPrefixes: ["/route53/health-checks", "/health-checks"],
        icon: Activity,
      },
    ],
  },
  {
    title: "Resolver",
    items: [
      {
        label: "Resolver",
        href: "/route53/resolver",
        matchPrefixes: ["/route53/resolver", "/resolver"],
        icon: Server,
      },
      {
        label: "Profiles",
        href: "/route53/profiles",
        matchPrefixes: ["/route53/profiles", "/profiles"],
        icon: Layers,
      },
    ],
  },
];

const GLOBAL_NAV_TARGETS = [
  { label: "Hosted zones", sub: "DNS management", href: "/route53/hosted-zones" },
  { label: "Dashboard", sub: "Route 53 overview", href: "/route53/dashboard" },
  { label: "Traffic policies", sub: "DNS management", href: "/route53/traffic-policies" },
  { label: "Health checks", sub: "DNS management", href: "/route53/health-checks" },
  { label: "Resolver", sub: "Route 53 Resolver", href: "/route53/resolver" },
  { label: "Profiles", sub: "Route 53 Profiles", href: "/route53/profiles" },
];

export function ConsoleShell({
  breadcrumbs,
  infoTitle = "Route 53 Console Help",
  infoDescription = "Amazon Route 53 is a highly available and scalable authoritative Domain Name System (DNS) web service.",
  fullBleed = false,
  children,
}: {
  breadcrumbs: BreadcrumbItem[];
  infoTitle?: string;
  infoDescription?: string;
  fullBleed?: boolean;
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
  const [helpMenuOpen, setHelpMenuOpen] = useState(false);
  const [infoDrawerOpen, setInfoDrawerOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState("");
  const [globalDropdownOpen, setGlobalDropdownOpen] = useState(false);
  const [quickZones, setQuickZones] = useState<HostedZone[]>([]);

  const accountRef = useRef<HTMLDivElement>(null);
  const globalRef = useRef<HTMLDivElement>(null);
  const servicesRef = useRef<HTMLDivElement>(null);
  const helpRef = useRef<HTMLDivElement>(null);
  const searchDropdownRef = useRef<HTMLDivElement>(null);
  const globalSearchInputRef = useRef<HTMLInputElement>(null);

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
      if (helpRef.current && !helpRef.current.contains(e.target as Node)) {
        setHelpMenuOpen(false);
      }
      if (
        searchDropdownRef.current &&
        !searchDropdownRef.current.contains(e.target as Node)
      ) {
        setGlobalDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  // Alt+S shortcut to focus global AWS search bar
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        globalSearchInputRef.current?.focus();
        setGlobalDropdownOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!session || !globalDropdownOpen) return;
    let active = true;
    const timer = setTimeout(() => {
      api
        .listHostedZones({ search: globalQuery, page: 1, page_size: 5 })
        .then((res) => {
          if (active) setQuickZones(res.items);
        })
        .catch(() => {});
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [session, globalQuery, globalDropdownOpen]);

  const filteredSections = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return GLOBAL_NAV_TARGETS;
    return GLOBAL_NAV_TARGETS.filter(
      (t) => t.label.toLowerCase().includes(q) || t.sub.toLowerCase().includes(q)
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

  const displayUsername = session.arn.includes(":user/")
    ? session.arn.split(":user/")[1]
    : session.user_name;

  return (
    <div className="min-h-screen flex flex-col bg-[#f2f3f3] dark:bg-[#0f141a] text-[#000716] dark:text-[#eaeded]">
      {/* Top AWS Global Console Header (exact h-10 #0f1b2a order & alignment) */}
      <header className="h-10 bg-[#0f1b2a] text-white border-b border-[#232f3e] px-4 flex items-center justify-between gap-4 sticky top-0 z-40">
        {/* Left: 1. AWS Logo | 2. Services | Divider | 3. Plain "Route 53" | Search */}
        <div className="flex items-center gap-4 h-full flex-1 min-w-0">
          {/* 1. AWS Logo */}
          <Link
            href="/route53/dashboard"
            className="inline-flex items-center h-8 px-1 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#539fe5] shrink-0"
            title="Amazon Route 53 Dashboard"
          >
            <AwsTopBarLogo />
          </Link>

          {/* 2. Services */}
          <div className="relative h-full shrink-0" ref={servicesRef}>
            <button
              type="button"
              onClick={() => setServicesMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 h-full text-[14px] font-semibold text-white hover:text-[#d1d5db] leading-none cursor-pointer"
            >
              <WaffleIcon className="w-4 h-4 shrink-0 block" />
              <span>Services</span>
            </button>
            {servicesMenuOpen && (
              <div className="absolute left-0 mt-1 w-72 rounded-lg bg-[#161e2d] border border-[#2a3848] shadow-xl p-2 z-50 text-xs">
                <div className="px-2 py-1 text-[11px] uppercase tracking-wider text-[#9ba7b6] font-semibold">
                  Networking &amp; Content Delivery
                </div>
                <Link
                  href="/route53/dashboard"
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

          <span className="h-4 w-[1px] bg-[#414d5c] shrink-0" />

          {/* 3. Plain "Route 53" – NO icon */}
          <Link
            href="/route53/hosted-zones"
            className="inline-flex items-center h-full text-[14px] font-bold text-white hover:text-[#d1d5db] leading-none shrink-0"
          >
            Route 53
          </Link>

          {/* Global Search Bar: Search + [Alt+S] */}
          <div className="relative flex-1 max-w-md ml-2" ref={searchDropdownRef}>
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-[#9ba7b6] absolute left-2.5 pointer-events-none" />
              <input
                ref={globalSearchInputRef}
                type="text"
                value={globalQuery}
                onFocus={() => setGlobalDropdownOpen(true)}
                onChange={(e) => {
                  setGlobalQuery(e.target.value);
                  setGlobalDropdownOpen(true);
                }}
                placeholder="Search"
                className="w-full h-7 pl-8 pr-14 rounded bg-[#1a2636] border border-[#3d4d5e] text-xs text-white placeholder-[#9ba7b6] focus:outline-none focus:border-[#539fe5] focus:bg-[#0f141a]"
              />
              {globalQuery ? (
                <button
                  type="button"
                  onClick={() => setGlobalQuery("")}
                  className="absolute right-2 text-[#9ba7b6] hover:text-white cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <span className="absolute right-2 px-1.5 py-0.5 rounded bg-[#232f3e] border border-[#3d4d5e] text-[10px] font-mono text-[#aab7b8] leading-none pointer-events-none">
                  Alt+S
                </span>
              )}
            </div>

            {globalDropdownOpen && (
              <div className="absolute left-0 right-0 mt-1 rounded-lg bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] shadow-lg z-50 text-xs overflow-hidden text-[#000716] dark:text-[#eaeded]">
                {quickZones.length > 0 && (
                  <div className="p-1.5 border-b border-[#e9ebed] dark:border-[#2a3848]">
                    <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#5f6b7a] dark:text-[#9ba7b6]">
                      Hosted zones
                    </div>
                    {quickZones.map((hz) => (
                      <button
                        key={hz.id}
                        type="button"
                        onClick={() => {
                          setGlobalDropdownOpen(false);
                          router.push(`/route53/hosted-zones/${hz.id}`);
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

        {/* Right: Global (muted gray, no caret), Help, Dark Mode, Account Menu */}
        <div className="flex items-center gap-3.5 h-full shrink-0">
          <div className="relative h-full" ref={globalRef}>
            <button
              type="button"
              onClick={() => setGlobalInfoOpen((v) => !v)}
              className="inline-flex items-center h-full text-xs text-[#879596] hover:text-[#d5dbdb] leading-none cursor-pointer"
              title="Route 53 does not require region selection"
            >
              Global
            </button>
            {globalInfoOpen && (
              <div className="absolute right-0 mt-1 w-72 rounded-lg bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] shadow-lg p-3 text-xs text-[#000716] dark:text-[#eaeded] z-50">
                <div className="font-semibold mb-1">
                  Route 53 does not require region selection
                </div>
                <p className="text-[#5f6b7a] dark:text-[#9ba7b6] leading-relaxed">
                  Amazon Route 53 is a global authoritative DNS service. Hosted zones and records apply globally across AWS edge locations.
                </p>
              </div>
            )}
          </div>

          <div className="relative flex items-center" ref={helpRef}>
            <button
              type="button"
              onClick={() => setHelpMenuOpen((v) => !v)}
              className="hidden sm:flex w-7 h-7 rounded-full items-center justify-center hover:bg-[#232f3e] text-[#d1d5db] hover:text-white transition-colors cursor-pointer"
              title="Help & documentation"
              aria-label="Help menu"
            >
              <HelpCircle className="w-4 h-4 shrink-0 block" />
            </button>
            {helpMenuOpen && (
              <div className="absolute right-0 top-9 w-64 rounded-lg bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] shadow-lg py-1.5 z-50 text-xs text-[#000716] dark:text-[#eaeded]">
                <a
                  href="https://docs.aws.amazon.com/route53/"
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setHelpMenuOpen(false)}
                  className="px-3.5 py-2 hover:bg-[#f2f8fd] dark:hover:bg-[#1f2d3d] flex items-center justify-between"
                >
                  <span>Route 53 Documentation</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#5f6b7a]" />
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setHelpMenuOpen(false);
                    setInfoDrawerOpen(true);
                  }}
                  className="w-full px-3.5 py-2 text-left hover:bg-[#f2f8fd] dark:hover:bg-[#1f2d3d] cursor-pointer"
                >
                  Keyboard Shortcuts &amp; Quotas
                </button>
                <div className="mt-1 pt-1.5 px-3.5 py-1.5 border-t border-[#e9ebed] dark:border-[#2a3848] text-[11px] text-[#5f6b7a] dark:text-[#9ba7b6]">
                  Sandbox: Next.js + FastAPI + SQLite
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={toggleDarkMode}
            className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-[#232f3e] text-[#d1d5db] hover:text-[#ff9900] transition-colors cursor-pointer"
            title={darkMode ? "Switch to Cloudscape Light Mode" : "Switch to Dark Mode"}
            aria-label="Toggle Dark Mode"
          >
            {darkMode ? (
              <Sun className="w-4 h-4 shrink-0 block" />
            ) : (
              <Moon className="w-4 h-4 shrink-0 block" />
            )}
          </button>

          <div className="relative h-full" ref={accountRef}>
            <button
              type="button"
              onClick={() => setAccountMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 h-full text-xs text-white hover:text-[#d1d5db] leading-none cursor-pointer"
            >
              <span className="font-medium max-w-[210px] truncate hidden sm:inline">
                {displayUsername} @ {session.account_id}
              </span>
              <span className="font-medium sm:hidden">{displayUsername}</span>
              <ChevronDown className="w-3.5 h-3.5 shrink-0 block text-white" />
            </button>

            {accountMenuOpen && (
              <div className="absolute right-0 mt-1 w-80 rounded-lg bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] shadow-lg z-50 text-xs text-[#000716] dark:text-[#eaeded] overflow-hidden">
                <div className="p-3.5 bg-[#f8f9fa] dark:bg-[#121a24] border-b border-[#e9ebed] dark:border-[#2a3848]">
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

                <div className="p-3 space-y-2.5 border-b border-[#e9ebed] dark:border-[#2a3848]">
                  <div className="flex items-center justify-between">
                    <span className="text-[#5f6b7a] dark:text-[#9ba7b6]">Account ID</span>
                    <button
                      type="button"
                      onClick={copyAccountId}
                      className="inline-flex items-center gap-1 font-mono font-medium text-[#0972d3] dark:text-[#539fe5] hover:underline cursor-pointer"
                    >
                      {session.account_id}
                      <Copy className="w-3 h-3 shrink-0" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#5f6b7a] dark:text-[#9ba7b6] inline-flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Organization</span>
                    </span>
                    <span className="font-mono">
                      {awsContext?.organization_id || "o-8f3k92x1m0"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#5f6b7a] dark:text-[#9ba7b6] inline-flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 shrink-0" />
                      <span>IAM Policy</span>
                    </span>
                    <span className="font-medium">
                      {awsContext?.iam_policy || "AmazonRoute53FullAccess"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#5f6b7a] dark:text-[#9ba7b6] inline-flex items-center gap-1.5">
                      <CreditCard className="w-3.5 h-3.5 shrink-0" />
                      <span>Est. Monthly Bill</span>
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
                    className="px-3 py-1.5 rounded-full hover:bg-[#eaeded] dark:hover:bg-[#1f2d3d] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {darkMode ? (
                      <Sun className="w-3.5 h-3.5" />
                    ) : (
                      <Moon className="w-3.5 h-3.5" />
                    )}
                    <span>{darkMode ? "Light mode" : "Dark mode"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      signOut();
                      router.push("/login");
                    }}
                    className="px-3 py-1.5 rounded-full bg-[#d91515]/10 text-[#d91515] dark:text-[#ff8a8a] hover:bg-[#d91515]/20 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Body: Left Rail + Main Workspace + Optional Right Info Drawer */}
      <div className="flex-1 flex min-h-0">
        {/* Left Navigation Drawer (240px width, plain 18px bold Route 53 header) */}
        <aside
          className={`${
            sidebarOpen ? "w-60" : "w-12"
          } shrink-0 bg-white dark:bg-[#0f1b2a] border-r border-[#d5dbdb] dark:border-[#414d5c] transition-all duration-200 flex flex-col select-none`}
        >
          <div className="h-12 px-4 bg-white dark:bg-[#0f1b2a] border-b border-[#e9ebed] dark:border-[#414d5c] flex items-center justify-between">
            {sidebarOpen && (
              <Link
                href="/route53/dashboard"
                className="text-[18px] font-bold text-[#000716] dark:text-white tracking-tight truncate"
              >
                Route 53
              </Link>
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

          <nav className="py-2">
            {NAV_SECTIONS.map((section, idx) => (
              <div
                key={idx}
                className={
                  idx > 0
                    ? "mt-2 pt-3 border-t border-[#e9ebed] dark:border-[#2a3848]"
                    : "pt-1"
                }
              >
                {sidebarOpen && section.title && (
                  <div className="px-4 pb-1.5 text-[12px] font-bold text-[#5f6b7a] dark:text-[#9ba7b6]">
                    {section.title}
                  </div>
                )}
                <ul className="space-y-0.5 px-2">
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = item.matchPrefixes.some((p) =>
                      p === "/" ? pathname === "/" : pathname.startsWith(p)
                    );

                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          title={item.label}
                          className={`flex items-center gap-2 px-2.5 py-1.5 rounded text-[13px] transition-colors ${
                            isActive
                              ? "text-[#0972d3] dark:text-[#539fe5] font-bold bg-[#f2f8fd] dark:bg-[#1b2b3b]"
                              : "text-[#000716] dark:text-[#d5dbdb] hover:bg-[#f2f3f3] dark:hover:bg-[#1f2d3d]"
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          {sidebarOpen && <span className="truncate">{item.label}</span>}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </aside>

        {/* Main Content Area */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Breadcrumb Bar */}
          <div className="h-10 bg-white dark:bg-[#16202c] border-b border-[#d5dbdb] dark:border-[#2a3848] px-4 sm:px-6 flex items-center justify-between text-xs">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 min-w-0 overflow-x-auto"
            >
              <Link
                href="/route53/dashboard"
                className="text-[#0972d3] hover:text-[#033160] dark:text-[#539fe5] hover:underline shrink-0"
              >
                Route 53
              </Link>
              {breadcrumbs.map((bc, idx) => (
                <React.Fragment key={idx}>
                  <ChevronRight className="w-3.5 h-3.5 text-[#879596] shrink-0" />
                  {bc.href ? (
                    <Link
                      href={bc.href}
                      className="text-[#0972d3] hover:text-[#033160] dark:text-[#539fe5] hover:underline truncate"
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

            <button
              type="button"
              onClick={() => setInfoDrawerOpen((v) => !v)}
              className="text-[#0972d3] hover:text-[#033160] dark:text-[#539fe5] hover:underline font-semibold shrink-0 cursor-pointer"
            >
              Info
            </button>
          </div>

          {/* Full-Width Cloudscape Flashbar Notifications right under breadcrumbs */}
          {notifications.length > 0 && (
            <div className="px-4 sm:px-6 pt-3 space-y-2">
              {notifications.map((n) => {
                const styles =
                  n.type === "success"
                    ? "bg-[#037f0c] text-white"
                    : n.type === "error"
                    ? "bg-[#d91515] text-white"
                    : "bg-[#0972d3] text-white";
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
                    className={`flex items-start justify-between gap-3 px-4 py-2.5 rounded-lg text-[13px] leading-[18px] ${styles}`}
                  >
                    <div className="flex items-start gap-2">
                      <Icon className="w-4 h-4 mt-[1px] shrink-0 text-white" />
                      <div>
                        <span className="font-bold">{n.title}</span>
                        {n.message && (
                          <span className="ml-1.5 opacity-95">{n.message}</span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => dismissNotification(n.id)}
                      className="p-0.5 rounded hover:bg-white/15 cursor-pointer shrink-0"
                      aria-label="Dismiss notification"
                    >
                      <X className="w-4 h-4 text-white" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Page Content */}
          <main
            className={
              fullBleed
                ? "flex-1 w-full"
                : "flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto"
            }
          >
            {children}
          </main>
        </div>

        {/* Collapsible Right-Hand Cloudscape Info & Service Quotas Drawer */}
        {infoDrawerOpen && (
          <aside className="w-72 shrink-0 bg-white dark:bg-[#16202c] border-l border-[#d5dbdb] dark:border-[#2a3848] flex flex-col">
            <div className="h-10 px-4 border-b border-[#e9ebed] dark:border-[#2a3848] flex items-center justify-between">
              <span className="text-sm font-bold">{infoTitle}</span>
              <button
                type="button"
                onClick={() => setInfoDrawerOpen(false)}
                className="p-1 rounded hover:bg-[#f2f3f3] dark:hover:bg-[#1f2d3d] cursor-pointer"
                aria-label="Close info drawer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-5 text-xs overflow-y-auto">
              <p className="text-[#5f6b7a] dark:text-[#9ba7b6] leading-relaxed">
                {infoDescription}
              </p>

              <div className="pt-3 border-t border-[#e9ebed] dark:border-[#2a3848] space-y-2">
                <div className="font-bold inline-flex items-center gap-1.5">
                  <Network className="w-3.5 h-3.5 text-[#ec7211] dark:text-[#ff9900] shrink-0" />
                  <span>Service Quotas (Mocked)</span>
                </div>
                <div className="flex justify-between text-[#5f6b7a] dark:text-[#9ba7b6]">
                  <span>Hosted zones</span>
                  <span className="font-mono text-[#000716] dark:text-[#eaeded]">
                    {awsContext?.service_quotas.hosted_zones_used ?? "–"} /{" "}
                    {awsContext?.service_quotas.hosted_zones_limit ?? 500}
                  </span>
                </div>
                <div className="flex justify-between text-[#5f6b7a] dark:text-[#9ba7b6]">
                  <span>Records / hosted zone</span>
                  <span className="font-mono text-[#000716] dark:text-[#eaeded]">
                    10,000
                  </span>
                </div>
                <div className="flex justify-between text-[#5f6b7a] dark:text-[#9ba7b6]">
                  <span>Health checks</span>
                  <span className="font-mono text-[#000716] dark:text-[#eaeded]">
                    0 / 200
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-[#e9ebed] dark:border-[#2a3848] space-y-1.5">
                <div className="font-bold">Keyboard Shortcuts</div>
                <div className="flex justify-between">
                  <span className="text-[#5f6b7a] dark:text-[#9ba7b6]">Global search</span>
                  <kbd className="px-1.5 py-0.5 rounded border border-[#d5dbdb] dark:border-[#3d4d5e] font-mono text-[10px]">
                    Alt+S
                  </kbd>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5f6b7a] dark:text-[#9ba7b6]">Table filter</span>
                  <kbd className="px-1.5 py-0.5 rounded border border-[#d5dbdb] dark:border-[#3d4d5e] font-mono text-[10px]">
                    /
                  </kbd>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5f6b7a] dark:text-[#9ba7b6]">Create zone / record</span>
                  <kbd className="px-1.5 py-0.5 rounded border border-[#d5dbdb] dark:border-[#3d4d5e] font-mono text-[10px]">
                    n
                  </kbd>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5f6b7a] dark:text-[#9ba7b6]">Close modal</span>
                  <kbd className="px-1.5 py-0.5 rounded border border-[#d5dbdb] dark:border-[#3d4d5e] font-mono text-[10px]">
                    Esc
                  </kbd>
                </div>
              </div>

              <div className="pt-3 border-t border-[#e9ebed] dark:border-[#2a3848] space-y-2">
                <div className="font-bold">Documentation</div>
                <a
                  href="https://docs.aws.amazon.com/route53/"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 text-[#0972d3] hover:text-[#033160] dark:text-[#539fe5] hover:underline"
                >
                  <span>Amazon Route 53 Developer Guide</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
                <a
                  href="https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/ResourceRecordTypes.html"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 text-[#0972d3] hover:text-[#033160] dark:text-[#539fe5] hover:underline"
                >
                  <span>DNS Record Types Reference</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
