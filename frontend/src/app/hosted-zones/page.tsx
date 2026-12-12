import { redirect } from "next/navigation";

export default function HostedZonesRedirectPage() {
  redirect("/route53/hosted-zones");
}
