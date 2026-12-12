"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useConsole } from "@/context/ConsoleContext";
import { SignInView } from "@/components/SignInView";

export default function LoginPage() {
  const router = useRouter();
  const { session, authReady } = useConsole();

  useEffect(() => {
    if (authReady && session) {
      router.replace("/route53/hosted-zones");
    }
  }, [authReady, session, router]);

  return <SignInView />;
}
