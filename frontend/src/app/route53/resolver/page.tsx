import { ComingSoonView } from "@/components/ComingSoonView";

export default function Route53ResolverPage() {
  return (
    <ComingSoonView
      title="Resolver"
      subtitle="Hybrid cloud DNS forwarding between Amazon VPCs and on-premises networks."
      breadcrumbs={[{ label: "Resolver" }]}
      description="Amazon Route 53 Resolver provides bidirectional DNS resolution across hybrid cloud environments using inbound/outbound VPC endpoints, conditional forwarding rules, and DNS Firewall rule groups."
      plannedFeatures={[
        "Inbound and Outbound Resolver VPC endpoints across Availability Zones",
        "Conditional forwarding rules for on-premises Active Directory / corporate domains",
        "Route 53 Resolver DNS Firewall domain lists and alert actions",
        "Query logging configuration to S3, CloudWatch Logs, or Kinesis Data Firehose",
      ]}
    />
  );
}
