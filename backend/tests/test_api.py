"""Comprehensive API and SQLite persistence tests for AWS Route 53 Clone."""

import os
from pathlib import Path
import tempfile

from fastapi.testclient import TestClient
import pytest

from app.database import init_db
from app.main import app
from app.seed import seed_database_if_empty


@pytest.fixture()
def client(tmp_path: Path):
    db_file = str(tmp_path / "test_route53.db")
    old_env = os.environ.get("ROUTE53_DB_PATH")
    os.environ["ROUTE53_DB_PATH"] = db_file
    init_db(db_file)
    seed_database_if_empty(db_file)

    with TestClient(app) as test_client:
        yield test_client

    if old_env is None:
        os.environ.pop("ROUTE53_DB_PATH", None)
    else:
        os.environ["ROUTE53_DB_PATH"] = old_env


def test_health_and_seed_data(client: TestClient):
    res = client.get("/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "healthy"
    assert data["database"] == "sqlite"
    assert data["hosted_zones_count"] >= 4
    assert data["records_count"] >= 15


def test_mock_auth_and_aws_context(client: TestClient):
    demo = client.post("/api/v1/auth/login", json={"mode": "demo"})
    assert demo.status_code == 200
    assert demo.json()["account_id"] == "4829-1039-5821"
    assert demo.json()["user_name"] == "Karanveer Singh Bhangal"

    root = client.post(
        "/api/v1/auth/login",
        json={"mode": "root", "email_or_username": "ops@example.com"},
    )
    assert root.status_code == 200
    assert root.json()["auth_mode"] == "root"

    ctx = client.get("/api/v1/aws/context")
    assert ctx.status_code == 200
    assert ctx.json()["account_alias"] == "acme-prod-dns"


def test_hosted_zone_crud_and_cascade_delete(client: TestClient):
    create_res = client.post(
        "/api/v1/hosted-zones",
        json={
            "domain_name": "Example-Test.COM.",
            "zone_type": "Public",
            "comment": "Integration test zone",
        },
    )
    assert create_res.status_code == 201
    zone = create_res.json()
    assert zone["domain_name"] == "example-test.com"
    assert zone["id"].startswith("Z")
    assert len(zone["id"]) == 14
    assert zone["record_count"] == 2  # Auto-created NS + SOA

    # Duplicate domain -> 409
    dup_res = client.post(
        "/api/v1/hosted-zones",
        json={"domain_name": "example-test.com", "zone_type": "Public"},
    )
    assert dup_res.status_code == 409

    # Verify auto-created NS (4 nameservers) and SOA
    recs_res = client.get(f"/api/v1/hosted-zones/{zone['id']}/records")
    assert recs_res.status_code == 200
    items = recs_res.json()["items"]
    types = {r["record_type"]: r for r in items}
    assert "NS" in types and len(types["NS"]["values"]) == 4
    assert "SOA" in types

    # Update comment & type to Private
    patch_res = client.patch(
        f"/api/v1/hosted-zones/{zone['id']}",
        json={"zone_type": "Private", "comment": "Moved to internal VPC"},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["zone_type"] == "Private"
    assert patch_res.json()["vpc_id"] is not None

    # Delete cascades records
    del_res = client.delete(f"/api/v1/hosted-zones/{zone['id']}")
    assert del_res.status_code == 204
    assert client.get(f"/api/v1/hosted-zones/{zone['id']}").status_code == 404


def test_all_nine_dns_record_types_and_validation(client: TestClient):
    zone = client.post(
        "/api/v1/hosted-zones",
        json={"domain_name": "records-lab.org", "zone_type": "Public"},
    ).json()
    zid = zone["id"]

    valid_payloads = [
        {"name": "@", "record_type": "A", "ttl": 300, "values": ["192.0.2.10", "192.0.2.11"]},
        {"name": "@", "record_type": "AAAA", "ttl": 300, "values": ["2001:db8::1"]},
        {"name": "www", "record_type": "CNAME", "ttl": 300, "values": ["records-lab.org"]},
        {"name": "_verify", "record_type": "TXT", "ttl": 300, "values": ["token=abc123"]},
        {"name": "@", "record_type": "MX", "ttl": 600, "values": ["10 mail.records-lab.org"]},
        {"name": "sub", "record_type": "NS", "ttl": 3600, "values": ["ns1.subprovider.net"]},
        {"name": "10.2.0.192", "record_type": "PTR", "ttl": 300, "values": ["host.records-lab.org"]},
        {"name": "_xmpp._tcp", "record_type": "SRV", "ttl": 300, "values": ["10 20 5222 xmpp.records-lab.org"]},
        {"name": "@", "record_type": "CAA", "ttl": 3600, "values": ['0 issue "letsencrypt.org"']},
    ]

    created_ids = []
    for payload in valid_payloads:
        res = client.post(f"/api/v1/hosted-zones/{zid}/records", json=payload)
        assert res.status_code == 201, f"Failed for {payload}: {res.text}"
        created_ids.append(res.json()["id"])

    # Invalid IPv4 -> 422
    bad_a = client.post(
        f"/api/v1/hosted-zones/{zid}/records",
        json={"name": "bad", "record_type": "A", "ttl": 300, "values": ["999.999.1.1"]},
    )
    assert bad_a.status_code == 422

    # Invalid CAA tag -> 422
    bad_caa = client.post(
        f"/api/v1/hosted-zones/{zid}/records",
        json={"name": "subcaa", "record_type": "CAA", "ttl": 300, "values": ["0 invalidtag example.com"]},
    )
    assert bad_caa.status_code == 422

    # Bulk TTL update
    ttl_res = client.post(
        f"/api/v1/hosted-zones/{zid}/records/bulk-ttl",
        json={"record_ids": created_ids[:3], "ttl": 900},
    )
    assert ttl_res.status_code == 200
    assert ttl_res.json()["updated_count"] == 3

    # Bulk delete
    del_res = client.post(
        f"/api/v1/hosted-zones/{zid}/records/bulk-delete",
        json={"record_ids": created_ids},
    )
    assert del_res.status_code == 200
    assert del_res.json()["deleted_count"] == len(created_ids)


def test_bind_import_and_export(client: TestClient):
    zone = client.post(
        "/api/v1/hosted-zones",
        json={"domain_name": "bindtest.io", "zone_type": "Public"},
    ).json()
    zid = zone["id"]

    bind_snippet = """
    $ORIGIN bindtest.io.
    $TTL 600
    @   IN A    203.0.113.5
    @   IN A    203.0.113.6
    blog 120 IN CNAME edge.bindtest.io.
    @   IN TXT  "v=spf1 -all"
    """
    imp_res = client.post(
        f"/api/v1/hosted-zones/{zid}/import-bind",
        json={"content": bind_snippet, "overwrite_existing": False},
    )
    assert imp_res.status_code == 200
    assert imp_res.json()["created_count"] == 3

    exp_bind = client.get(f"/api/v1/hosted-zones/{zid}/export?format=bind")
    assert exp_bind.status_code == 200
    assert "$ORIGIN bindtest.io." in exp_bind.text
    assert "203.0.113.5" in exp_bind.text

    exp_json = client.get(f"/api/v1/hosted-zones/{zid}/export?format=json")
    assert exp_json.status_code == 200
    assert exp_json.json()["hosted_zone"]["domain_name"] == "bindtest.io"


def test_wildcard_apex_cname_and_default_protection(client: TestClient):
    zone = client.post(
        "/api/v1/hosted-zones",
        json={"domain_name": "edge-cases.dev", "zone_type": "Public"},
    ).json()
    zid = zone["id"]

    # Wildcard record creation
    wildcard = client.post(
        f"/api/v1/hosted-zones/{zid}/records",
        json={"name": "*.api", "record_type": "A", "ttl": 300, "values": ["198.51.100.10"]},
    )
    assert wildcard.status_code == 201
    assert wildcard.json()["name"] == "*.api.edge-cases.dev"

    # Apex non-alias CNAME -> 422
    apex_cname = client.post(
        f"/api/v1/hosted-zones/{zid}/records",
        json={"name": "@", "record_type": "CNAME", "ttl": 300, "values": ["target.example.com"]},
    )
    assert apex_cname.status_code == 422

    # Default NS & SOA records cannot be deleted individually -> 400
    recs = client.get(f"/api/v1/hosted-zones/{zid}/records").json()["items"]
    for rec in recs:
        if rec["is_default"]:
            del_default = client.delete(f"/api/v1/hosted-zones/{zid}/records/{rec['id']}")
            assert del_default.status_code == 400


def test_cname_exclusivity_on_update_and_pagination(client: TestClient):
    zone = client.post(
        "/api/v1/hosted-zones",
        json={"domain_name": "cname-check.io", "zone_type": "Public"},
    ).json()
    zid = zone["id"]

    a_rec = client.post(
        f"/api/v1/hosted-zones/{zid}/records",
        json={"name": "app", "record_type": "A", "ttl": 300, "values": ["192.0.2.50"]},
    ).json()
    txt_rec = client.post(
        f"/api/v1/hosted-zones/{zid}/records",
        json={"name": "app", "record_type": "TXT", "ttl": 300, "values": ["v=1"]},
    ).json()

    # Updating A -> CNAME at 'app' where TXT exists must return 409
    conflict_patch = client.patch(
        f"/api/v1/hosted-zones/{zid}/records/{a_rec['id']}",
        json={"record_type": "CNAME", "values": ["edge.cname-check.io"]},
    )
    assert conflict_patch.status_code == 409

    # Deleting TXT allows updating A -> CNAME cleanly
    assert client.delete(f"/api/v1/hosted-zones/{zid}/records/{txt_rec['id']}").status_code == 204
    ok_patch = client.patch(
        f"/api/v1/hosted-zones/{zid}/records/{a_rec['id']}",
        json={"record_type": "CNAME", "values": ["edge.cname-check.io"]},
    )
    assert ok_patch.status_code == 200
    assert ok_patch.json()["record_type"] == "CNAME"

    # Pagination boundary check on hosted zones
    paged = client.get("/api/v1/hosted-zones?page=1&page_size=2").json()
    assert len(paged["items"]) == 2
    assert paged["total_pages"] >= 2
