import { ComingSoonView } from "@/components/ComingSoonView";

export default function DashboardPage() {
  return (
    <ComingSoonView
      title="Dashboard"
      subtitle="Route 53 service overview, query telemetry, and account status."
      breadcrumbs={[{ label: "Dashboard" }]}
      description="The unified Route 53 Dashboard will consolidate DNS query volume graphs, domain registration renewals, resolver endpoint telemetry, and health check alerts in one Cloudscape overview. In the meantime, full Hosted Zones and DNS Record management is active."
      showDashboardMetrics
      plannedFeatures={[
        "Real-time DNS query volume & NXDOMAIN rate charts across edge locations",
        "Domain registration expiration alerts & auto-renew management",
        "Health check status summary & CloudWatch alarm rollups",
        "Quick-start wizards for static websites, hybrid DNS, and failover routing",
      ]}
    />
  );
}
