# Amazon Route 53 Clone (AWS Management Console UI)

A production-clean **AWS Route 53 Clone** built with **FastAPI + SQLite** (`backend/`) and **Next.js + TypeScript + Tailwind CSS** (`frontend/`). Designed to recreate the look, feel, and Cloudscape-inspired workflow of the AWS Management Console rather than a generic CRUD app.

> **Quick Links:** [Live Demo](#live-demo) · [Local Setup Instructions](#local-setup-instructions) · [Architecture Overview](#architecture-overview) · [API Overview](#api-overview)

## Live Demo
- **Frontend App:** https://aws-router53-clone.vercel.app/
- **Backend API Docs (Swagger):** https://aws-router53-clone.onrender.com/docs
- **Demo Credentials:** Account ID `4829-1039-5821` | IAM User `karanveer-admin` (or use **1-Click Demo Sign-In**)

---

## Features & Console Experience

### 1. Authentic AWS Route 53 Console Shell
- **Top AWS Header (`#0f141a` / `#161e2d`):** AWS-style cube mark, Services switcher, global search bar jumping directly to hosted zones or console sections, **Global** scope indicator, mocked AWS account/IAM menu (`Karanveer Singh Bhangal | 4829-1039-5821`), Dark Mode toggle, and Sign-Out action.
- **Collapsible Navigation Rail & Breadcrumbs:**
  - `Dashboard` — Service overview & Coming Soon placeholder
  - `DNS management` → `Hosted zones` (active workspace), `Traffic policies` (Coming Soon), `Health checks` (Coming Soon)
  - `Resolver` → `Resolver` (Coming Soon), `Profiles` (Coming Soon)
- **Cloudscape Light & Dark Themes:** Crisp light surfaces by default with full Dark Mode support (`#0f141a` / `#16202c` surfaces, `#0972d3` / `#539fe5` links, `#ec7211` / `#ff9900` primary actions) and dismissible flash notifications.

### 2. Mocked AWS Authentication & Dependencies
- **Sign-In Flow:** Supports **IAM user**, **Root user**, and **1-Click Demo Sign-In** for reviewers, persisted in `localStorage`.
- **Mocked AWS Context:** Simulated AWS Account (`4829-1039-5821`), IAM Policy (`AmazonRoute53FullAccess`), AWS Organizations (`o-8f3k92x1m0`), Billing estimate, and Service Quotas served from `/api/v1/aws/context`.

### 3. Hosted Zones CRUD
- **Create Hosted Zone:** Normalizes domain names (e.g., `Example.COM.` → `example.com`), generates AWS-style IDs (`Z` + 13 uppercase alphanumeric characters), supports `Public` and `Private` (with mocked VPC ID & region), and automatically provisions default `NS` (4 AWS nameservers) and `SOA` records in SQLite.
- **View, Search, Sort & Paginate:** Search by domain, Zone ID, or comment; filter by `Public` / `Private`; sort by name, type, record count, or ID; paginate cleanly.
- **Edit & Cascade Delete:** Edit type/comment via modal; delete via explicit confirmation modal requiring `delete` or the domain name, cascading record deletion in SQLite.

### 4. DNS Records CRUD (All 9 Record Types)
Inside `/route53/hosted-zones/[zoneId]`:
- Collapsible **Hosted zone details** summary card (Zone ID copy, domain, type, record count, comment, created timestamp, VPC info).
- Live search by record name or value, record type filter (`ALL`, `A`, `AAAA`, `CNAME`, `TXT`, `MX`, `NS`, `PTR`, `SRV`, `CAA`, `SOA`), and pagination.
- **Dynamic Field Guidance & Validation:**
  - `A`: IPv4 address validation
  - `AAAA`: IPv6 address validation
  - `CNAME`: Single target hostname (disallowed at apex `@` unless Alias is enabled; CNAME exclusivity enforced)
  - `TXT`: Descriptive / SPF / DKIM / DMARC strings
  - `MX`: `<priority> <hostname>`
  - `NS` / `PTR`: Valid hostname validation
  - `SRV`: `<priority> <weight> <port> <target>`
  - `CAA`: `<flags> <issue|issuewild|iodef> "<value>"`
- Supports apex (`@` or blank), relative subdomain prefixes (`www` → `www.example.com`), multi-value records (newline-separated), `Simple` routing policy, `Alias` toggle, and TTL (`60`–`86400`, default `300`).

### 5. Bonus Productivity Features
- **Bulk Operations:** Multi-select checkboxes for bulk delete (zones & records, protecting default apex `NS`/`SOA` records) and bulk TTL updates.
- **BIND Zone Import:** Paste or upload `.zone` / `.txt` BIND snippets (`$ORIGIN`, `$TTL`, multi-record grouping, optional overwrite).
- **Zone Export:** Preview, copy, or download any hosted zone as standard **BIND zone** text or **JSON**.
- **Keyboard Shortcuts:** `Alt+S` focuses the global AWS search bar, `/` focuses the table search filter, `n` opens Create Hosted Zone / Create Record (when not typing in an input), and `Esc` closes modals.
- **Cloudscape Info Drawer:** Click `Info` in the breadcrumb bar to view Route 53 guidance, mocked Service Quotas, and keyboard shortcuts.

---

## Architecture Overview

```text
aws_router53__clone/
├── backend/
│   ├── app/
│   │   ├── routers/         # Modular APIRouters (auth.py, hosted_zones.py, records.py)
│   │   ├── config.py        # Env config (ROUTE53_DB_PATH, ALLOWED_ORIGINS)
│   │   ├── database.py      # SQLite schema, WAL init, FK pragma, connection ctx
│   │   ├── main.py          # FastAPI app, lifespan, CORS, error handling, /health
│   │   ├── repository.py    # Hosted zones & DNS records SQLite repository
│   │   ├── schemas.py       # Pydantic v2 request/response models
│   │   ├── seed.py          # Startup seed data (if DB is empty)
│   │   └── validators.py    # DNS validation, normalization, BIND parser/exporter
│   ├── tests/
│   │   └── test_api.py      # Pytest integration tests (7/7 passing)
│   ├── .env.example
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── app/             # Next.js App Router (/route53/* workspace, /login, redirects)
    │   ├── components/      # ConsoleShell, DashboardClient, HostedZonesClient, ZoneDetailClient,
    │   │                    # RecordDrawer, CloudscapeSelect, ConfirmDeleteModal, ShortcutsModal
    │   ├── context/         # Auth session, dark mode, sidebar, flash notifications
    │   ├── lib/             # Typed API client & record validation guidance
    │   └── types/           # TypeScript interfaces
    ├── .env.example
    └── package.json
```

---

## Database Schema (SQLite)

WAL mode (`PRAGMA journal_mode = WAL;`) is initialized at database startup in `init_db()`, and foreign keys (`PRAGMA foreign_keys = ON;`) are enforced on every SQLite connection.

- **`hosted_zones`**
  - `id` (`TEXT PRIMARY KEY`): AWS-style ID (`Z` + 13 uppercase alphanumeric chars)
  - `domain_name` (`TEXT NOT NULL UNIQUE`): Normalized lowercase domain
  - `zone_type` (`TEXT NOT NULL CHECK (zone_type IN ('Public', 'Private'))`)
  - `comment` (`TEXT NOT NULL DEFAULT ''`)
  - `vpc_id`, `vpc_region` (`TEXT`, populated for Private zones)
  - `caller_reference`, `created_at`, `updated_at` (`TEXT NOT NULL`)

- **`dns_records`**
  - `id` (`INTEGER PRIMARY KEY AUTOINCREMENT`)
  - `zone_id` (`TEXT NOT NULL REFERENCES hosted_zones(id) ON DELETE CASCADE`)
  - `name` (`TEXT NOT NULL`): Normalized FQDN
  - `record_type` (`TEXT NOT NULL CHECK (record_type IN ('A','AAAA','CNAME','TXT','MX','NS','PTR','SRV','CAA','SOA'))`)
  - `ttl` (`INTEGER NOT NULL DEFAULT 300 CHECK (ttl >= 60 AND ttl <= 86400)`)
  - `values_json` (`TEXT NOT NULL`): JSON array of record values
  - `routing_policy` (`TEXT NOT NULL DEFAULT 'Simple'`)
  - `is_alias` (`INTEGER NOT NULL DEFAULT 0`), `alias_target` (`TEXT`)
  - `created_at`, `updated_at` (`TEXT NOT NULL`)
  - `UNIQUE (zone_id, name, record_type)`

---

## API Overview

Interactive OpenAPI documentation is available at `http://localhost:8000/docs`.

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Health check + SQLite table counts |
| `POST` | `/api/v1/auth/login` | Mocked AWS Sign-In (`root`, `iam`, `demo`) |
| `GET` | `/api/v1/aws/context` | Mocked AWS Account, IAM, Organizations, Billing, Quotas |
| `GET` | `/api/v1/hosted-zones` | List hosted zones (search, type filter, sort, pagination) |
| `POST` | `/api/v1/hosted-zones` | Create hosted zone + auto-provision `NS` (4) and `SOA` |
| `GET` | `/api/v1/hosted-zones/{zone_id}` | Get hosted zone details |
| `PATCH` | `/api/v1/hosted-zones/{zone_id}` | Update zone type, VPC, or comment |
| `DELETE` | `/api/v1/hosted-zones/{zone_id}` | Delete zone and cascade DNS records |
| `POST` | `/api/v1/hosted-zones/bulk-delete` | Bulk delete hosted zones |
| `GET` | `/api/v1/hosted-zones/{zone_id}/records` | List DNS records (search, type filter, pagination) |
| `POST` | `/api/v1/hosted-zones/{zone_id}/records` | Create DNS record with type validation |
| `PATCH` | `/api/v1/hosted-zones/{zone_id}/records/{record_id}` | Update DNS record |
| `DELETE` | `/api/v1/hosted-zones/{zone_id}/records/{record_id}` | Delete non-default DNS record |
| `POST` | `/api/v1/hosted-zones/{zone_id}/records/bulk-delete` | Bulk delete non-default DNS records |
| `POST` | `/api/v1/hosted-zones/{zone_id}/records/bulk-ttl` | Bulk update TTL for selected records |
| `POST` | `/api/v1/hosted-zones/{zone_id}/import-bind` | Parse & import BIND zone records |
| `GET` | `/api/v1/hosted-zones/{zone_id}/export?format=bind\|json` | Export zone as BIND or JSON |

Error codes returned consistently: `400` (invalid operation such as deleting default NS/SOA), `404` (missing zone/record), `409` (duplicate zone/record or CNAME conflict), `422` (Pydantic / DNS syntax validation error).

---

## Local Setup Instructions

### 1. Backend (FastAPI + SQLite)
```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
On first startup, SQLite initializes `backend/data/route53.db` and seeds sample hosted zones (`acme-cloud.io`, `internal.acme-cloud.local`, `bhangal.dev`, `nova-payments.com`) if the database is empty.

Run backend tests:
```bash
cd backend
pytest -v
```

### 2. Frontend (Next.js + TypeScript + Tailwind CSS)
```bash
cd frontend
cp .env.example .env.local   # Optional; defaults to http://localhost:8000
npm install
npm run dev
```
Open `http://localhost:3000` and click **1-Click Demo Sign-In** (or sign in via IAM / Root user mode).

---

## Deployment Notes

### Why FastAPI + SQLite Needs Persistent Disk Storage
SQLite stores the entire relational database as a local file (`ROUTE53_DB_PATH`). If deployed onto **stateless serverless functions** (e.g., AWS Lambda or Vercel Serverless Functions), each cold start or container recycle resets the ephemeral filesystem, causing data loss and preventing concurrent writes across invocations.

For production deployment:
1. **Backend on Render (Web Service + Persistent Disk) — Recommended:**
   - Attach a Render Persistent Disk mounted at `/var/data`.
   - Set environment variables:
     - `ROUTE53_DB_PATH=/var/data/route53.db`
     - `ALLOWED_ORIGINS=https://aws-router53-clone.vercel.app`
   - Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - Health Check Path: `/health`
2. **Frontend on Vercel:**
   - Root Directory: `frontend`
   - Set environment variable:
     - `NEXT_PUBLIC_API_URL=https://aws-router53-clone.onrender.com`
   - Vercel builds and serves the Next.js App Router frontend with zero server state.
