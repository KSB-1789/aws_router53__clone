import { ComingSoonView } from "@/components/ComingSoonView";

export default function Route53HealthChecksPage() {
  return (
    <ComingSoonView
      title="Health checks"
      subtitle="Monitor endpoint availability from global Route 53 health checkers and trigger automated DNS failover."
      breadcrumbs={[{ label: "Health checks" }]}
      description="Route 53 Health Checks continuously probe HTTP, HTTPS, and TCP endpoints from AWS regions worldwide, evaluate CloudWatch alarms, and aggregate calculated health statuses to drive DNS failover."
      plannedFeatures={[
        "HTTP, HTTPS, and TCP endpoint probes with configurable request intervals",
        "Calculated health checks combining multiple child monitors",
        "String-matching body assertions and TLS/SNI verification",
        "Direct integration with CloudWatch alarms and SNS notifications",
      ]}
    />
  );
}
