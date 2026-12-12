"""Mocked AWS IAM authentication and console context routes."""

import secrets
from fastapi import APIRouter

from app.repository import get_db_counts
from app.schemas import (
    AWSConsoleContextResponse,
    AuthLoginRequest,
    AuthSessionResponse,
)

router = APIRouter(prefix="/api/v1", tags=["Auth (Mocked AWS)"])


@router.post("/auth/login", response_model=AuthSessionResponse)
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


@router.get("/aws/context", response_model=AWSConsoleContextResponse)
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
