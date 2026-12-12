import { ComingSoonView } from "@/components/ComingSoonView";

export default function Route53TrafficPoliciesPage() {
  return (
    <ComingSoonView
      title="Traffic policies"
      subtitle="Visual routing policy builder for weighted, latency, geolocation, and failover routing."
      breadcrumbs={[{ label: "Traffic policies" }]}
      description="Route 53 Traffic Flow lets you visually compose multi-region routing trees combining weighted round-robin, latency-based routing, geolocation rules, and endpoint health checks, then publish versioned policy records to hosted zones."
      plannedFeatures={[
        "Visual node-graph traffic policy editor with JSON policy export",
        "Weighted, latency-based, geolocation, and geoproximity rule nodes",
        "Versioned policy snapshots with instant rollback",
        "One-click policy record attachment to Public hosted zones",
      ]}
    />
  );
}
