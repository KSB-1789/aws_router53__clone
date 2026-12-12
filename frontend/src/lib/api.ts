import type {
  AWSConsoleContext,
  AuthSession,
  BindImportResponse,
  CreatableRecordType,
  DNSRecord,
  DNSRecordListResponse,
  HostedZone,
  HostedZoneListResponse,
  ZoneType,
} from "@/types/route53";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const contentType = res.headers.get("content-type") || "";
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    if (contentType.includes("application/json")) {
      const errBody = await res.json().catch(() => null);
      if (errBody?.detail) {
        if (typeof errBody.detail === "string") {
          detail = errBody.detail;
        } else if (Array.isArray(errBody.detail)) {
          detail = errBody.detail
            .map((item: { msg?: string }) => item.msg || "Validation error")
            .join("; ");
        }
      }
    } else {
      const text = await res.text().catch(() => "");
      if (text) detail = text;
    }
    throw new ApiError(res.status, detail);
  }

  if (contentType.includes("application/json")) {
    return (await res.json()) as T;
  }
  return (await res.text()) as T;
}

export const api = {
  health: () =>
    request<{
      status: string;
      database: string;
      hosted_zones_count: number;
      records_count: number;
      version: string;
    }>("/health"),

  login: (payload: {
    mode: "root" | "iam" | "demo";
    account_id?: string;
    email_or_username?: string;
    password?: string;
  }) =>
    request<AuthSession>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getAwsContext: () => request<AWSConsoleContext>("/api/v1/aws/context"),

  listHostedZones: (params: {
    search?: string;
    zone_type?: "ALL" | ZoneType;
    sort_by?: "domain_name" | "zone_type" | "record_count" | "created_at" | "id";
    sort_dir?: "asc" | "desc";
    page?: number;
    page_size?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set("search", params.search);
    if (params.zone_type) qs.set("zone_type", params.zone_type);
    if (params.sort_by) qs.set("sort_by", params.sort_by);
    if (params.sort_dir) qs.set("sort_dir", params.sort_dir);
    if (params.page) qs.set("page", String(params.page));
    if (params.page_size) qs.set("page_size", String(params.page_size));
    return request<HostedZoneListResponse>(`/api/v1/hosted-zones?${qs.toString()}`);
  },

  getHostedZone: (zoneId: string) =>
    request<HostedZone>(`/api/v1/hosted-zones/${encodeURIComponent(zoneId)}`),

  createHostedZone: (payload: {
    domain_name: string;
    zone_type: ZoneType;
    comment: string;
    vpc_id?: string;
    vpc_region?: string;
  }) =>
    request<HostedZone>("/api/v1/hosted-zones", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateHostedZone: (
    zoneId: string,
    payload: {
      zone_type?: ZoneType;
      comment?: string;
      vpc_id?: string;
      vpc_region?: string;
    }
  ) =>
    request<HostedZone>(`/api/v1/hosted-zones/${encodeURIComponent(zoneId)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  deleteHostedZone: (zoneId: string) =>
    request<void>(`/api/v1/hosted-zones/${encodeURIComponent(zoneId)}`, {
      method: "DELETE",
    }),

  bulkDeleteHostedZones: (zoneIds: string[]) =>
    request<{ deleted_count: number }>("/api/v1/hosted-zones/bulk-delete", {
      method: "POST",
      body: JSON.stringify({ zone_ids: zoneIds }),
    }),

  listRecords: (
    zoneId: string,
    params: {
      search?: string;
      record_type?: string;
      sort_by?: "name" | "record_type" | "ttl" | "created_at";
      sort_dir?: "asc" | "desc";
      page?: number;
      page_size?: number;
    }
  ) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set("search", params.search);
    if (params.record_type) qs.set("record_type", params.record_type);
    if (params.sort_by) qs.set("sort_by", params.sort_by);
    if (params.sort_dir) qs.set("sort_dir", params.sort_dir);
    if (params.page) qs.set("page", String(params.page));
    if (params.page_size) qs.set("page_size", String(params.page_size));
    return request<DNSRecordListResponse>(
      `/api/v1/hosted-zones/${encodeURIComponent(zoneId)}/records?${qs.toString()}`
    );
  },

  createRecord: (
    zoneId: string,
    payload: {
      name: string;
      record_type: CreatableRecordType;
      ttl: number;
      values: string[];
      routing_policy: "Simple";
      is_alias: boolean;
      alias_target?: string | null;
    }
  ) =>
    request<DNSRecord>(
      `/api/v1/hosted-zones/${encodeURIComponent(zoneId)}/records`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  updateRecord: (
    zoneId: string,
    recordId: number,
    payload: {
      name?: string;
      record_type?: CreatableRecordType;
      ttl?: number;
      values?: string[];
      routing_policy?: "Simple";
      is_alias?: boolean;
      alias_target?: string | null;
    }
  ) =>
    request<DNSRecord>(
      `/api/v1/hosted-zones/${encodeURIComponent(zoneId)}/records/${recordId}`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      }
    ),

  deleteRecord: (zoneId: string, recordId: number) =>
    request<void>(
      `/api/v1/hosted-zones/${encodeURIComponent(zoneId)}/records/${recordId}`,
      {
        method: "DELETE",
      }
    ),

  bulkDeleteRecords: (zoneId: string, recordIds: number[]) =>
    request<{ deleted_count: number; skipped_default_count: number }>(
      `/api/v1/hosted-zones/${encodeURIComponent(zoneId)}/records/bulk-delete`,
      {
        method: "POST",
        body: JSON.stringify({ record_ids: recordIds }),
      }
    ),

  bulkUpdateRecordsTtl: (zoneId: string, recordIds: number[], ttl: number) =>
    request<{ updated_count: number }>(
      `/api/v1/hosted-zones/${encodeURIComponent(zoneId)}/records/bulk-ttl`,
      {
        method: "POST",
        body: JSON.stringify({ record_ids: recordIds, ttl }),
      }
    ),

  importBindZone: (
    zoneId: string,
    payload: { content: string; overwrite_existing: boolean }
  ) =>
    request<BindImportResponse>(
      `/api/v1/hosted-zones/${encodeURIComponent(zoneId)}/import-bind`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  exportZoneJson: (zoneId: string) =>
    request<{ hosted_zone: HostedZone; records: DNSRecord[] }>(
      `/api/v1/hosted-zones/${encodeURIComponent(zoneId)}/export?format=json`
    ),

  exportZoneBind: (zoneId: string) =>
    request<string>(
      `/api/v1/hosted-zones/${encodeURIComponent(zoneId)}/export?format=bind`
    ),
};
