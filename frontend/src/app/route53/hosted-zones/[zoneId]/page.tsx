import { ZoneDetailClient } from "@/components/ZoneDetailClient";

export default async function Route53HostedZoneDetailPage({
  params,
}: {
  params: Promise<{ zoneId: string }>;
}) {
  const { zoneId } = await params;
  return <ZoneDetailClient zoneId={zoneId} />;
}
