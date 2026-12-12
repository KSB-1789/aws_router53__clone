"use client";

import React, { useState } from "react";
import { ShieldCheck, Sparkles, Lock, User, KeyRound, Globe } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useConsole } from "@/context/ConsoleContext";
import { AwsCubeLogo, Route53BadgeIcon } from "@/components/AwsIcons";

export function SignInView() {
  const { signIn, darkMode, toggleDarkMode } = useConsole();
  const [mode, setMode] = useState<"iam" | "root">("iam");
  const [accountId, setAccountId] = useState("4829-1039-5821");
  const [identity, setIdentity] = useState("karanveer-admin");
  const [password, setPassword] = useState("••••••••••••");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const session = await api.login({
        mode,
        account_id: accountId,
        email_or_username: identity,
        password,
      });
      signIn(session);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to connect to Route 53 backend API. Verify the FastAPI server is running."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDemoSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      const session = await api.login({ mode: "demo" });
      signIn(session);
    } catch {
      // Fallback local demo session if backend is unreachable temporarily
      signIn({
        token: "aws-r53-demo-offline-fallback",
        user_name: "Karanveer Singh Bhangal",
        user_email: "karanveer@acme-cloud.io",
        auth_mode: "demo",
        account_id: "4829-1039-5821",
        account_name: "acme-prod-dns",
        arn: "arn:aws:iam::482910395821:user/karanveer-admin",
        region_scope: "Global",
        permissions: ["route53:*"],
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f2f3f3] dark:bg-[#0f141a] text-[#16191f] dark:text-[#eaeded]">
      {/* Minimal AWS Sign-in top bar */}
      <header className="h-12 bg-[#0f141a] border-b border-[#2a3848] px-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <AwsCubeLogo className="w-7 h-5" />
          <span className="text-sm font-semibold text-white tracking-tight">
            AWS Management Console
          </span>
          <span className="text-xs text-[#9ba7b6] hidden sm:inline">
            · Amazon Route 53 Clone
          </span>
        </div>
        <button
          type="button"
          onClick={toggleDarkMode}
          className="text-xs px-2.5 py-1 rounded border border-[#3d4d5e] text-[#d1d5db] hover:text-white hover:border-[#687078] transition-colors"
        >
          {darkMode ? "Light theme" : "Dark theme"}
        </button>
      </header>

      {/* Main Sign-in Grid */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-5 gap-6 items-stretch">
          {/* Left Sign-in Card */}
          <div className="lg:col-span-3 bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] rounded-md shadow-sm p-6 sm:p-8">
            <div className="flex items-center gap-3 mb-5">
              <Route53BadgeIcon className="w-8 h-8" />
              <div>
                <h1 className="text-xl font-bold tracking-tight">Sign in</h1>
                <p className="text-xs text-[#5f6b7a] dark:text-[#9ba7b6]">
                  Amazon Route 53 DNS Management Console (Mocked AWS IAM)
                </p>
              </div>
            </div>

            {/* Mode Toggle */}
            <div className="grid grid-cols-2 gap-3 mb-5">
              <button
                type="button"
                onClick={() => {
                  setMode("iam");
                  setIdentity("karanveer-admin");
                }}
                className={`p-3 rounded border text-left transition-all ${
                  mode === "iam"
                    ? "border-[#0972d3] bg-[#f2f8fd] dark:bg-[#1b2b3b] dark:border-[#539fe5]"
                    : "border-[#d5dbdb] dark:border-[#2a3848] hover:border-[#879596]"
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-sm">
                  <KeyRound className="w-4 h-4 text-[#0972d3] dark:text-[#539fe5]" />
                  IAM user
                </div>
                <p className="text-xs text-[#5f6b7a] dark:text-[#9ba7b6] mt-1">
                  User within an account performing daily DNS tasks.
                </p>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("root");
                  setIdentity("root@acme-cloud.io");
                }}
                className={`p-3 rounded border text-left transition-all ${
                  mode === "root"
                    ? "border-[#0972d3] bg-[#f2f8fd] dark:bg-[#1b2b3b] dark:border-[#539fe5]"
                    : "border-[#d5dbdb] dark:border-[#2a3848] hover:border-[#879596]"
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-sm">
                  <User className="w-4 h-4 text-[#0972d3] dark:text-[#539fe5]" />
                  Root user
                </div>
                <p className="text-xs text-[#5f6b7a] dark:text-[#9ba7b6] mt-1">
                  Account owner with unrestricted AWS access.
                </p>
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded border border-[#d91515] bg-[#fdf3f3] dark:bg-[#2c1518] text-xs text-[#d91515] dark:text-[#ff8a8a]">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  12-digit AWS account ID or alias
                </label>
                <input
                  type="text"
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] focus:outline-none focus:ring-2 focus:ring-[#0972d3]"
                  placeholder="4829-1039-5821"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  {mode === "root" ? "Root user email address" : "IAM user name"}
                </label>
                <input
                  type="text"
                  value={identity}
                  onChange={(e) => setIdentity(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] focus:outline-none focus:ring-2 focus:ring-[#0972d3]"
                  placeholder={mode === "root" ? "root@acme-cloud.io" : "karanveer-admin"}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] focus:outline-none focus:ring-2 focus:ring-[#0972d3]"
                />
              </div>

              <div className="pt-2 flex flex-col sm:flex-row gap-3">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 py-2 px-4 rounded font-semibold text-sm bg-[#ec7211] hover:bg-[#dd6b10] dark:bg-[#ff9900] dark:hover:bg-[#ec7211] text-white dark:text-[#0f141a] transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {loading ? "Signing in..." : "Sign in"}
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleDemoSignIn}
                  className="flex-1 py-2 px-4 rounded font-semibold text-sm border border-[#0972d3] text-[#0972d3] dark:border-[#539fe5] dark:text-[#539fe5] hover:bg-[#f2f8fd] dark:hover:bg-[#1b2b3b] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  1-Click Demo Sign-In
                </button>
              </div>
            </form>

            <p className="mt-5 text-[11px] text-[#5f6b7a] dark:text-[#9ba7b6] flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              Mocked AWS authentication for local &amp; cloud evaluation. Session persists across reloads.
            </p>
          </div>

          {/* Right Info Panel */}
          <div className="lg:col-span-2 bg-[#161e2d] text-white rounded-md p-6 flex flex-col justify-between border border-[#2a3848]">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#232f3e] text-[#ff9900] text-xs font-medium mb-4">
                <Globe className="w-3.5 h-3.5" />
                Global DNS Control Plane
              </div>
              <h2 className="text-lg font-bold leading-snug mb-2">
                Amazon Route 53 Console
              </h2>
              <p className="text-xs text-[#b8c4d0] leading-relaxed mb-5">
                Manage authoritative Public &amp; Private Hosted Zones and all 9 core DNS record types backed by FastAPI and SQLite persistence.
              </p>

              <ul className="space-y-3 text-xs text-[#d5dbdb]">
                <li className="flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#ff9900] shrink-0 mt-0.5" />
                  <span>Auto-provisions AWS NS (4 nameservers) and SOA records on zone creation.</span>
                </li>
                <li className="flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#ff9900] shrink-0 mt-0.5" />
                  <span>Strict per-type validation for A, AAAA, CNAME, TXT, MX, NS, PTR, SRV, and CAA.</span>
                </li>
                <li className="flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#ff9900] shrink-0 mt-0.5" />
                  <span>BIND zone file import/export, bulk TTL updates, and keyboard shortcuts.</span>
                </li>
              </ul>
            </div>

            <div className="mt-6 pt-4 border-t border-[#2a3848] text-[11px] text-[#9ba7b6]">
              <div>Demo Account: <span className="text-white font-mono">4829-1039-5821</span></div>
              <div>Org ID: <span className="text-white font-mono">o-8f3k92x1m0</span></div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
