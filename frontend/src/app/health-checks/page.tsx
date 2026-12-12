import { redirect } from "next/navigation";

export default function HealthChecksRedirectPage() {
  redirect("/route53/health-checks");
}
