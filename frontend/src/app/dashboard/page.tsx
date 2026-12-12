import { redirect } from "next/navigation";

export default function DashboardRedirectPage() {
  redirect("/route53/dashboard");
}
