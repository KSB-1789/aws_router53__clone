export type ZoneType = "Public" | "Private";

export type CreatableRecordType =
  | "A"
  | "AAAA"
  | "CNAME"
  | "TXT"
  | "MX"
  | "NS"
  | "PTR"
  | "SRV"
  | "CAA";

export type AllRecordType = CreatableRecordType | "SOA";

export interface HostedZone {
  id: string;
  domain_name: string;
  zone_type: ZoneType;
  comment: string;
  vpc_id?: string | null;
  vpc_region?: string | null;
  caller_reference: string;
  record_count: number;
  created_at: string;
  updated_at: string;
}

export interface HostedZoneListResponse {
  items: HostedZone[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface DNSRecord {
  id: number;
  zone_id: string;
  name: string;
  record_type: AllRecordType;
  ttl: number;
  values: string[];
  routing_policy: string;
  is_alias: boolean;
  alias_target?: string | null;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface DNSRecordListResponse {
  items: DNSRecord[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface BindImportResponse {
  created_count: number;
  updated_count: number;
  skipped_count: number;
  warnings: string[];
}

export interface AuthSession {
  token: string;
  user_name: string;
  user_email: string;
  auth_mode: "root" | "iam" | "demo";
  account_id: string;
  account_name: string;
  arn: string;
  region_scope: string;
  permissions: string[];
}

export interface AWSConsoleContext {
  account_id: string;
  account_alias: string;
  organization_id: string;
  organization_role: string;
  iam_user: string;
  iam_policy: string;
  billing_status: string;
  estimated_monthly_route53_usd: number;
  service_quotas: {
    hosted_zones_used: number;
    hosted_zones_limit: number;
    records_per_zone_limit: number;
    health_checks_used: number;
    health_checks_limit: number;
  };
}

export interface FlashNotification {
  id: string;
  type: "success" | "error" | "info";
  title: string;
  message?: string;
}
