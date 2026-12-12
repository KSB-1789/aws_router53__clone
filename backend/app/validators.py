"""DNS domain, record validation, normalization, and BIND zone parser/exporter."""

import ipaddress
import re
import shlex
from typing import Dict, List, Literal, Tuple

RecordType = Literal["A", "AAAA", "CNAME", "TXT", "MX", "NS", "PTR", "SRV", "CAA"]
VALID_RECORD_TYPES: Tuple[str, ...] = (
    "A",
    "AAAA",
    "CNAME",
    "TXT",
    "MX",
    "NS",
    "PTR",
    "SRV",
    "CAA",
)

DOMAIN_LABEL_RE = re.compile(r"^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$")
RECORD_LABEL_RE = re.compile(r"^(?:\*|[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?)$")
BIND_LINE_RE = re.compile(
    r"^(?P<name>\S+)\s+(?:(?P<ttl>\d+)\s+)?(?:IN\s+)?(?P<rtype>[A-Za-z]+)\s+(?P<value>.+)$",
    re.IGNORECASE,
)


def normalize_domain_name(raw: str) -> str:
    """Normalize and validate a hosted zone domain name."""
    cleaned = raw.strip().rstrip(".").lower()
    if not cleaned:
        raise ValueError("Domain name cannot be empty.")
    if len(cleaned) > 253:
        raise ValueError("Domain name must not exceed 253 characters.")
    labels = cleaned.split(".")
    if len(labels) < 2:
        raise ValueError("Domain name must contain at least two labels (e.g., example.com).")
    for label in labels:
        if not DOMAIN_LABEL_RE.match(label):
            raise ValueError(
                f"Invalid domain label '{label}'. Use lowercase letters, digits, and hyphens."
            )
    return cleaned


def is_valid_hostname(raw: str, allow_wildcard: bool = False) -> bool:
    """Check whether a hostname string is syntactically valid."""
    cleaned = raw.strip().rstrip(".").lower()
    if not cleaned or len(cleaned) > 253:
        return False
    labels = cleaned.split(".")
    for idx, label in enumerate(labels):
        if allow_wildcard and idx == 0 and label == "*":
            continue
        if not RECORD_LABEL_RE.match(label):
            return False
    return True


def normalize_record_name(raw_name: str, zone_domain: str) -> str:
    """Normalize a record name relative to the hosted zone domain."""
    zone = zone_domain.strip().rstrip(".").lower()
    cleaned = raw_name.strip().lower()
    if cleaned in ("", "@"):
        return zone
    cleaned = cleaned.rstrip(".")
    if cleaned == zone:
        return zone
    if cleaned.endswith(f".{zone}"):
        prefix = cleaned[: -(len(zone) + 1)]
        full = cleaned
    else:
        prefix = cleaned
        full = f"{cleaned}.{zone}"

    if len(full) > 253:
        raise ValueError("Full record name must not exceed 253 characters.")

    for idx, label in enumerate(prefix.split(".")):
        if idx == 0 and label == "*":
            continue
        if not RECORD_LABEL_RE.match(label):
            raise ValueError(
                f"Invalid record label '{label}' in '{full}'. "
                "Use alphanumeric characters, hyphens, underscores, or a leading '*'."
            )
    return full


def _validate_single_value(record_type: str, value: str) -> str:
    """Validate and normalize a single record value for the given DNS record type."""
    val = value.strip()
    if not val:
        raise ValueError("Record value cannot contain empty lines.")

    if record_type == "A":
        try:
            ip = ipaddress.IPv4Address(val)
        except ipaddress.AddressValueError as exc:
            raise ValueError(f"Invalid IPv4 address for A record: '{val}'.") from exc
        return str(ip)

    if record_type == "AAAA":
        try:
            ip = ipaddress.IPv6Address(val)
        except ipaddress.AddressValueError as exc:
            raise ValueError(f"Invalid IPv6 address for AAAA record: '{val}'.") from exc
        return str(ip)

    if record_type in ("CNAME", "NS", "PTR"):
        cleaned_host = val.rstrip(".").lower()
        if not is_valid_hostname(cleaned_host):
            raise ValueError(f"Invalid hostname for {record_type} record: '{val}'.")
        return cleaned_host

    if record_type == "TXT":
        if len(val) > 4096:
            raise ValueError("TXT record value cannot exceed 4096 characters.")
        return val

    if record_type == "MX":
        parts = val.split()
        if len(parts) != 2:
            raise ValueError(
                f"Invalid MX value '{val}'. Expected format: '<priority> <hostname>' (e.g., '10 mail.example.com')."
            )
        prio_str, host = parts
        try:
            prio = int(prio_str)
        except ValueError as exc:
            raise ValueError(f"MX priority must be an integer: '{prio_str}'.") from exc
        if not (0 <= prio <= 65535):
            raise ValueError("MX priority must be between 0 and 65535.")
        cleaned_host = host.rstrip(".").lower()
        if not is_valid_hostname(cleaned_host):
            raise ValueError(f"Invalid MX mail server hostname: '{host}'.")
        return f"{prio} {cleaned_host}"

    if record_type == "SRV":
        parts = val.split()
        if len(parts) != 4:
            raise ValueError(
                f"Invalid SRV value '{val}'. Expected format: '<priority> <weight> <port> <target>'."
            )
        prio_s, weight_s, port_s, target = parts
        try:
            prio, weight, port = int(prio_s), int(weight_s), int(port_s)
        except ValueError as exc:
            raise ValueError("SRV priority, weight, and port must be integers.") from exc
        for num, label in ((prio, "priority"), (weight, "weight"), (port, "port")):
            if not (0 <= num <= 65535):
                raise ValueError(f"SRV {label} must be between 0 and 65535.")
        cleaned_target = target.rstrip(".").lower()
        if cleaned_target != "" and not is_valid_hostname(cleaned_target):
            raise ValueError(f"Invalid SRV target hostname: '{target}'.")
        return f"{prio} {weight} {port} {cleaned_target or '.'}"

    if record_type == "CAA":
        parts = val.split(None, 2)
        if len(parts) != 3:
            raise ValueError(
                f"Invalid CAA value '{val}'. Expected format: '<flags> <tag> <value>' (e.g., '0 issue \"letsencrypt.org\"')."
            )
        flags_s, tag, caa_val = parts
        try:
            flags = int(flags_s)
        except ValueError as exc:
            raise ValueError(f"CAA flags must be an integer: '{flags_s}'.") from exc
        if not (0 <= flags <= 255):
            raise ValueError("CAA flags must be between 0 and 255.")
        tag_lower = tag.lower()
        if tag_lower not in ("issue", "issuewild", "iodef"):
            raise ValueError("CAA tag must be one of: issue, issuewild, iodef.")
        stripped_caa_val = caa_val.strip().strip('"').strip("'")
        if not stripped_caa_val:
            raise ValueError("CAA value cannot be empty.")
        return f'{flags} {tag_lower} "{stripped_caa_val}"'

    raise ValueError(f"Unsupported DNS record type: '{record_type}'.")


def validate_record_values(
    record_type: str,
    values: List[str],
    is_alias: bool = False,
    alias_target: str | None = None,
) -> List[str]:
    """Validate all values for a DNS record set."""
    if is_alias:
        target = (alias_target or (values[0] if values else "")).strip().rstrip(".").lower()
        if not target or not is_valid_hostname(target):
            raise ValueError("Alias records require a valid target DNS hostname.")
        return [target]

    cleaned = [v.strip() for v in values if v.strip()]
    if not cleaned:
        raise ValueError("At least one record value is required.")

    if record_type == "CNAME" and len(cleaned) > 1:
        raise ValueError("CNAME records can only contain a single target hostname.")

    validated = [_validate_single_value(record_type, item) for item in cleaned]
    # Preserve insertion order while deduplicating identical entries
    deduped: List[str] = []
    for item in validated:
        if item not in deduped:
            deduped.append(item)
    return deduped


def parse_bind_zone(zone_text: str, zone_domain: str) -> Tuple[List[Dict], List[str]]:
    """Parse a BIND zone snippet into grouped record dictionaries and warnings."""
    default_ttl = 300
    origin = zone_domain.strip().rstrip(".").lower()
    grouped: Dict[Tuple[str, str], Dict] = {}
    warnings: List[str] = []

    for line_no, raw_line in enumerate(zone_text.splitlines(), start=1):
        # Strip inline comments unless inside quotes
        line = _strip_bind_comment(raw_line).strip()
        if not line:
            continue

        upper_line = line.upper()
        if upper_line.startswith("$TTL"):
            parts = line.split()
            if len(parts) >= 2 and parts[1].isdigit():
                default_ttl = max(60, min(86400, int(parts[1])))
            continue
        if upper_line.startswith("$ORIGIN"):
            parts = line.split()
            if len(parts) >= 2:
                candidate = parts[1].strip().rstrip(".").lower()
                if candidate == zone_domain or candidate.endswith(f".{zone_domain}"):
                    origin = candidate
                else:
                    warnings.append(
                        f"Line {line_no}: $ORIGIN '{parts[1]}' outside '{zone_domain}', keeping '{origin}'."
                    )
            continue

        match = BIND_LINE_RE.match(line)
        if not match:
            warnings.append(f"Line {line_no}: Could not parse '{line}'.")
            continue

        raw_name = match.group("name")
        ttl = int(match.group("ttl")) if match.group("ttl") else default_ttl
        ttl = max(60, min(86400, ttl))
        rtype = match.group("rtype").upper()
        raw_value = match.group("value").strip()

        if rtype == "SOA":
            warnings.append(f"Line {line_no}: Skipped SOA record (managed automatically).")
            continue
        if rtype not in VALID_RECORD_TYPES:
            warnings.append(f"Line {line_no}: Unsupported record type '{rtype}'.")
            continue

        try:
            if raw_name == "@":
                fqdn = origin
            elif raw_name.endswith("."):
                fqdn = normalize_record_name(raw_name, zone_domain)
            else:
                candidate = origin if raw_name == "@" else f"{raw_name}.{origin}"
                fqdn = normalize_record_name(candidate, zone_domain)
        except ValueError as exc:
            warnings.append(f"Line {line_no}: {exc}")
            continue

        if rtype == "TXT":
            try:
                tokens = shlex.split(raw_value)
                raw_value = "".join(tokens) if tokens else raw_value
            except ValueError:
                raw_value = raw_value.strip('"')

        try:
            validated = validate_record_values(rtype, [raw_value])
        except ValueError as exc:
            warnings.append(f"Line {line_no}: {exc}")
            continue

        key = (fqdn, rtype)
        if key not in grouped:
            grouped[key] = {
                "name": fqdn,
                "record_type": rtype,
                "ttl": ttl,
                "values": validated,
                "routing_policy": "Simple",
                "is_alias": False,
                "alias_target": None,
            }
        else:
            existing_vals = grouped[key]["values"]
            for v in validated:
                if v not in existing_vals:
                    existing_vals.append(v)

    return list(grouped.values()), warnings


def _strip_bind_comment(line: str) -> str:
    in_quotes = False
    escaped = False
    for idx, ch in enumerate(line):
        if escaped:
            escaped = False
            continue
        if ch == "\\":
            escaped = True
            continue
        if ch == '"':
            in_quotes = not in_quotes
        elif ch == ";" and not in_quotes:
            return line[:idx]
    return line


def export_bind_zone(zone_domain: str, records: List[Dict]) -> str:
    """Render hosted zone records as a BIND-compatible zone file."""
    lines = [
        f"; AWS Route 53 Clone Export for {zone_domain}",
        f"$ORIGIN {zone_domain}.",
        "$TTL 300",
        "",
    ]
    for rec in records:
        name_fqdn = f"{rec['name']}."
        ttl = rec["ttl"]
        rtype = rec["record_type"]
        for val in rec["values"]:
            formatted_val = val
            if rtype == "TXT":
                escaped = val.replace('"', '\\"')
                formatted_val = f'"{escaped}"'
            elif rtype in ("CNAME", "NS", "PTR") and not val.endswith("."):
                formatted_val = f"{val}."
            elif rtype == "MX":
                parts = val.split(None, 1)
                if len(parts) == 2 and not parts[1].endswith("."):
                    formatted_val = f"{parts[0]} {parts[1]}."
            elif rtype == "SRV":
                parts = val.split(None, 3)
                if len(parts) == 4 and parts[3] != "." and not parts[3].endswith("."):
                    formatted_val = f"{parts[0]} {parts[1]} {parts[2]} {parts[3]}."
            elif rtype == "SOA":
                formatted_val = val
            lines.append(f"{name_fqdn:<32} {ttl:<6} IN {rtype:<6} {formatted_val}")
    return "\n".join(lines) + "\n"
