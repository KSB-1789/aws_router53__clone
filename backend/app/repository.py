"""SQLite persistence repository for Hosted Zones and DNS Records."""

from datetime import datetime, timezone
import json
import math
import secrets
import sqlite3
import string
from typing import Any, Dict, List, Optional, Tuple
import uuid

from app.database import get_connection
from app.validators import (
    normalize_domain_name,
    normalize_record_name,
    parse_bind_zone,
    validate_record_values,
)


AWS_NS_POOL = [
    "ns-2048.awsdns-64.com",
    "ns-2049.awsdns-65.net",
    "ns-2050.awsdns-66.org",
    "ns-2051.awsdns-67.co.uk",
]
ALPHANUM_UPPER = string.ascii_uppercase + string.digits


class DomainError(Exception):
    """Domain-level error mapped to HTTP status codes."""

    def __init__(self, status_code: int, message: str):
        self.status_code = status_code
        self.message = message
        super().__init__(message)


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def generate_hosted_zone_id() -> str:
    """Generate an AWS Route 53 style Hosted Zone ID: 'Z' + 13 uppercase alphanumeric chars."""
    suffix = "".join(secrets.choice(ALPHANUM_UPPER) for _ in range(13))
    return f"Z{suffix}"


def _build_default_soa(domain_name: str, primary_ns: str) -> str:
    return (
        f"{primary_ns}. awsdns-hostmaster.amazon.com. "
        "1 7200 900 1209600 900"
    )


def _row_to_zone(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "domain_name": row["domain_name"],
        "zone_type": row["zone_type"],
        "comment": row["comment"],
        "vpc_id": row["vpc_id"],
        "vpc_region": row["vpc_region"],
        "caller_reference": row["caller_reference"],
        "record_count": int(row["record_count"]),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def _row_to_record(row: sqlite3.Row, zone_domain: str | None = None) -> Dict[str, Any]:
    values = json.loads(row["values_json"])
    is_default = bool(
        zone_domain
        and row["name"] == zone_domain
        and row["record_type"] in ("NS", "SOA")
    )
    return {
        "id": int(row["id"]),
        "zone_id": row["zone_id"],
        "name": row["name"],
        "record_type": row["record_type"],
        "ttl": int(row["ttl"]),
        "values": values,
        "routing_policy": row["routing_policy"],
        "is_alias": bool(row["is_alias"]),
        "alias_target": row["alias_target"],
        "is_default": is_default,
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def list_hosted_zones(
    search: str = "",
    zone_type: str = "ALL",
    sort_by: str = "created_at",
    sort_dir: str = "desc",
    page: int = 1,
    page_size: int = 10,
    db_path: Optional[str] = None,
) -> Dict[str, Any]:
    allowed_sort = {
        "domain_name": "hz.domain_name",
        "zone_type": "hz.zone_type",
        "record_count": "record_count",
        "created_at": "hz.created_at",
        "id": "hz.id",
    }
    order_col = allowed_sort.get(sort_by, "hz.created_at")
    order_dir = "ASC" if sort_dir.lower() == "asc" else "DESC"

    clauses: List[str] = []
    params: List[Any] = []
    if search.strip():
        like = f"%{search.strip().lower()}%"
        clauses.append(
            "(LOWER(hz.domain_name) LIKE ? OR LOWER(hz.id) LIKE ? OR LOWER(hz.comment) LIKE ?)"
        )
        params.extend([like, like, like])

    if zone_type in ("Public", "Private"):
        clauses.append("hz.zone_type = ?")
        params.append(zone_type)

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    offset = (page - 1) * page_size

    with get_connection(db_path) as conn:
        total = conn.execute(
            f"SELECT COUNT(*) FROM hosted_zones hz {where_sql}",
            params,
        ).fetchone()[0]

        rows = conn.execute(
            f"""
            SELECT
                hz.*,
                COUNT(dr.id) AS record_count
            FROM hosted_zones hz
            LEFT JOIN dns_records dr ON dr.zone_id = hz.id
            {where_sql}
            GROUP BY hz.id
            ORDER BY {order_col} {order_dir}, hz.id ASC
            LIMIT ? OFFSET ?
            """,
            [*params, page_size, offset],
        ).fetchall()

    total_pages = max(1, math.ceil(total / page_size)) if total else 1
    return {
        "items": [_row_to_zone(r) for r in rows],
        "total": int(total),
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
    }


def get_hosted_zone(zone_id: str, db_path: Optional[str] = None) -> Dict[str, Any]:
    with get_connection(db_path) as conn:
        row = conn.execute(
            """
            SELECT hz.*, COUNT(dr.id) AS record_count
            FROM hosted_zones hz
            LEFT JOIN dns_records dr ON dr.zone_id = hz.id
            WHERE hz.id = ?
            GROUP BY hz.id
            """,
            (zone_id,),
        ).fetchone()
    if not row:
        raise DomainError(404, f"Hosted zone '{zone_id}' not found.")
    return _row_to_zone(row)


def create_hosted_zone(
    domain_name: str,
    zone_type: str = "Public",
    comment: str = "",
    vpc_id: Optional[str] = None,
    vpc_region: Optional[str] = None,
    db_path: Optional[str] = None,
) -> Dict[str, Any]:
    """Create a hosted zone with default NS (4 nameservers) and SOA records."""
    try:
        normalized_domain = normalize_domain_name(domain_name)
    except ValueError as exc:
        raise DomainError(422, str(exc)) from exc

    now = _utc_now()
    zone_id = generate_hosted_zone_id()
    caller_ref = str(uuid.uuid4())
    resolved_vpc_id = vpc_id.strip() if (zone_type == "Private" and vpc_id) else None
    resolved_vpc_region = (
        vpc_region.strip() if (zone_type == "Private" and vpc_region) else None
    )
    if zone_type == "Private" and not resolved_vpc_id:
        resolved_vpc_id = "vpc-0a91f3e2c84d12b09"
        resolved_vpc_region = resolved_vpc_region or "us-east-1"

    with get_connection(db_path) as conn:
        existing = conn.execute(
            "SELECT id FROM hosted_zones WHERE domain_name = ?",
            (normalized_domain,),
        ).fetchone()
        if existing:
            raise DomainError(
                409,
                f"A hosted zone for domain '{normalized_domain}' already exists ({existing['id']}).",
            )

        while conn.execute("SELECT 1 FROM hosted_zones WHERE id = ?", (zone_id,)).fetchone():
            zone_id = generate_hosted_zone_id()

        conn.execute(
            """
            INSERT INTO hosted_zones (
                id, domain_name, zone_type, comment, vpc_id, vpc_region,
                caller_reference, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                zone_id,
                normalized_domain,
                zone_type,
                comment.strip(),
                resolved_vpc_id,
                resolved_vpc_region,
                caller_ref,
                now,
                now,
            ),
        )

        ns_values = list(AWS_NS_POOL)
        soa_values = [_build_default_soa(normalized_domain, ns_values[0])]

        conn.execute(
            """
            INSERT INTO dns_records (
                zone_id, name, record_type, ttl, values_json,
                routing_policy, is_alias, alias_target, created_at, updated_at
            ) VALUES (?, ?, 'NS', 86400, ?, 'Simple', 0, NULL, ?, ?)
            """,
            (zone_id, normalized_domain, json.dumps(ns_values), now, now),
        )
        conn.execute(
            """
            INSERT INTO dns_records (
                zone_id, name, record_type, ttl, values_json,
                routing_policy, is_alias, alias_target, created_at, updated_at
            ) VALUES (?, ?, 'SOA', 900, ?, 'Simple', 0, NULL, ?, ?)
            """,
            (zone_id, normalized_domain, json.dumps(soa_values), now, now),
        )

    return get_hosted_zone(zone_id, db_path=db_path)


def update_hosted_zone(
    zone_id: str,
    zone_type: Optional[str] = None,
    comment: Optional[str] = None,
    vpc_id: Optional[str] = None,
    vpc_region: Optional[str] = None,
    db_path: Optional[str] = None,
) -> Dict[str, Any]:
    existing = get_hosted_zone(zone_id, db_path=db_path)
    next_type = zone_type or existing["zone_type"]
    next_comment = comment.strip() if comment is not None else existing["comment"]

    if next_type == "Private":
        next_vpc_id = (
            vpc_id.strip()
            if vpc_id is not None and vpc_id.strip()
            else (existing["vpc_id"] or "vpc-0a91f3e2c84d12b09")
        )
        next_vpc_region = (
            vpc_region.strip()
            if vpc_region is not None and vpc_region.strip()
            else (existing["vpc_region"] or "us-east-1")
        )
    else:
        next_vpc_id = None
        next_vpc_region = None

    now = _utc_now()
    with get_connection(db_path) as conn:
        conn.execute(
            """
            UPDATE hosted_zones
            SET zone_type = ?, comment = ?, vpc_id = ?, vpc_region = ?, updated_at = ?
            WHERE id = ?
            """,
            (next_type, next_comment, next_vpc_id, next_vpc_region, now, zone_id),
        )
    return get_hosted_zone(zone_id, db_path=db_path)


def delete_hosted_zone(zone_id: str, db_path: Optional[str] = None) -> None:
    with get_connection(db_path) as conn:
        cur = conn.execute("DELETE FROM hosted_zones WHERE id = ?", (zone_id,))
        if cur.rowcount == 0:
            raise DomainError(404, f"Hosted zone '{zone_id}' not found.")


def bulk_delete_hosted_zones(zone_ids: List[str], db_path: Optional[str] = None) -> int:
    unique_ids = list(dict.fromkeys(z.strip() for z in zone_ids if z.strip()))
    if not unique_ids:
        raise DomainError(400, "No hosted zone IDs provided.")
    placeholders = ",".join("?" for _ in unique_ids)
    with get_connection(db_path) as conn:
        cur = conn.execute(
            f"DELETE FROM hosted_zones WHERE id IN ({placeholders})",
            unique_ids,
        )
        return cur.rowcount


def list_dns_records(
    zone_id: str,
    search: str = "",
    record_type: str = "ALL",
    sort_by: str = "name",
    sort_dir: str = "asc",
    page: int = 1,
    page_size: int = 20,
    db_path: Optional[str] = None,
) -> Dict[str, Any]:
    zone = get_hosted_zone(zone_id, db_path=db_path)
    allowed_sort = {
        "name": "name",
        "record_type": "record_type",
        "ttl": "ttl",
        "created_at": "created_at",
    }
    order_col = allowed_sort.get(sort_by, "name")
    order_dir = "DESC" if sort_dir.lower() == "desc" else "ASC"

    clauses = ["zone_id = ?"]
    params: List[Any] = [zone_id]

    if search.strip():
        like = f"%{search.strip().lower()}%"
        clauses.append("(LOWER(name) LIKE ? OR LOWER(values_json) LIKE ?)")
        params.extend([like, like])

    if record_type != "ALL":
        clauses.append("record_type = ?")
        params.append(record_type.upper())

    where_sql = f"WHERE {' AND '.join(clauses)}"
    offset = (page - 1) * page_size

    with get_connection(db_path) as conn:
        total = conn.execute(
            f"SELECT COUNT(*) FROM dns_records {where_sql}",
            params,
        ).fetchone()[0]

        rows = conn.execute(
            f"""
            SELECT * FROM dns_records
            {where_sql}
            ORDER BY {order_col} {order_dir}, record_type ASC, id ASC
            LIMIT ? OFFSET ?
            """,
            [*params, page_size, offset],
        ).fetchall()

    total_pages = max(1, math.ceil(total / page_size)) if total else 1
    return {
        "items": [_row_to_record(r, zone["domain_name"]) for r in rows],
        "total": int(total),
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
    }


def get_dns_record(
    zone_id: str, record_id: int, db_path: Optional[str] = None
) -> Dict[str, Any]:
    zone = get_hosted_zone(zone_id, db_path=db_path)
    with get_connection(db_path) as conn:
        row = conn.execute(
            "SELECT * FROM dns_records WHERE id = ? AND zone_id = ?",
            (record_id, zone_id),
        ).fetchone()
    if not row:
        raise DomainError(404, f"Record '{record_id}' not found in hosted zone '{zone_id}'.")
    return _row_to_record(row, zone["domain_name"])


def _assert_cname_exclusivity(
    conn: sqlite3.Connection,
    zone_id: str,
    fqdn: str,
    rtype: str,
    exclude_record_id: Optional[int] = None,
) -> None:
    """Enforce DNS rule that CNAME cannot coexist with other record types at the same name."""
    exclude_clause = " AND id != ?" if exclude_record_id is not None else ""
    extra_params: List[Any] = [exclude_record_id] if exclude_record_id is not None else []

    if rtype == "CNAME":
        other = conn.execute(
            f"SELECT record_type FROM dns_records WHERE zone_id = ? AND name = ? AND record_type != 'CNAME'{exclude_clause}",
            [zone_id, fqdn, *extra_params],
        ).fetchone()
        if other:
            raise DomainError(
                409,
                f"Cannot set CNAME at '{fqdn}' because a {other['record_type']} record already exists with that name.",
            )
    else:
        cname = conn.execute(
            f"SELECT id FROM dns_records WHERE zone_id = ? AND name = ? AND record_type = 'CNAME'{exclude_clause}",
            [zone_id, fqdn, *extra_params],
        ).fetchone()
        if cname:
            raise DomainError(
                409,
                f"Cannot set {rtype} at '{fqdn}' because a CNAME record already exists with that name.",
            )


def create_dns_record(
    zone_id: str,
    name: str,
    record_type: str,
    ttl: int = 300,
    values: Optional[List[str]] = None,
    routing_policy: str = "Simple",
    is_alias: bool = False,
    alias_target: Optional[str] = None,
    db_path: Optional[str] = None,
) -> Dict[str, Any]:
    zone = get_hosted_zone(zone_id, db_path=db_path)
    zone_domain = zone["domain_name"]
    rtype = record_type.upper()

    try:
        fqdn = normalize_record_name(name, zone_domain)
        if rtype == "CNAME" and fqdn == zone_domain and not is_alias:
            raise ValueError(
                "CNAME records are not allowed at the zone apex (@) unless configured as an Alias."
            )
        validated_values = validate_record_values(
            rtype, values or [], is_alias=is_alias, alias_target=alias_target
        )
    except ValueError as exc:
        raise DomainError(422, str(exc)) from exc

    now = _utc_now()
    alias_target_clean = validated_values[0] if is_alias else None

    with get_connection(db_path) as conn:
        dup = conn.execute(
            "SELECT id FROM dns_records WHERE zone_id = ? AND name = ? AND record_type = ?",
            (zone_id, fqdn, rtype),
        ).fetchone()
        if dup:
            raise DomainError(
                409,
                f"A {rtype} record for '{fqdn}' already exists in this hosted zone.",
            )

        _assert_cname_exclusivity(conn, zone_id, fqdn, rtype)

        cur = conn.execute(
            """
            INSERT INTO dns_records (
                zone_id, name, record_type, ttl, values_json,
                routing_policy, is_alias, alias_target, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                zone_id,
                fqdn,
                rtype,
                ttl,
                json.dumps(validated_values),
                routing_policy,
                1 if is_alias else 0,
                alias_target_clean,
                now,
                now,
            ),
        )
        new_id = cur.lastrowid

    return get_dns_record(zone_id, int(new_id), db_path=db_path)


def update_dns_record(
    zone_id: str,
    record_id: int,
    name: Optional[str] = None,
    record_type: Optional[str] = None,
    ttl: Optional[int] = None,
    values: Optional[List[str]] = None,
    routing_policy: Optional[str] = None,
    is_alias: Optional[bool] = None,
    alias_target: Optional[str] = None,
    db_path: Optional[str] = None,
) -> Dict[str, Any]:
    zone = get_hosted_zone(zone_id, db_path=db_path)
    existing = get_dns_record(zone_id, record_id, db_path=db_path)
    zone_domain = zone["domain_name"]

    if existing["record_type"] == "SOA":
        raise DomainError(400, "Default SOA records are managed automatically and cannot be modified.")

    next_rtype = (record_type or existing["record_type"]).upper()
    next_is_alias = is_alias if is_alias is not None else existing["is_alias"]
    next_ttl = ttl if ttl is not None else existing["ttl"]
    next_policy = routing_policy or existing["routing_policy"]
    raw_name = name if name is not None else existing["name"]
    raw_values = values if values is not None else existing["values"]
    raw_alias_target = alias_target if alias_target is not None else existing["alias_target"]

    try:
        fqdn = normalize_record_name(raw_name, zone_domain)
        if next_rtype == "CNAME" and fqdn == zone_domain and not next_is_alias:
            raise ValueError(
                "CNAME records are not allowed at the zone apex (@) unless configured as an Alias."
            )
        validated_values = validate_record_values(
            next_rtype,
            raw_values,
            is_alias=next_is_alias,
            alias_target=raw_alias_target,
        )
    except ValueError as exc:
        raise DomainError(422, str(exc)) from exc

    alias_target_clean = validated_values[0] if next_is_alias else None
    now = _utc_now()

    with get_connection(db_path) as conn:
        dup = conn.execute(
            """
            SELECT id FROM dns_records
            WHERE zone_id = ? AND name = ? AND record_type = ? AND id != ?
            """,
            (zone_id, fqdn, next_rtype, record_id),
        ).fetchone()
        if dup:
            raise DomainError(
                409,
                f"Another {next_rtype} record for '{fqdn}' already exists in this hosted zone.",
            )

        _assert_cname_exclusivity(
            conn, zone_id, fqdn, next_rtype, exclude_record_id=record_id
        )

        conn.execute(
            """
            UPDATE dns_records
            SET name = ?, record_type = ?, ttl = ?, values_json = ?,
                routing_policy = ?, is_alias = ?, alias_target = ?, updated_at = ?
            WHERE id = ? AND zone_id = ?
            """,
            (
                fqdn,
                next_rtype,
                next_ttl,
                json.dumps(validated_values),
                next_policy,
                1 if next_is_alias else 0,
                alias_target_clean,
                now,
                record_id,
                zone_id,
            ),
        )

    return get_dns_record(zone_id, record_id, db_path=db_path)


def delete_dns_record(
    zone_id: str, record_id: int, db_path: Optional[str] = None
) -> None:
    record = get_dns_record(zone_id, record_id, db_path=db_path)
    if record["is_default"]:
        raise DomainError(
            400,
            f"Default apex {record['record_type']} record cannot be deleted individually. Delete the hosted zone instead.",
        )
    with get_connection(db_path) as conn:
        conn.execute(
            "DELETE FROM dns_records WHERE id = ? AND zone_id = ?",
            (record_id, zone_id),
        )


def bulk_delete_dns_records(
    zone_id: str, record_ids: List[int], db_path: Optional[str] = None
) -> Tuple[int, int]:
    """Delete selected non-default records. Returns (deleted_count, skipped_default_count)."""
    zone = get_hosted_zone(zone_id, db_path=db_path)
    unique_ids = list(dict.fromkeys(record_ids))
    if not unique_ids:
        raise DomainError(400, "No record IDs provided.")
    placeholders = ",".join("?" for _ in unique_ids)

    with get_connection(db_path) as conn:
        rows = conn.execute(
            f"SELECT * FROM dns_records WHERE zone_id = ? AND id IN ({placeholders})",
            [zone_id, *unique_ids],
        ).fetchall()
        deletable_ids: List[int] = []
        skipped_defaults = 0
        for row in rows:
            rec = _row_to_record(row, zone["domain_name"])
            if rec["is_default"]:
                skipped_defaults += 1
            else:
                deletable_ids.append(rec["id"])

        if not deletable_ids:
            return 0, skipped_defaults

        del_placeholders = ",".join("?" for _ in deletable_ids)
        cur = conn.execute(
            f"DELETE FROM dns_records WHERE zone_id = ? AND id IN ({del_placeholders})",
            [zone_id, *deletable_ids],
        )
        return cur.rowcount, skipped_defaults


def bulk_update_dns_records_ttl(
    zone_id: str, record_ids: List[int], ttl: int, db_path: Optional[str] = None
) -> int:
    get_hosted_zone(zone_id, db_path=db_path)
    unique_ids = list(dict.fromkeys(record_ids))
    if not unique_ids:
        raise DomainError(400, "No record IDs provided.")
    placeholders = ",".join("?" for _ in unique_ids)
    now = _utc_now()
    with get_connection(db_path) as conn:
        cur = conn.execute(
            f"""
            UPDATE dns_records
            SET ttl = ?, updated_at = ?
            WHERE zone_id = ? AND id IN ({placeholders}) AND record_type != 'SOA'
            """,
            [ttl, now, zone_id, *unique_ids],
        )
        return cur.rowcount


def import_bind_records(
    zone_id: str,
    content: str,
    overwrite_existing: bool = False,
    db_path: Optional[str] = None,
) -> Dict[str, Any]:
    zone = get_hosted_zone(zone_id, db_path=db_path)
    parsed, warnings = parse_bind_zone(content, zone["domain_name"])
    created_count = 0
    updated_count = 0
    skipped_count = 0
    now = _utc_now()

    with get_connection(db_path) as conn:
        for item in parsed:
            existing = conn.execute(
                "SELECT id FROM dns_records WHERE zone_id = ? AND name = ? AND record_type = ?",
                (zone_id, item["name"], item["record_type"]),
            ).fetchone()

            if existing:
                if overwrite_existing:
                    conn.execute(
                        """
                        UPDATE dns_records
                        SET ttl = ?, values_json = ?, updated_at = ?
                        WHERE id = ?
                        """,
                        (item["ttl"], json.dumps(item["values"]), now, existing["id"]),
                    )
                    updated_count += 1
                else:
                    skipped_count += 1
                    warnings.append(
                        f"Skipped duplicate {item['record_type']} record for '{item['name']}'."
                    )
            else:
                # Check CNAME conflict
                if item["record_type"] == "CNAME":
                    conflict = conn.execute(
                        "SELECT record_type FROM dns_records WHERE zone_id = ? AND name = ? AND record_type != 'CNAME'",
                        (zone_id, item["name"]),
                    ).fetchone()
                    if conflict:
                        skipped_count += 1
                        warnings.append(
                            f"Skipped CNAME for '{item['name']}' (conflicts with existing {conflict['record_type']})."
                        )
                        continue
                else:
                    conflict = conn.execute(
                        "SELECT id FROM dns_records WHERE zone_id = ? AND name = ? AND record_type = 'CNAME'",
                        (zone_id, item["name"]),
                    ).fetchone()
                    if conflict:
                        skipped_count += 1
                        warnings.append(
                            f"Skipped {item['record_type']} for '{item['name']}' (conflicts with existing CNAME)."
                        )
                        continue

                conn.execute(
                    """
                    INSERT INTO dns_records (
                        zone_id, name, record_type, ttl, values_json,
                        routing_policy, is_alias, alias_target, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, 'Simple', 0, NULL, ?, ?)
                    """,
                    (
                        zone_id,
                        item["name"],
                        item["record_type"],
                        item["ttl"],
                        json.dumps(item["values"]),
                        now,
                        now,
                    ),
                )
                created_count += 1

    return {
        "created_count": created_count,
        "updated_count": updated_count,
        "skipped_count": skipped_count,
        "warnings": warnings,
    }


def get_all_zone_records(zone_id: str, db_path: Optional[str] = None) -> Tuple[Dict[str, Any], List[Dict[str, Any]]]:
    zone = get_hosted_zone(zone_id, db_path=db_path)
    with get_connection(db_path) as conn:
        rows = conn.execute(
            "SELECT * FROM dns_records WHERE zone_id = ? ORDER BY name ASC, record_type ASC",
            (zone_id,),
        ).fetchall()
    return zone, [_row_to_record(r, zone["domain_name"]) for r in rows]


def get_db_counts(db_path: Optional[str] = None) -> Tuple[int, int]:
    with get_connection(db_path) as conn:
        zones_count = conn.execute("SELECT COUNT(*) FROM hosted_zones").fetchone()[0]
        records_count = conn.execute("SELECT COUNT(*) FROM dns_records").fetchone()[0]
    return int(zones_count), int(records_count)
