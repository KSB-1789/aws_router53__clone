"""FastAPI application entrypoint for AWS Route 53 Clone."""

from contextlib import asynccontextmanager
import secrets
from typing import Literal, Optional

from fastapi import FastAPI, Query, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse

from app.config import APP_DESCRIPTION, APP_TITLE, APP_VERSION, get_allowed_origins
from app.database import init_db
from app.repository import (
    DomainError,
    bulk_delete_dns_records,
    bulk_delete_hosted_zones,
    bulk_update_dns_records_ttl,
    create_dns_record,
    create_hosted_zone,
    delete_dns_record,
    delete_hosted_zone,
    get_all_zone_records,
    get_db_counts,
    get_hosted_zone,
    import_bind_records,
    list_dns_records,
    list_hosted_zones,
    update_dns_record,
    update_hosted_zone,
)
from app.schemas import (
    AWSConsoleContextResponse,
    AuthLoginRequest,
    AuthSessionResponse,
    BindImportRequest,
    BindImportResponse,
    DNSRecordBulkDeleteRequest,
    DNSRecordBulkTTLRequest,
    DNSRecordCreate,
    DNSRecordListResponse,
    DNSRecordResponse,
    DNSRecordUpdate,
    HealthResponse,
    HostedZoneBulkDeleteRequest,
    HostedZoneCreate,
    HostedZoneListResponse,
    HostedZoneResponse,
    HostedZoneUpdate,
)
from app.seed import seed_database_if_empty
from app.validators import export_bind_zone


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    seed_database_if_empty()
    yield


app = FastAPI(
    title=APP_TITLE,
    version=APP_VERSION,
    description=APP_DESCRIPTION,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_allowed_origins(),
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.exception_handler(DomainError)
async def domain_error_handler(_request, exc: DomainError):
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.message},
    )


@app.get("/health", response_model=HealthResponse, tags=["System"])
def health_check():
    """Health check endpoint verifying SQLite database connectivity."""
    zones_count, records_count = get_db_counts()
    return {
        "status": "healthy",
        "database": "sqlite",
        "hosted_zones_count": zones_count,
        "records_count": records_count,
        "version": APP_VERSION,
    }


@app.post("/api/v1/auth/login", response_model=AuthSessionResponse, tags=["Auth (Mocked AWS)"])
def mock_aws_login(payload: AuthLoginRequest):
    """Mocked AWS Console Sign-In supporting Root user, IAM user, or 1-click Demo."""
    clean_account = payload.account_id.strip() or "4829-1039-5821"
    raw_account_digits = clean_account.replace("-", "")

    if payload.mode == "demo":
        return {
            "token": f"aws-r53-demo-{secrets.token_hex(12)}",
            "user_name": "Karanveer Singh Bhangal",
            "user_email": "karanveer@acme-cloud.io",
            "auth_mode": "demo",
            "account_id": "4829-1039-5821",
            "account_name": "acme-prod-dns",
            "arn": "arn:aws:iam::482910395821:user/karanveer-admin",
            "region_scope": "Global",
            "permissions": ["route53:*", "route53domains:List*", "iam:GetUser"],
        }

    if payload.mode == "root":
        email = payload.email_or_username.strip() or "root@acme-cloud.io"
        return {
            "token": f"aws-r53-root-{secrets.token_hex(12)}",
            "user_name": "Account Root (Karanveer Singh Bhangal)",
            "user_email": email,
            "auth_mode": "root",
            "account_id": clean_account,
            "account_name": "acme-prod-dns",
            "arn": f"arn:aws:iam::{raw_account_digits}:root",
            "region_scope": "Global",
            "permissions": ["*"],
        }

    username = payload.email_or_username.strip() or "karanveer-admin"
    return {
        "token": f"aws-r53-iam-{secrets.token_hex(12)}",
        "user_name": username if "@" not in username else "Karanveer Singh Bhangal",
        "user_email": username if "@" in username else f"{username}@acme-cloud.io",
        "auth_mode": "iam",
        "account_id": clean_account,
        "account_name": "acme-prod-dns",
        "arn": f"arn:aws:iam::{raw_account_digits}:user/{username}",
        "region_scope": "Global",
        "permissions": ["route53:*", "route53resolver:Get*", "cloudwatch:GetMetricData"],
    }


@app.get("/api/v1/aws/context", response_model=AWSConsoleContextResponse, tags=["Auth (Mocked AWS)"])
def get_mock_aws_context():
    """Return mocked AWS Organizations, IAM, Billing, and Route 53 quota metadata."""
    zones_count, records_count = get_db_counts()
    estimated_cost = round(zones_count * 0.50 + records_count * 0.01, 2)
    return {
        "account_id": "4829-1039-5821",
        "account_alias": "acme-prod-dns",
        "organization_id": "o-8f3k92x1m0",
        "organization_role": "Member Account (Production OU)",
        "iam_user": "Karanveer Singh Bhangal",
        "iam_policy": "AmazonRoute53FullAccess",
        "billing_status": "Active · AWS Free Tier & Pay-As-You-Go",
        "estimated_monthly_route53_usd": estimated_cost,
        "service_quotas": {
            "hosted_zones_used": zones_count,
            "hosted_zones_limit": 500,
            "records_per_zone_limit": 10000,
            "health_checks_used": 0,
            "health_checks_limit": 200,
        },
    }


@app.get("/api/v1/hosted-zones", response_model=HostedZoneListResponse, tags=["Hosted Zones"])
def api_list_hosted_zones(
    search: str = Query(default="", description="Filter by domain, zone ID, or comment"),
    zone_type: Literal["ALL", "Public", "Private"] = Query(default="ALL"),
    sort_by: Literal["domain_name", "zone_type", "record_count", "created_at", "id"] = Query(
        default="created_at"
    ),
    sort_dir: Literal["asc", "desc"] = Query(default="desc"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
):
    return list_hosted_zones(
        search=search,
        zone_type=zone_type,
        sort_by=sort_by,
        sort_dir=sort_dir,
        page=page,
        page_size=page_size,
    )


@app.post(
    "/api/v1/hosted-zones",
    response_model=HostedZoneResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Hosted Zones"],
)
def api_create_hosted_zone(payload: HostedZoneCreate):
    return create_hosted_zone(
        domain_name=payload.domain_name,
        zone_type=payload.zone_type,
        comment=payload.comment,
        vpc_id=payload.vpc_id,
        vpc_region=payload.vpc_region,
    )


@app.post(
    "/api/v1/hosted-zones/bulk-delete",
    tags=["Hosted Zones"],
)
def api_bulk_delete_hosted_zones(payload: HostedZoneBulkDeleteRequest):
    deleted = bulk_delete_hosted_zones(payload.zone_ids)
    return {"deleted_count": deleted}


@app.get(
    "/api/v1/hosted-zones/{zone_id}",
    response_model=HostedZoneResponse,
    tags=["Hosted Zones"],
)
def api_get_hosted_zone(zone_id: str):
    return get_hosted_zone(zone_id)


@app.patch(
    "/api/v1/hosted-zones/{zone_id}",
    response_model=HostedZoneResponse,
    tags=["Hosted Zones"],
)
def api_update_hosted_zone(zone_id: str, payload: HostedZoneUpdate):
    return update_hosted_zone(
        zone_id=zone_id,
        zone_type=payload.zone_type,
        comment=payload.comment,
        vpc_id=payload.vpc_id,
        vpc_region=payload.vpc_region,
    )


@app.delete(
    "/api/v1/hosted-zones/{zone_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["Hosted Zones"],
)
def api_delete_hosted_zone(zone_id: str):
    delete_hosted_zone(zone_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.get(
    "/api/v1/hosted-zones/{zone_id}/records",
    response_model=DNSRecordListResponse,
    tags=["DNS Records"],
)
def api_list_dns_records(
    zone_id: str,
    search: str = Query(default="", description="Filter by record name or value"),
    record_type: Literal[
        "ALL", "A", "AAAA", "CNAME", "TXT", "MX", "NS", "PTR", "SRV", "CAA", "SOA"
    ] = Query(default="ALL"),
    sort_by: Literal["name", "record_type", "ttl", "created_at"] = Query(default="name"),
    sort_dir: Literal["asc", "desc"] = Query(default="asc"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
):
    return list_dns_records(
        zone_id=zone_id,
        search=search,
        record_type=record_type,
        sort_by=sort_by,
        sort_dir=sort_dir,
        page=page,
        page_size=page_size,
    )


@app.post(
    "/api/v1/hosted-zones/{zone_id}/records",
    response_model=DNSRecordResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["DNS Records"],
)
def api_create_dns_record(zone_id: str, payload: DNSRecordCreate):
    return create_dns_record(
        zone_id=zone_id,
        name=payload.name,
        record_type=payload.record_type,
        ttl=payload.ttl,
        values=payload.values,
        routing_policy=payload.routing_policy,
        is_alias=payload.is_alias,
        alias_target=payload.alias_target,
    )


@app.patch(
    "/api/v1/hosted-zones/{zone_id}/records/{record_id}",
    response_model=DNSRecordResponse,
    tags=["DNS Records"],
)
def api_update_dns_record(zone_id: str, record_id: int, payload: DNSRecordUpdate):
    return update_dns_record(
        zone_id=zone_id,
        record_id=record_id,
        name=payload.name,
        record_type=payload.record_type,
        ttl=payload.ttl,
        values=payload.values,
        routing_policy=payload.routing_policy,
        is_alias=payload.is_alias,
        alias_target=payload.alias_target,
    )


@app.delete(
    "/api/v1/hosted-zones/{zone_id}/records/{record_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["DNS Records"],
)
def api_delete_dns_record(zone_id: str, record_id: int):
    delete_dns_record(zone_id=zone_id, record_id=record_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.post(
    "/api/v1/hosted-zones/{zone_id}/records/bulk-delete",
    tags=["DNS Records"],
)
def api_bulk_delete_records(zone_id: str, payload: DNSRecordBulkDeleteRequest):
    deleted, skipped_defaults = bulk_delete_dns_records(zone_id, payload.record_ids)
    return {
        "deleted_count": deleted,
        "skipped_default_count": skipped_defaults,
    }


@app.post(
    "/api/v1/hosted-zones/{zone_id}/records/bulk-ttl",
    tags=["DNS Records"],
)
def api_bulk_update_ttl(zone_id: str, payload: DNSRecordBulkTTLRequest):
    updated = bulk_update_dns_records_ttl(zone_id, payload.record_ids, payload.ttl)
    return {"updated_count": updated}


@app.post(
    "/api/v1/hosted-zones/{zone_id}/import-bind",
    response_model=BindImportResponse,
    tags=["Import / Export"],
)
def api_import_bind(zone_id: str, payload: BindImportRequest):
    return import_bind_records(
        zone_id=zone_id,
        content=payload.content,
        overwrite_existing=payload.overwrite_existing,
    )


@app.get(
    "/api/v1/hosted-zones/{zone_id}/export",
    tags=["Import / Export"],
)
def api_export_zone(
    zone_id: str,
    format: Literal["json", "bind"] = Query(default="json"),
):
    zone, records = get_all_zone_records(zone_id)
    if format == "bind":
        bind_text = export_bind_zone(zone["domain_name"], records)
        return PlainTextResponse(
            content=bind_text,
            headers={
                "Content-Disposition": f'attachment; filename="{zone["domain_name"]}.zone"'
            },
        )
    return {
        "hosted_zone": zone,
        "records": records,
    }
