"use client";

import React, { useEffect, useState } from "react";
import { Info } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useConsole } from "@/context/ConsoleContext";
import { AwsTopBarLogo } from "@/components/AwsIcons";

export function SignInView() {
  const { signIn } = useConsole();
  const [mode, setMode] = useState<"iam" | "root">("iam");
  const [accountId, setAccountId] = useState("4829-1039-5821");
  const [identity, setIdentity] = useState("karanveer-admin");
  const [password, setPassword] = useState("••••••••••••");
  const [loading, setLoading] = useState(false);
  const [wakingUp, setWakingUp] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pre-warm Render backend on mount; show notice if cold-starting (>1.8s)
  useEffect(() => {
    let active = true;
    const slowTimer = setTimeout(() => {
      if (active) setWakingUp(true);
    }, 1800);

    api
      .health()
      .then(() => {
        if (active) setWakingUp(false);
      })
      .catch(() => {
        // Ignore transient wake-up failure; submit handler reports real errors
      })
      .finally(() => {
        clearTimeout(slowTimer);
      });

    return () => {
      active = false;
      clearTimeout(slowTimer);
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const slowTimer = setTimeout(() => setWakingUp(true), 1800);
    try {
      const session = await api.login({
        mode,
        account_id: accountId,
        email_or_username: identity,
        password,
      });
      setWakingUp(false);
      signIn(session);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to connect to Route 53 backend API. Verify the FastAPI server is running."
      );
    } finally {
      clearTimeout(slowTimer);
      setLoading(false);
    }
  };

  const handleDemoSignIn = async () => {
    setError(null);
    setLoading(true);
    const slowTimer = setTimeout(() => setWakingUp(true), 1800);
    try {
      const session = await api.login({ mode: "demo" });
      setWakingUp(false);
      signIn(session);
    } catch {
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
      clearTimeout(slowTimer);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-white dark:bg-[#0f141a] text-[#000716] dark:text-[#eaeded] p-4">
      <div className="w-full max-w-[400px] bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] rounded-lg p-8 shadow-none">
        {/* Dark AWS Logo at Top */}
        <div className="flex items-center justify-between mb-6">
          <AwsTopBarLogo className="h-[26px] w-auto block dark:hidden" darkText />
          <AwsTopBarLogo className="h-[26px] w-auto hidden dark:block" />
          <span className="text-[11px] font-medium text-[#5f6b7a] dark:text-[#9ba7b6]">
            Route 53 Console
          </span>
        </div>

        <h1 className="text-[20px] font-bold tracking-tight mb-4">Sign in</h1>

        {/* Sign in as IAM user / Root user selector */}
        <div className="space-y-2 mb-5">
          <label
            className={`flex items-start gap-2.5 p-2.5 rounded border text-xs cursor-pointer ${
              mode === "iam"
                ? "border-[#0972d3] bg-[#f2f8fd] dark:bg-[#1b2b3b] dark:border-[#539fe5]"
                : "border-[#d5dbdb] dark:border-[#2a3848]"
            }`}
          >
            <input
              type="radio"
              name="authMode"
              checked={mode === "iam"}
              onChange={() => {
                setMode("iam");
                setIdentity("karanveer-admin");
              }}
              className="mt-0.5 accent-[#0972d3]"
            />
            <div>
              <div className="font-bold">Sign in as IAM user</div>
              <div className="text-[11px] text-[#5f6b7a] dark:text-[#9ba7b6]">
                User within an account performing daily DNS tasks.
              </div>
            </div>
          </label>

          <label
            className={`flex items-start gap-2.5 p-2.5 rounded border text-xs cursor-pointer ${
              mode === "root"
                ? "border-[#0972d3] bg-[#f2f8fd] dark:bg-[#1b2b3b] dark:border-[#539fe5]"
                : "border-[#d5dbdb] dark:border-[#2a3848]"
            }`}
          >
            <input
              type="radio"
              name="authMode"
              checked={mode === "root"}
              onChange={() => {
                setMode("root");
                setIdentity("root@acme-cloud.io");
              }}
              className="mt-0.5 accent-[#0972d3]"
            />
            <div>
              <div className="font-bold">Root user</div>
              <div className="text-[11px] text-[#5f6b7a] dark:text-[#9ba7b6]">
                Account owner with unrestricted access.
              </div>
            </div>
          </label>
        </div>

        {wakingUp && (
          <div className="mb-4 p-3 rounded-lg border border-[#0972d3] bg-[#f2f8fd] dark:bg-[#152433] flex items-start gap-2 text-xs text-[#000716] dark:text-[#eaeded]">
            <Info className="w-4 h-4 mt-[1px] shrink-0 text-[#0972d3] dark:text-[#539fe5]" />
            <span>
              Initializing DNS control plane service — initial cold start may take ~30 seconds.
            </span>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 rounded border border-[#d91515] bg-[#fdf3f1] dark:bg-[#2c1518] text-xs text-[#d91515] dark:text-[#ff8a8a]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold mb-1">
              Account ID (12 digits) or account alias
            </label>
            <input
              type="text"
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="w-full px-3 py-2 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] focus:outline-none focus:ring-2 focus:ring-[#0972d3]"
            />
          </div>

          <div>
            <label className="block font-bold mb-1">
              {mode === "root" ? "Root user email address" : "IAM user name"}
            </label>
            <input
              type="text"
              value={identity}
              onChange={(e) => setIdentity(e.target.value)}
              className="w-full px-3 py-2 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] focus:outline-none focus:ring-2 focus:ring-[#0972d3]"
            />
          </div>

          <div>
            <label className="block font-bold mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] focus:outline-none focus:ring-2 focus:ring-[#0972d3]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2 px-4 rounded-full font-bold text-xs bg-[#ec7211] hover:bg-[#eb5f07] dark:bg-[#ff9900] dark:hover:bg-[#ec7211] text-white dark:text-[#0f141a] transition-colors disabled:opacity-60 cursor-pointer"
          >
            {loading ? (wakingUp ? "Waking backend..." : "Signing in...") : "Sign in"}
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={handleDemoSignIn}
            className="w-full py-2 px-4 rounded-full font-bold text-xs bg-white dark:bg-[#16202c] border border-[#5f6b7a] dark:border-[#8d99a8] text-[#000716] dark:text-[#eaeded] hover:bg-[#f2f3f3] dark:hover:bg-[#1f2d3d] transition-colors cursor-pointer"
          >
            1-Click Demo Sign-In
          </button>
        </form>

        <p className="mt-5 text-[11px] text-[#5f6b7a] dark:text-[#9ba7b6] text-center">
          Mocked AWS authentication · Session persists across reloads
        </p>
      </div>
    </div>
  );
}
