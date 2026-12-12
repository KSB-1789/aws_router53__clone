"""Pydantic v2 request and response schemas for AWS Route 53 Clone."""

from typing import List, Literal, Optional
from pydantic import BaseModel, Field, field_validator


ZoneType = Literal["Public", "Private"]
CreatableRecordType = Literal[
    "A", "AAAA", "CNAME", "TXT", "MX", "NS", "PTR", "SRV", "CAA"
]
AllRecordType = Literal[
    "A", "AAAA", "CNAME", "TXT", "MX", "NS", "PTR", "SRV", "CAA", "SOA"
]
RoutingPolicy = Literal["Simple"]


class HostedZoneCreate(BaseModel):
    domain_name: str = Field(..., min_length=3, max_length=253)
    zone_type: ZoneType = "Public"
    comment: str = Field(default="", max_length=256)
    vpc_id: Optional[str] = Field(default=None, max_length=64)
    vpc_region: Optional[str] = Field(default=None, max_length=32)


class HostedZoneUpdate(BaseModel):
    zone_type: Optional[ZoneType] = None
    comment: Optional[str] = Field(default=None, max_length=256)
    vpc_id: Optional[str] = Field(default=None, max_length=64)
    vpc_region: Optional[str] = Field(default=None, max_length=32)


class HostedZoneResponse(BaseModel):
    id: str
    domain_name: str
    zone_type: ZoneType
    comment: str
    vpc_id: Optional[str] = None
    vpc_region: Optional[str] = None
    caller_reference: str
    record_count: int
    created_at: str
    updated_at: str


class HostedZoneListResponse(BaseModel):
    items: List[HostedZoneResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class HostedZoneBulkDeleteRequest(BaseModel):
    zone_ids: List[str] = Field(..., min_length=1)


class HostedZoneBulkDeleteResponse(BaseModel):
    deleted_count: int


class DNSRecordCreate(BaseModel):
    name: str = Field(default="@", max_length=253)
    record_type: CreatableRecordType
    ttl: int = Field(default=300, ge=60, le=86400)
    values: List[str] = Field(default_factory=list)
    routing_policy: RoutingPolicy = "Simple"
    is_alias: bool = False
    alias_target: Optional[str] = Field(default=None, max_length=253)

    @field_validator("values", mode="before")
    @classmethod
    def coerce_values(cls, v):
        if isinstance(v, str):
            return [line.strip() for line in v.splitlines() if line.strip()]
        return v


class DNSRecordUpdate(BaseModel):
    name: Optional[str] = Field(default=None, max_length=253)
    record_type: Optional[CreatableRecordType] = None
    ttl: Optional[int] = Field(default=None, ge=60, le=86400)
    values: Optional[List[str]] = None
    routing_policy: Optional[RoutingPolicy] = None
    is_alias: Optional[bool] = None
    alias_target: Optional[str] = Field(default=None, max_length=253)

    @field_validator("values", mode="before")
    @classmethod
    def coerce_values(cls, v):
        if isinstance(v, str):
            return [line.strip() for line in v.splitlines() if line.strip()]
        return v


class DNSRecordResponse(BaseModel):
    id: int
    zone_id: str
    name: str
    record_type: AllRecordType
    ttl: int
    values: List[str]
    routing_policy: str
    is_alias: bool
    alias_target: Optional[str] = None
    is_default: bool = False
    created_at: str
    updated_at: str


class DNSRecordListResponse(BaseModel):
    items: List[DNSRecordResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class DNSRecordBulkDeleteRequest(BaseModel):
    record_ids: List[int] = Field(..., min_length=1)


class DNSRecordBulkDeleteResponse(BaseModel):
    deleted_count: int
    skipped_default_count: int


class DNSRecordBulkTTLRequest(BaseModel):
    record_ids: List[int] = Field(..., min_length=1)
    ttl: int = Field(..., ge=60, le=86400)


class DNSRecordBulkTTLResponse(BaseModel):
    updated_count: int


class ZoneExportJsonResponse(BaseModel):
    hosted_zone: HostedZoneResponse
    records: List[DNSRecordResponse]


class BindImportRequest(BaseModel):
    content: str = Field(..., min_length=1, max_length=200000)
    overwrite_existing: bool = False


class BindImportResponse(BaseModel):
    created_count: int
    updated_count: int
    skipped_count: int
    warnings: List[str]


class AuthLoginRequest(BaseModel):
    mode: Literal["root", "iam", "demo"] = "iam"
    account_id: str = Field(default="4829-1039-5821", max_length=32)
    email_or_username: str = Field(default="", max_length=128)
    password: str = Field(default="", max_length=128)


class AuthSessionResponse(BaseModel):
    token: str
    user_name: str
    user_email: str
    auth_mode: Literal["root", "iam", "demo"]
    account_id: str
    account_name: str
    arn: str
    region_scope: str
    permissions: List[str]


class AWSConsoleContextResponse(BaseModel):
    account_id: str
    account_alias: str
    organization_id: str
    organization_role: str
    iam_user: str
    iam_policy: str
    billing_status: str
    estimated_monthly_route53_usd: float
    service_quotas: dict


class HealthResponse(BaseModel):
    status: str
    database: str
    hosted_zones_count: int
    records_count: int
    version: str
