"""Hosted Zones CRUD and bulk deletion routes."""

from typing import Literal
from fastapi import APIRouter, Query, Response, status

from app.repository import (
    bulk_delete_hosted_zones,
    create_hosted_zone,
    delete_hosted_zone,
    get_hosted_zone,
    list_hosted_zones,
    update_hosted_zone,
)
from app.schemas import (
    HostedZoneBulkDeleteRequest,
    HostedZoneBulkDeleteResponse,
    HostedZoneCreate,
    HostedZoneListResponse,
    HostedZoneResponse,
    HostedZoneUpdate,
)

router = APIRouter(prefix="/api/v1/hosted-zones", tags=["Hosted Zones"])


@router.get("", response_model=HostedZoneListResponse)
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


@router.post("", response_model=HostedZoneResponse, status_code=status.HTTP_201_CREATED)
def api_create_hosted_zone(payload: HostedZoneCreate):
    return create_hosted_zone(
        domain_name=payload.domain_name,
        zone_type=payload.zone_type,
        comment=payload.comment,
        vpc_id=payload.vpc_id,
        vpc_region=payload.vpc_region,
    )


@router.post("/bulk-delete", response_model=HostedZoneBulkDeleteResponse)
def api_bulk_delete_hosted_zones(payload: HostedZoneBulkDeleteRequest):
    deleted = bulk_delete_hosted_zones(payload.zone_ids)
    return {"deleted_count": deleted}


@router.get("/{zone_id}", response_model=HostedZoneResponse)
def api_get_hosted_zone(zone_id: str):
    return get_hosted_zone(zone_id)


@router.patch("/{zone_id}", response_model=HostedZoneResponse)
def api_update_hosted_zone(zone_id: str, payload: HostedZoneUpdate):
    return update_hosted_zone(
        zone_id=zone_id,
        zone_type=payload.zone_type,
        comment=payload.comment,
        vpc_id=payload.vpc_id,
        vpc_region=payload.vpc_region,
    )


@router.delete("/{zone_id}", status_code=status.HTTP_204_NO_CONTENT)
def api_delete_hosted_zone(zone_id: str):
    delete_hosted_zone(zone_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
