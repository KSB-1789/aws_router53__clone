import { redirect } from "next/navigation";

export default async function HostedZoneDetailRedirectPage({
  params,
}: {
  params: Promise<{ zoneId: string }>;
}) {
  const { zoneId } = await params;
  redirect(`/route53/hosted-zones/${encodeURIComponent(zoneId)}`);
}
