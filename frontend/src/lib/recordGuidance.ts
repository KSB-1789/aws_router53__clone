import type { CreatableRecordType } from "@/types/route53";

export interface RecordTypeGuide {
  label: string;
  summary: string;
  formatHint: string;
  placeholder: string;
  supportsMultiple: boolean;
  exampleName: string;
}

export const CREATABLE_RECORD_TYPES: CreatableRecordType[] = [
  "A",
  "AAAA",
  "CNAME",
  "TXT",
  "MX",
  "NS",
  "PTR",
  "SRV",
  "CAA",
];

export const RECORD_TYPE_GUIDES: Record<CreatableRecordType, RecordTypeGuide> = {
  A: {
    label: "A – Routes traffic to an IPv4 address and some AWS resources",
    summary: "Maps a domain or subdomain to one or more IPv4 addresses.",
    formatHint: "Enter IPv4 addresses on separate lines. Example: 192.0.2.1",
    placeholder: "192.0.2.1\n192.0.2.2",
    supportsMultiple: true,
    exampleName: "api",
  },
  AAAA: {
    label: "AAAA – Routes traffic to an IPv6 address and some AWS resources",
    summary: "Maps a domain or subdomain to one or more IPv6 addresses.",
    formatHint: "Enter one IPv6 address per line (e.g., 2001:0db8:85a3::8a2e:0370:7334).",
    placeholder: "2600:1f18:200d:fb00::1",
    supportsMultiple: true,
    exampleName: "ipv6",
  },
  CNAME: {
    label: "CNAME – Routes traffic to another domain name and to some AWS resources",
    summary:
      "Maps a subdomain to another canonical hostname. Cannot be used at zone apex (@) unless Alias is enabled.",
    formatHint: "Enter a single target hostname (e.g., d111111abcdef8.cloudfront.net).",
    placeholder: "edge.example.com",
    supportsMultiple: false,
    exampleName: "www",
  },
  TXT: {
    label: "TXT – Used to verify domain ownership and SPF/DKIM/DMARC records",
    summary: "Holds arbitrary descriptive or verification text strings.",
    formatHint: "Enter one text value per line (e.g., v=spf1 include:amazonses.com ~all).",
    placeholder: "v=spf1 include:amazonses.com ~all\ngoogle-site-verification=abc123",
    supportsMultiple: true,
    exampleName: "_dmarc",
  },
  MX: {
    label: "MX – Specifies mail servers for receiving email",
    summary: "Routes email using priority and mail server hostname pairs.",
    formatHint: "Format: <priority> <hostname> per line (lower priority value is preferred).",
    placeholder: "10 inbound-smtp.us-east-1.amazonaws.com\n20 mail-backup.example.com",
    supportsMultiple: true,
    exampleName: "@",
  },
  NS: {
    label: "NS – Name servers for the hosted zone or delegated subdomain",
    summary: "Delegates DNS resolution for a subdomain to external name servers.",
    formatHint: "Enter one authoritative name server hostname per line.",
    placeholder: "ns1.provider.net\nns2.provider.net",
    supportsMultiple: true,
    exampleName: "sub",
  },
  PTR: {
    label: "PTR – Maps an IP address to a domain name (reverse DNS)",
    summary: "Provides reverse DNS hostname mapping.",
    formatHint: "Enter one canonical target hostname per line.",
    placeholder: "host-1.example.com",
    supportsMultiple: true,
    exampleName: "10.2.0.192",
  },
  SRV: {
    label: "SRV – Service locator specifying host and port for services",
    summary: "Defines hostname and port locations for services like SIP or XMPP.",
    formatHint: "Format: <priority> <weight> <port> <target> per line.",
    placeholder: "10 5 5060 sip1.example.com",
    supportsMultiple: true,
    exampleName: "_sip._tcp",
  },
  CAA: {
    label: "CAA – Specifies certificate authorities allowed to issue SSL/TLS certs",
    summary: "Restricts which CAs can issue certificates for your domain.",
    formatHint: 'Format: <flags> <tag> "<value>" where tag is issue, issuewild, or iodef.',
    placeholder: '0 issue "amazon.com"\n0 issuewild "letsencrypt.org"',
    supportsMultiple: true,
    exampleName: "@",
  },
};

export function validateRecordValuesClient(
  type: CreatableRecordType,
  rawText: string,
  isAlias: boolean,
  aliasTarget: string
): string | null {
  if (isAlias) {
    if (!aliasTarget.trim()) {
      return "Alias target DNS hostname is required when Alias is enabled.";
    }
    return null;
  }

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return "Enter at least one value.";
  }
  if (type === "CNAME" && lines.length > 1) {
    return "CNAME records accept only a single target hostname.";
  }

  for (const line of lines) {
    if (type === "A") {
      const ipv4 =
        /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
      if (!ipv4.test(line)) {
        return `Invalid IPv4 address: "${line}"`;
      }
    } else if (type === "AAAA") {
      if (!line.includes(":")) {
        return `Invalid IPv6 address: "${line}"`;
      }
    } else if (type === "MX") {
      const parts = line.split(/\s+/);
      if (parts.length !== 2 || !/^\d+$/.test(parts[0])) {
        return `MX value "${line}" must use format "<priority> <hostname>".`;
      }
    } else if (type === "SRV") {
      const parts = line.split(/\s+/);
      if (
        parts.length !== 4 ||
        !/^\d+$/.test(parts[0]) ||
        !/^\d+$/.test(parts[1]) ||
        !/^\d+$/.test(parts[2])
      ) {
        return `SRV value "${line}" must use format "<priority> <weight> <port> <target>".`;
      }
    } else if (type === "CAA") {
      const parts = line.split(/\s+/);
      if (
        parts.length < 3 ||
        !/^\d+$/.test(parts[0]) ||
        !["issue", "issuewild", "iodef"].includes(parts[1].toLowerCase())
      ) {
        return `CAA value "${line}" must use format "<flags> <issue|issuewild|iodef> <value>".`;
      }
    }
  }
  return null;
}
