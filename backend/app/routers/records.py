"""DNS Records CRUD, bulk operations, and BIND import/export routes."""

from typing import Literal
from fastapi import APIRouter, Query, Response, status
from fastapi.responses import PlainTextResponse

from app.repository import (
    bulk_delete_dns_records,
    bulk_update_dns_records_ttl,
    create_dns_record,
    delete_dns_record,
    get_all_zone_records,
    import_bind_records,
    list_dns_records,
    update_dns_record,
)
from app.schemas import (
    BindImportRequest,
    BindImportResponse,
    DNSRecordBulkDeleteRequest,
    DNSRecordBulkDeleteResponse,
    DNSRecordBulkTTLRequest,
    DNSRecordBulkTTLResponse,
    DNSRecordCreate,
    DNSRecordListResponse,
    DNSRecordResponse,
    DNSRecordUpdate,
    ZoneExportJsonResponse,
)
from app.validators import export_bind_zone

router = APIRouter(prefix="/api/v1/hosted-zones/{zone_id}", tags=["DNS Records"])


@router.get("/records", response_model=DNSRecordListResponse)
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


@router.post(
    "/records",
    response_model=DNSRecordResponse,
    status_code=status.HTTP_201_CREATED,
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


@router.patch("/records/{record_id}", response_model=DNSRecordResponse)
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


@router.delete("/records/{record_id}", status_code=status.HTTP_204_NO_CONTENT)
def api_delete_dns_record(zone_id: str, record_id: int):
    delete_dns_record(zone_id=zone_id, record_id=record_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/records/bulk-delete", response_model=DNSRecordBulkDeleteResponse)
def api_bulk_delete_records(zone_id: str, payload: DNSRecordBulkDeleteRequest):
    deleted, skipped_defaults = bulk_delete_dns_records(zone_id, payload.record_ids)
    return {
        "deleted_count": deleted,
        "skipped_default_count": skipped_defaults,
    }


@router.post("/records/bulk-ttl", response_model=DNSRecordBulkTTLResponse)
def api_bulk_update_ttl(zone_id: str, payload: DNSRecordBulkTTLRequest):
    updated = bulk_update_dns_records_ttl(zone_id, payload.record_ids, payload.ttl)
    return {"updated_count": updated}


@router.post(
    "/import-bind",
    response_model=BindImportResponse,
    tags=["Import / Export"],
)
def api_import_bind(zone_id: str, payload: BindImportRequest):
    return import_bind_records(
        zone_id=zone_id,
        content=payload.content,
        overwrite_existing=payload.overwrite_existing,
    )


@router.get(
    "/export",
    response_model=ZoneExportJsonResponse,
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
