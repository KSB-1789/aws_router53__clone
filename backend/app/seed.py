"""Startup seed data for AWS Route 53 Clone when SQLite database is empty."""

from typing import Optional

from app.repository import create_dns_record, create_hosted_zone, get_db_counts


def seed_database_if_empty(db_path: Optional[str] = None) -> bool:
    """Populate realistic AWS Route 53 hosted zones and DNS records if DB is empty."""
    zones_count, _ = get_db_counts(db_path=db_path)
    if zones_count > 0:
        return False

    # 1. Primary production public zone with all 9 record types represented
    prod = create_hosted_zone(
        domain_name="acme-cloud.io",
        zone_type="Public",
        comment="Primary production SaaS edge and mail routing zone",
        db_path=db_path,
    )
    prod_id = prod["id"]
    create_dns_record(
        prod_id,
        "@",
        "A",
        ttl=300,
        values=["52.94.236.248", "54.239.28.85"],
        db_path=db_path,
    )
    create_dns_record(
        prod_id,
        "@",
        "AAAA",
        ttl=300,
        values=["2600:1f18:200d:fb00::1"],
        db_path=db_path,
    )
    create_dns_record(
        prod_id,
        "www",
        "CNAME",
        ttl=300,
        values=["d111111abcdef8.cloudfront.net"],
        is_alias=True,
        alias_target="d111111abcdef8.cloudfront.net",
        db_path=db_path,
    )
    create_dns_record(
        prod_id,
        "api",
        "A",
        ttl=60,
        values=["3.214.118.42"],
        db_path=db_path,
    )
    create_dns_record(
        prod_id,
        "cdn",
        "CNAME",
        ttl=600,
        values=["edge-global.acme-cloud.io"],
        db_path=db_path,
    )
    create_dns_record(
        prod_id,
        "@",
        "MX",
        ttl=3600,
        values=["10 inbound-smtp.us-east-1.amazonaws.com", "20 mail-backup.acme-cloud.io"],
        db_path=db_path,
    )
    create_dns_record(
        prod_id,
        "@",
        "TXT",
        ttl=300,
        values=[
            "v=spf1 include:amazonses.com ~all",
            "aws-route53-verification=7c9f2a1d88b0",
        ],
        db_path=db_path,
    )
    create_dns_record(
        prod_id,
        "_dmarc",
        "TXT",
        ttl=3600,
        values=["v=DMARC1; p=quarantine; rua=mailto:dmarc@acme-cloud.io"],
        db_path=db_path,
    )
    create_dns_record(
        prod_id,
        "_sip._tcp",
        "SRV",
        ttl=300,
        values=["10 5 5060 sip1.acme-cloud.io", "20 5 5060 sip2.acme-cloud.io"],
        db_path=db_path,
    )
    create_dns_record(
        prod_id,
        "@",
        "CAA",
        ttl=86400,
        values=['0 issue "amazon.com"', '0 issuewild "letsencrypt.org"'],
        db_path=db_path,
    )
    create_dns_record(
        prod_id,
        "248.236.94.52",
        "PTR",
        ttl=3600,
        values=["edge-1.acme-cloud.io"],
        db_path=db_path,
    )

    # 2. Private VPC zone
    priv = create_hosted_zone(
        domain_name="internal.acme-cloud.local",
        zone_type="Private",
        comment="Private service discovery for us-east-1 production VPC",
        vpc_id="vpc-0a91f3e2c84d12b09",
        vpc_region="us-east-1",
        db_path=db_path,
    )
    create_dns_record(
        priv["id"],
        "postgres-primary",
        "A",
        ttl=60,
        values=["10.20.4.18"],
        db_path=db_path,
    )
    create_dns_record(
        priv["id"],
        "redis-cluster",
        "CNAME",
        ttl=60,
        values=["master.acme-cache.use1.cache.amazonaws.com"],
        db_path=db_path,
    )
    create_dns_record(
        priv["id"],
        "kafka-01",
        "A",
        ttl=60,
        values=["10.20.8.41"],
        db_path=db_path,
    )

    # 3. Developer portfolio zone
    dev_zone = create_hosted_zone(
        domain_name="bhangal.dev",
        zone_type="Public",
        comment="Personal engineering blog, portfolio, and staging previews",
        db_path=db_path,
    )
    create_dns_record(
        dev_zone["id"],
        "@",
        "A",
        ttl=300,
        values=["76.76.21.21"],
        db_path=db_path,
    )
    create_dns_record(
        dev_zone["id"],
        "app",
        "CNAME",
        ttl=300,
        values=["cname.vercel-dns.com"],
        db_path=db_path,
    )
    create_dns_record(
        dev_zone["id"],
        "status",
        "A",
        ttl=120,
        values=["18.205.42.99"],
        db_path=db_path,
    )

    # 4. API Gateway zone
    api_zone = create_hosted_zone(
        domain_name="nova-payments.com",
        zone_type="Public",
        comment="Payment gateway public endpoints and webhook verification",
        db_path=db_path,
    )
    create_dns_record(
        api_zone["id"],
        "checkout",
        "A",
        ttl=60,
        values=["13.226.44.12", "13.226.44.89"],
        db_path=db_path,
    )
    create_dns_record(
        api_zone["id"],
        "@",
        "CAA",
        ttl=3600,
        values=['0 issue "digicert.com"'],
        db_path=db_path,
    )

    return True
