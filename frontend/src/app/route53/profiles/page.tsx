import { ComingSoonView } from "@/components/ComingSoonView";

export default function Route53ProfilesPage() {
  return (
    <ComingSoonView
      title="Profiles"
      subtitle="Standardize Private Hosted Zones, Resolver rules, and DNS Firewall policies across multiple VPCs."
      breadcrumbs={[{ label: "Profiles" }]}
      description="Route 53 Profiles allow platform teams to bundle Private Hosted Zones, Resolver forwarding rules, and DNS Firewall rule groups into reusable configurations shared across AWS Organizations accounts."
      plannedFeatures={[
        "Reusable DNS governance profiles shared via AWS Resource Access Manager (RAM)",
        "Centralized attachment of Private Hosted Zones to member account VPCs",
        "Consistent DNS Firewall and Resolver rule enforcement across OUs",
        "Cross-account association audit log and drift status",
      ]}
    />
  );
}
