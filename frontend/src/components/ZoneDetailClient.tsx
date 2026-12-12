"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  Download,
  Edit3,
  FileCode2,
  Globe,
  Info,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import {
  CREATABLE_RECORD_TYPES,
  RECORD_TYPE_GUIDES,
  validateRecordValuesClient,
} from "@/lib/recordGuidance";
import { useConsole } from "@/context/ConsoleContext";
import { ConsoleShell } from "@/components/ConsoleShell";
import { Modal } from "@/components/Modal";
import type {
  CreatableRecordType,
  DNSRecord,
  HostedZone,
  ZoneType,
} from "@/types/route53";

const RECORD_FILTER_TYPES = [
  "ALL",
  "A",
  "AAAA",
  "CNAME",
  "TXT",
  "MX",
  "NS",
  "PTR",
  "SRV",
  "CAA",
  "SOA",
] as const;

const TYPE_BADGE_STYLES: Record<string, string> = {
  A: "bg-[#e7f3ff] text-[#0972d3] dark:bg-[#15293f] dark:text-[#7bbef9]",
  AAAA: "bg-[#e0f2fe] text-[#0369a1] dark:bg-[#142a3a] dark:text-[#7dd3fc]",
  CNAME: "bg-[#f3e8ff] text-[#7e22ce] dark:bg-[#291a3d] dark:text-[#d8b4fe]",
  TXT: "bg-[#fef3c7] text-[#b45309] dark:bg-[#332612] dark:text-[#fcd34d]",
  MX: "bg-[#dcfce7] text-[#15803d] dark:bg-[#122a1b] dark:text-[#86efac]",
  NS: "bg-[#f1f5f9] text-[#475569] dark:bg-[#1e293b] dark:text-[#cbd5e1]",
  PTR: "bg-[#ffe4e6] text-[#be123c] dark:bg-[#35161f] dark:text-[#fda4af]",
  SRV: "bg-[#fae8ff] text-[#a21caf] dark:bg-[#321738] dark:text-[#f0abfc]",
  CAA: "bg-[#ffedd5] text-[#c2410c] dark:bg-[#351e12] dark:text-[#fdba74]",
  SOA: "bg-[#eaeded] text-[#5f6b7a] dark:bg-[#232f3e] dark:text-[#9ba7b6]",
};

function toRelativeName(fqdn: string, domain: string): string {
  if (fqdn === domain) return "";
  if (fqdn.endsWith(`.${domain}`)) {
    return fqdn.slice(0, -(domain.length + 1));
  }
  return fqdn;
}

export function ZoneDetailClient({ zoneId }: { zoneId: string }) {
  const router = useRouter();
  const { notify, refreshAwsContext } = useConsole();

  const [zone, setZone] = useState<HostedZone | null>(null);
  const [zoneLoading, setZoneLoading] = useState(true);
  const [zoneError, setZoneError] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(true);
  const [nameServers, setNameServers] = useState<string[]>([]);

  const [records, setRecords] = useState<DNSRecord[]>([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [recordsLoading, setRecordsLoading] = useState(true);

  // Search, filter, pagination
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  // Selection
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Record Create/Edit Modal
  const [recordModalOpen, setRecordModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<DNSRecord | null>(null);
  const [recNameInput, setRecNameInput] = useState("");
  const [recType, setRecType] = useState<CreatableRecordType>("A");
  const [recTtl, setRecTtl] = useState(300);
  const [recValuesText, setRecValuesText] = useState("");
  const [recIsAlias, setRecIsAlias] = useState(false);
  const [recAliasTarget, setRecAliasTarget] = useState("");
  const [recError, setRecError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Delete / Bulk modals
  const [deleteRecordTarget, setDeleteRecordTarget] = useState<DNSRecord | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkTtlOpen, setBulkTtlOpen] = useState(false);
  const [bulkTtlValue, setBulkTtlValue] = useState(300);

  // Zone Edit / Delete modals
  const [editZoneOpen, setEditZoneOpen] = useState(false);
  const [zoneCommentInput, setZoneCommentInput] = useState("");
  const [zoneTypeInput, setZoneTypeInput] = useState<ZoneType>("Public");
  const [deleteZoneOpen, setDeleteZoneOpen] = useState(false);
  const [deleteZoneConfirm, setDeleteZoneConfirm] = useState("");
  const [zoneModalError, setZoneModalError] = useState<string | null>(null);

  // BIND Import & Export modals
  const [importOpen, setImportOpen] = useState(false);
  const [bindContent, setBindContent] = useState("");
  const [bindOverwrite, setBindOverwrite] = useState(false);
  const [importResultSummary, setImportResultSummary] = useState<string | null>(null);

  const [exportOpen, setExportOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<"bind" | "json">("bind");
  const [exportPreview, setExportPreview] = useState("");
  const [exportLoading, setExportLoading] = useState(false);

  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 200);
    return () => clearTimeout(t);
  }, [search]);

  const loadZone = useCallback(async () => {
    setZoneLoading(true);
    setZoneError(null);
    try {
      const [z, nsRes] = await Promise.all([
        api.getHostedZone(zoneId),
        api.listRecords(zoneId, { record_type: "NS", page: 1, page_size: 10 }),
      ]);
      setZone(z);
      const apexNs = nsRes.items.find((r) => r.name === z.domain_name && r.record_type === "NS");
      setNameServers(apexNs?.values || []);
    } catch (err) {
      setZoneError(
        err instanceof ApiError ? err.message : "Failed to load hosted zone."
      );
    } finally {
      setZoneLoading(false);
    }
  }, [zoneId]);

  const loadRecords = useCallback(async () => {
    setRecordsLoading(true);
    try {
      const res = await api.listRecords(zoneId, {
        search: debouncedSearch,
        record_type: typeFilter,
        sort_by: "name",
        sort_dir: "asc",
        page,
        page_size: pageSize,
      });
      setRecords(res.items);
      setTotalRecords(res.total);
      setTotalPages(res.total_pages);
      setSelectedIds((prev) =>
        prev.filter((id) => res.items.some((r) => r.id === id))
      );
    } catch (err) {
      notify({
        type: "error",
        title: "Failed to load DNS records",
        message: err instanceof ApiError ? err.message : "Network error",
      });
    } finally {
      setRecordsLoading(false);
    }
  }, [zoneId, debouncedSearch, typeFilter, page, pageSize, notify]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadZone();
    });
    return () => {
      active = false;
    };
  }, [loadZone]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadRecords();
    });
    return () => {
      active = false;
    };
  }, [loadRecords]);

  const openCreateRecordModal = useCallback(() => {
    setEditingRecord(null);
    setRecNameInput("");
    setRecType("A");
    setRecTtl(300);
    setRecValuesText("");
    setRecIsAlias(false);
    setRecAliasTarget("");
    setRecError(null);
    setRecordModalOpen(true);
  }, []);

  // Keyboard shortcuts: '/' search, 'n' create record
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      const isTyping =
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        (e.target as HTMLElement | null)?.isContentEditable;
      if (isTyping) return;
      if (
        recordModalOpen ||
        deleteRecordTarget ||
        bulkDeleteOpen ||
        bulkTtlOpen ||
        editZoneOpen ||
        deleteZoneOpen ||
        importOpen ||
        exportOpen
      ) {
        return;
      }

      if (e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key.toLowerCase() === "n" && zone) {
        e.preventDefault();
        openCreateRecordModal();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    zone,
    recordModalOpen,
    deleteRecordTarget,
    bulkDeleteOpen,
    bulkTtlOpen,
    editZoneOpen,
    deleteZoneOpen,
    importOpen,
    exportOpen,
    openCreateRecordModal,
  ]);

  const openEditRecordModal = (rec: DNSRecord) => {
    if (rec.record_type === "SOA") return;
    setEditingRecord(rec);
    setRecNameInput(zone ? toRelativeName(rec.name, zone.domain_name) : rec.name);
    setRecType(rec.record_type as CreatableRecordType);
    setRecTtl(rec.ttl);
    setRecValuesText(rec.values.join("\n"));
    setRecIsAlias(rec.is_alias);
    setRecAliasTarget(rec.alias_target || "");
    setRecError(null);
    setRecordModalOpen(true);
  };

  const resolvedFqdnPreview = useMemo(() => {
    if (!zone) return "";
    const trimmed = recNameInput.trim().toLowerCase().replace(/\.$/, "");
    if (!trimmed || trimmed === "@") return zone.domain_name;
    if (trimmed === zone.domain_name || trimmed.endsWith(`.${zone.domain_name}`)) {
      return trimmed;
    }
    return `${trimmed}.${zone.domain_name}`;
  }, [recNameInput, zone]);

  const handleRecordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecError(null);

    const clientErr = validateRecordValuesClient(
      recType,
      recValuesText,
      recIsAlias,
      recAliasTarget
    );
    if (clientErr) {
      setRecError(clientErr);
      return;
    }

    const valuesList = recValuesText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    setSubmitting(true);
    try {
      if (editingRecord) {
        const updated = await api.updateRecord(zoneId, editingRecord.id, {
          name: recNameInput.trim() || "@",
          record_type: recType,
          ttl: Number(recTtl),
          values: recIsAlias ? [recAliasTarget.trim()] : valuesList,
          routing_policy: "Simple",
          is_alias: recIsAlias,
          alias_target: recIsAlias ? recAliasTarget.trim() : null,
        });
        notify({
          type: "success",
          title: `Record ${updated.name} (${updated.record_type}) updated.`,
        });
      } else {
        const created = await api.createRecord(zoneId, {
          name: recNameInput.trim() || "@",
          record_type: recType,
          ttl: Number(recTtl),
          values: recIsAlias ? [recAliasTarget.trim()] : valuesList,
          routing_policy: "Simple",
          is_alias: recIsAlias,
          alias_target: recIsAlias ? recAliasTarget.trim() : null,
        });
        notify({
          type: "success",
          title: `Record ${created.name} (${created.record_type}) created.`,
        });
      }
      setRecordModalOpen(false);
      await Promise.all([loadZone(), loadRecords()]);
    } catch (err) {
      setRecError(
        err instanceof ApiError ? err.message : "Failed to save DNS record."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRecord = async () => {
    if (!deleteRecordTarget) return;
    setSubmitting(true);
    try {
      await api.deleteRecord(zoneId, deleteRecordTarget.id);
      notify({
        type: "success",
        title: `Deleted ${deleteRecordTarget.record_type} record for ${deleteRecordTarget.name}.`,
      });
      setDeleteRecordTarget(null);
      await Promise.all([loadZone(), loadRecords()]);
    } catch (err) {
      notify({
        type: "error",
        title: "Delete failed",
        message: err instanceof ApiError ? err.message : "Unable to delete record.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkDelete = async () => {
    setSubmitting(true);
    try {
      const res = await api.bulkDeleteRecords(zoneId, selectedIds);
      setBulkDeleteOpen(false);
      setSelectedIds([]);
      notify({
        type: "success",
        title: `Deleted ${res.deleted_count} record(s).`,
        message:
          res.skipped_default_count > 0
            ? `Skipped ${res.skipped_default_count} default NS/SOA record(s).`
            : undefined,
      });
      await Promise.all([loadZone(), loadRecords()]);
    } catch (err) {
      notify({
        type: "error",
        title: "Bulk delete failed",
        message: err instanceof ApiError ? err.message : "Unknown error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkTtlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.bulkUpdateRecordsTtl(
        zoneId,
        selectedIds,
        Number(bulkTtlValue)
      );
      setBulkTtlOpen(false);
      setSelectedIds([]);
      notify({
        type: "success",
        title: `Updated TTL to ${bulkTtlValue}s for ${res.updated_count} record(s).`,
      });
      await loadRecords();
    } catch (err) {
      notify({
        type: "error",
        title: "Bulk TTL update failed",
        message: err instanceof ApiError ? err.message : "Unknown error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleBindImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setImportResultSummary(null);
    try {
      const res = await api.importBindZone(zoneId, {
        content: bindContent,
        overwrite_existing: bindOverwrite,
      });
      const summary = `Created ${res.created_count}, updated ${res.updated_count}, skipped ${res.skipped_count}.`;
      setImportResultSummary(
        res.warnings.length > 0
          ? `${summary} Warnings: ${res.warnings.slice(0, 4).join(" | ")}`
          : summary
      );
      notify({
        type: "success",
        title: "BIND zone import complete",
        message: summary,
      });
      await Promise.all([loadZone(), loadRecords()]);
    } catch (err) {
      setImportResultSummary(
        err instanceof ApiError ? err.message : "Failed to import BIND zone."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const loadExportPreview = useCallback(
    async (format: "bind" | "json") => {
      setExportLoading(true);
      try {
        if (format === "bind") {
          const text = await api.exportZoneBind(zoneId);
          setExportPreview(text);
        } else {
          const json = await api.exportZoneJson(zoneId);
          setExportPreview(JSON.stringify(json, null, 2));
        }
      } catch (err) {
        setExportPreview(
          err instanceof ApiError ? err.message : "Failed to load export."
        );
      } finally {
        setExportLoading(false);
      }
    },
    [zoneId]
  );

  const openExportModal = (fmt: "bind" | "json" = "bind") => {
    setExportFormat(fmt);
    setExportOpen(true);
    loadExportPreview(fmt);
  };

  const downloadExport = () => {
    if (!zone) return;
    const blob = new Blob([exportPreview], {
      type: exportFormat === "json" ? "application/json" : "text/plain",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download =
      exportFormat === "json"
        ? `${zone.domain_name}.json`
        : `${zone.domain_name}.zone`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleZoneEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setZoneModalError(null);
    setSubmitting(true);
    try {
      const updated = await api.updateHostedZone(zoneId, {
        zone_type: zoneTypeInput,
        comment: zoneCommentInput,
      });
      setZone(updated);
      setEditZoneOpen(false);
      notify({
        type: "success",
        title: `Hosted zone "${updated.domain_name}" updated.`,
      });
    } catch (err) {
      setZoneModalError(
        err instanceof ApiError ? err.message : "Failed to update hosted zone."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleZoneDeleteConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!zone) return;
    if (
      deleteZoneConfirm.trim() !== "delete" &&
      deleteZoneConfirm.trim().toLowerCase() !== zone.domain_name
    ) {
      setZoneModalError(`Type "delete" or "${zone.domain_name}" to confirm.`);
      return;
    }
    setSubmitting(true);
    try {
      await api.deleteHostedZone(zone.id);
      notify({
        type: "success",
        title: `Hosted zone "${zone.domain_name}" deleted.`,
      });
      refreshAwsContext();
      router.push("/hosted-zones");
    } catch (err) {
      setZoneModalError(
        err instanceof ApiError ? err.message : "Failed to delete hosted zone."
      );
      setSubmitting(false);
    }
  };

  const allOnPageSelected = useMemo(
    () => records.length > 0 && records.every((r) => selectedIds.includes(r.id)),
    [records, selectedIds]
  );

  const toggleAllOnPage = () => {
    if (allOnPageSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(records.map((r) => r.id));
    }
  };

  const toggleRow = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const guide = RECORD_TYPE_GUIDES[recType];

  if (zoneError) {
    return (
      <ConsoleShell
        breadcrumbs={[
          { label: "Hosted zones", href: "/hosted-zones" },
          { label: zoneId },
        ]}
      >
        <div className="bg-white dark:bg-[#16202c] border border-[#d91515] rounded p-6 space-y-3">
          <h1 className="text-lg font-bold text-[#d91515] dark:text-[#ff8a8a]">
            Unable to load hosted zone
          </h1>
          <p className="text-xs text-[#5f6b7a] dark:text-[#9ba7b6]">{zoneError}</p>
          <Link
            href="/hosted-zones"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0972d3] dark:text-[#539fe5] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Hosted zones
          </Link>
        </div>
      </ConsoleShell>
    );
  }

  return (
    <ConsoleShell
      breadcrumbs={[
        { label: "Hosted zones", href: "/hosted-zones" },
        { label: zone?.domain_name || zoneId },
      ]}
    >
      <div className="space-y-4">
        {/* Top Page Title Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <Link
                href="/hosted-zones"
                className="p-1 rounded border border-[#d5dbdb] dark:border-[#3d4d5e] hover:bg-white dark:hover:bg-[#16202c]"
                title="Back to Hosted zones"
              >
                <ArrowLeft className="w-4 h-4" />
              </Link>
              <h1 className="text-xl font-bold tracking-tight">
                {zoneLoading ? "Loading..." : zone?.domain_name}
              </h1>
              {zone && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#e7f3ff] dark:bg-[#15293f] text-[#0972d3] dark:text-[#7bbef9]">
                  {zone.zone_type === "Public" ? (
                    <Globe className="w-3 h-3" />
                  ) : (
                    <Lock className="w-3 h-3" />
                  )}
                  {zone.zone_type}
                </span>
              )}
            </div>
          </div>

          {zone && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setZoneCommentInput(zone.comment);
                  setZoneTypeInput(zone.zone_type);
                  setZoneModalError(null);
                  setEditZoneOpen(true);
                }}
                className="px-3 py-1.5 rounded font-semibold border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#16202c] hover:bg-[#f2f3f3] dark:hover:bg-[#1f2d3d] cursor-pointer"
              >
                Edit hosted zone
              </button>
              <button
                type="button"
                onClick={() => {
                  setDeleteZoneConfirm("");
                  setZoneModalError(null);
                  setDeleteZoneOpen(true);
                }}
                className="px-3 py-1.5 rounded font-semibold border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#16202c] hover:bg-[#fdf3f3] dark:hover:bg-[#2c1518] hover:text-[#d91515] hover:border-[#d91515] cursor-pointer"
              >
                Delete zone
              </button>
            </div>
          )}
        </div>

        {/* Collapsible Hosted Zone Details Summary Card */}
        <section className="bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] rounded shadow-xs overflow-hidden">
          <button
            type="button"
            onClick={() => setDetailsOpen((o) => !o)}
            className="w-full px-4 py-3 bg-[#fafafa] dark:bg-[#121a24] border-b border-[#eaeded] dark:border-[#2a3848] flex items-center justify-between text-left cursor-pointer"
          >
            <span className="text-sm font-bold flex items-center gap-2">
              {detailsOpen ? (
                <ChevronUp className="w-4 h-4 text-[#5f6b7a]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#5f6b7a]" />
              )}
              Hosted zone details
            </span>
            <span className="text-xs font-mono text-[#5f6b7a] dark:text-[#9ba7b6]">
              {zone?.id}
            </span>
          </button>

          {detailsOpen && zone && (
            <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div>
                <div className="text-[#5f6b7a] dark:text-[#9ba7b6] font-medium mb-1">
                  Hosted zone name
                </div>
                <div className="font-semibold">{zone.domain_name}</div>
              </div>
              <div>
                <div className="text-[#5f6b7a] dark:text-[#9ba7b6] font-medium mb-1">
                  Hosted zone ID
                </div>
                <div className="font-mono flex items-center gap-1.5">
                  <span>{zone.id}</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(zone.id);
                      notify({
                        type: "info",
                        title: "Copied Zone ID",
                        message: zone.id,
                      });
                    }}
                    className="text-[#0972d3] dark:text-[#539fe5] cursor-pointer"
                    title="Copy ID"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div>
                <div className="text-[#5f6b7a] dark:text-[#9ba7b6] font-medium mb-1">
                  Type &amp; Record count
                </div>
                <div>
                  {zone.zone_type} · <strong className="font-mono">{zone.record_count}</strong> records
                </div>
              </div>
              <div>
                <div className="text-[#5f6b7a] dark:text-[#9ba7b6] font-medium mb-1">
                  Created date
                </div>
                <div className="font-mono text-[11px]">
                  {new Date(zone.created_at).toLocaleString()}
                </div>
              </div>
              <div className="sm:col-span-2">
                <div className="text-[#5f6b7a] dark:text-[#9ba7b6] font-medium mb-1">
                  Comment
                </div>
                <div>{zone.comment || "–"}</div>
              </div>
              {nameServers.length > 0 && (
                <div className="sm:col-span-2">
                  <div className="text-[#5f6b7a] dark:text-[#9ba7b6] font-medium mb-1 flex items-center gap-2">
                    <span>Name servers</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(nameServers.join("\n"));
                        notify({
                          type: "info",
                          title: "Name servers copied",
                          message: `${nameServers.length} authoritative AWS name servers copied.`,
                        });
                      }}
                      className="text-[#0972d3] dark:text-[#539fe5] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" /> Copy all
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 font-mono text-[11px]">
                    {nameServers.map((ns) => (
                      <div key={ns}>{ns}</div>
                    ))}
                  </div>
                </div>
              )}
              {zone.zone_type === "Private" && (
                <div className="sm:col-span-2">
                  <div className="text-[#5f6b7a] dark:text-[#9ba7b6] font-medium mb-1">
                    Associated VPC (Mocked)
                  </div>
                  <div className="font-mono">
                    {zone.vpc_id} ({zone.vpc_region})
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Records Table Card */}
        <section className="bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] rounded shadow-xs">
          {/* Toolbar */}
          <div className="px-4 py-3 border-b border-[#eaeded] dark:border-[#2a3848] flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold mr-2">
                Records <span className="font-normal text-[#5f6b7a] dark:text-[#9ba7b6]">({totalRecords})</span>
              </h2>

              <button
                type="button"
                onClick={loadRecords}
                className="p-1.5 rounded border border-[#879596] dark:border-[#3d4d5e] hover:bg-[#f2f3f3] dark:hover:bg-[#1f2d3d] cursor-pointer"
                title="Refresh records"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${recordsLoading ? "animate-spin" : ""}`} />
              </button>

              {selectedIds.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setBulkTtlValue(300);
                      setBulkTtlOpen(true);
                    }}
                    className="px-2.5 py-1.5 rounded text-xs font-semibold border border-[#0972d3] text-[#0972d3] dark:border-[#539fe5] dark:text-[#539fe5] hover:bg-[#f2f8fd] dark:hover:bg-[#1b2b3b] flex items-center gap-1 cursor-pointer"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    Bulk TTL ({selectedIds.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setBulkDeleteOpen(true)}
                    className="px-2.5 py-1.5 rounded text-xs font-semibold border border-[#d91515] text-[#d91515] dark:text-[#ff8a8a] hover:bg-[#fdf3f3] dark:hover:bg-[#2c1518] flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Bulk delete ({selectedIds.length})
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => {
                  setBindContent("");
                  setBindOverwrite(false);
                  setImportResultSummary(null);
                  setImportOpen(true);
                }}
                className="px-2.5 py-1.5 rounded text-xs font-semibold border border-[#879596] dark:border-[#3d4d5e] hover:bg-[#f2f3f3] dark:hover:bg-[#1f2d3d] flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Import zone file
              </button>

              <button
                type="button"
                onClick={() => openExportModal("bind")}
                className="px-2.5 py-1.5 rounded text-xs font-semibold border border-[#879596] dark:border-[#3d4d5e] hover:bg-[#f2f3f3] dark:hover:bg-[#1f2d3d] flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export
              </button>

              <button
                type="button"
                onClick={openCreateRecordModal}
                className="px-3.5 py-1.5 rounded text-xs font-bold bg-[#ec7211] hover:bg-[#dd6b10] dark:bg-[#ff9900] dark:hover:bg-[#ec7211] text-white dark:text-[#0f141a] transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Create record
              </button>
            </div>

            {/* Search & Type Filter */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-3.5 h-3.5 text-[#5f6b7a] dark:text-[#9ba7b6] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search record name or value..."
                  className="w-full h-8 pl-8 pr-3 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] text-xs focus:outline-none focus:ring-2 focus:ring-[#0972d3]"
                />
              </div>

              <select
                aria-label="Filter by record type"
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setPage(1);
                }}
                className="h-8 px-2.5 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] text-xs focus:outline-none focus:ring-2 focus:ring-[#0972d3]"
              >
                {RECORD_FILTER_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t === "ALL" ? "All record types" : t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Records Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#fafafa] dark:bg-[#121a24] border-b border-[#d5dbdb] dark:border-[#2a3848] text-[#5f6b7a] dark:text-[#9ba7b6]">
                  <th className="w-10 px-4 py-2.5">
                    <input
                      type="checkbox"
                      checked={allOnPageSelected}
                      onChange={toggleAllOnPage}
                      aria-label="Select all records on page"
                      className="rounded border-[#879596] accent-[#0972d3] cursor-pointer"
                    />
                  </th>
                  <th className="px-3 py-2.5 font-bold">Record name</th>
                  <th className="px-3 py-2.5 font-bold">Type</th>
                  <th className="px-3 py-2.5 font-bold">Routing policy</th>
                  <th className="px-3 py-2.5 font-bold">Alias</th>
                  <th className="px-3 py-2.5 font-bold">Value / Route traffic to</th>
                  <th className="px-3 py-2.5 font-bold">TTL (seconds)</th>
                  <th className="px-3 py-2.5 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eaeded] dark:divide-[#2a3848]">
                {recordsLoading && records.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-[#5f6b7a] dark:text-[#9ba7b6]">
                      Loading DNS records...
                    </td>
                  </tr>
                ) : records.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center">
                      <div className="text-sm font-semibold mb-1">No matching records</div>
                      <p className="text-xs text-[#5f6b7a] dark:text-[#9ba7b6]">
                        Adjust your search or record type filter, or create a new record.
                      </p>
                    </td>
                  </tr>
                ) : (
                  records.map((rec) => {
                    const checked = selectedIds.includes(rec.id);
                    return (
                      <tr
                        key={rec.id}
                        className={`align-top transition-colors ${
                          checked
                            ? "bg-[#f2f8fd] dark:bg-[#1b2b3b]/60"
                            : "hover:bg-[#fafafa] dark:hover:bg-[#1b2634]"
                        }`}
                      >
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleRow(rec.id)}
                            aria-label={`Select ${rec.name} ${rec.record_type}`}
                            className="rounded border-[#879596] accent-[#0972d3] cursor-pointer"
                          />
                        </td>
                        <td className="px-3 py-3 font-mono text-[11px] font-semibold break-all">
                          {rec.name}
                          {rec.is_default && (
                            <span className="ml-2 px-1.5 py-0.5 rounded bg-[#eaeded] dark:bg-[#232f3e] text-[10px] font-sans font-normal text-[#5f6b7a] dark:text-[#9ba7b6]">
                              Default
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold font-mono ${
                              TYPE_BADGE_STYLES[rec.record_type] || ""
                            }`}
                          >
                            {rec.record_type}
                          </span>
                        </td>
                        <td className="px-3 py-3">{rec.routing_policy}</td>
                        <td className="px-3 py-3">
                          {rec.is_alias ? (
                            <span className="text-[#1d8102] dark:text-[#7ce366] font-semibold">
                              Yes
                            </span>
                          ) : (
                            <span className="text-[#5f6b7a] dark:text-[#9ba7b6]">No</span>
                          )}
                        </td>
                        <td className="px-3 py-3 font-mono text-[11px] space-y-0.5 max-w-md break-all">
                          {rec.values.map((v, i) => (
                            <div key={i}>{v}</div>
                          ))}
                        </td>
                        <td className="px-3 py-3 font-mono">
                          {rec.is_alias ? "–" : rec.ttl}
                        </td>
                        <td className="px-3 py-3 text-right whitespace-nowrap">
                          {rec.record_type === "SOA" ? (
                            <span className="text-[#5f6b7a] dark:text-[#9ba7b6] italic text-[11px]">
                              Managed
                            </span>
                          ) : (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditRecordModal(rec)}
                                className="text-[#0972d3] dark:text-[#539fe5] hover:underline font-medium inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3" />
                                Edit
                              </button>
                              {!rec.is_default && (
                                <>
                                  <span className="text-[#d5dbdb] dark:text-[#3d4d5e]">|</span>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteRecordTarget(rec)}
                                    className="text-[#d91515] dark:text-[#ff8a8a] hover:underline font-medium cursor-pointer"
                                  >
                                    Delete
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="px-4 py-3 border-t border-[#eaeded] dark:border-[#2a3848] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[#5f6b7a] dark:text-[#9ba7b6]">
            <div className="flex items-center gap-2">
              <span>
                Page <strong className="text-[#16191f] dark:text-[#eaeded]">{page}</strong> of{" "}
                <strong className="text-[#16191f] dark:text-[#eaeded]">{totalPages}</strong> ({totalRecords} records)
              </span>
              <select
                aria-label="Records per page"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="h-7 px-2 rounded border border-[#d5dbdb] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a]"
              >
                <option value={10}>10 / page</option>
                <option value={20}>20 / page</option>
                <option value={50}>50 / page</option>
              </select>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded border border-[#d5dbdb] dark:border-[#3d4d5e] disabled:opacity-40 hover:bg-[#f2f3f3] dark:hover:bg-[#1f2d3d] flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-2.5 py-1 rounded border border-[#d5dbdb] dark:border-[#3d4d5e] disabled:opacity-40 hover:bg-[#f2f3f3] dark:hover:bg-[#1f2d3d] flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Create / Edit DNS Record Modal */}
      <Modal
        open={recordModalOpen}
        onClose={() => setRecordModalOpen(false)}
        title={editingRecord ? "Edit record" : "Create record"}
        subtitle={zone ? `Hosted zone: ${zone.domain_name} (${zone.id})` : undefined}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleRecordSubmit} className="space-y-4 text-xs">
          {recError && (
            <div className="p-3 rounded border border-[#d91515] bg-[#fdf3f3] dark:bg-[#2c1518] text-[#d91515] dark:text-[#ff8a8a]">
              {recError}
            </div>
          )}

          {/* Record Name with domain suffix context */}
          <div>
            <label className="block font-bold mb-1">Record name</label>
            <div className="flex items-stretch">
              <input
                type="text"
                autoFocus
                value={recNameInput}
                onChange={(e) => setRecNameInput(e.target.value)}
                placeholder={`Leave blank or '@' for apex, or enter subdomain (e.g. ${guide.exampleName})`}
                className="flex-1 px-3 py-2 rounded-l border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] focus:outline-none focus:ring-2 focus:ring-[#0972d3]"
              />
              <span className="px-3 py-2 rounded-r border border-l-0 border-[#879596] dark:border-[#3d4d5e] bg-[#f8f9fa] dark:bg-[#121a24] text-[#5f6b7a] dark:text-[#9ba7b6] font-mono flex items-center">
                .{zone?.domain_name}
              </span>
            </div>
            <div className="text-[11px] text-[#5f6b7a] dark:text-[#9ba7b6] mt-1">
              Resolves to: <code className="font-mono font-semibold text-[#16191f] dark:text-[#eaeded]">{resolvedFqdnPreview}</code>
            </div>
          </div>

          {/* Record Type & Alias */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block font-bold mb-1">Record type</label>
              <select
                value={recType}
                onChange={(e) => {
                  setRecType(e.target.value as CreatableRecordType);
                  setRecError(null);
                }}
                className="w-full px-3 py-2 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a]"
              >
                {CREATABLE_RECORD_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {RECORD_TYPE_GUIDES[t].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold mb-1">Routing policy</label>
              <select
                value="Simple"
                disabled
                className="w-full px-3 py-2 rounded border border-[#d5dbdb] dark:border-[#2a3848] bg-[#f8f9fa] dark:bg-[#121a24] text-[#5f6b7a]"
              >
                <option value="Simple">Simple routing</option>
              </select>
            </div>
          </div>

          {/* Dynamic Field Guidance */}
          <div className="p-3 rounded border border-[#0972d3]/30 bg-[#f2f8fd] dark:bg-[#152433] flex items-start gap-2.5">
            <Info className="w-4 h-4 text-[#0972d3] dark:text-[#539fe5] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="font-semibold text-[#0972d3] dark:text-[#7bbef9]">
                {recType} record guidance
              </div>
              <p className="text-[11px] text-[#16191f] dark:text-[#d5dbdb]">
                {guide.summary} {guide.formatHint}
              </p>
            </div>
          </div>

          {/* Alias Toggle + TTL */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
            <div className="p-3 rounded border border-[#eaeded] dark:border-[#2a3848] bg-[#fafafa] dark:bg-[#121a24]">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="font-bold">Alias</span>
                <input
                  type="checkbox"
                  checked={recIsAlias}
                  onChange={(e) => setRecIsAlias(e.target.checked)}
                  className="w-4 h-4 accent-[#0972d3] cursor-pointer"
                />
              </label>
              <p className="text-[11px] text-[#5f6b7a] dark:text-[#9ba7b6] mt-1">
                Route traffic to an AWS CloudFront distribution, ALB, or S3 endpoint.
              </p>
            </div>

            <div>
              <label className="block font-bold mb-1">TTL (seconds: 60–86400)</label>
              <input
                type="number"
                min={60}
                max={86400}
                disabled={recIsAlias}
                value={recTtl}
                onChange={(e) => setRecTtl(Number(e.target.value))}
                className="w-full px-3 py-2 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] disabled:opacity-50 font-mono"
              />
              {!recIsAlias && (
                <div className="flex gap-1.5 mt-1.5">
                  {[60, 300, 3600, 86400].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setRecTtl(preset)}
                      className={`px-2 py-0.5 rounded text-[10px] font-mono border cursor-pointer ${
                        recTtl === preset
                          ? "border-[#0972d3] bg-[#f2f8fd] text-[#0972d3] dark:bg-[#1b2b3b] dark:text-[#539fe5]"
                          : "border-[#d5dbdb] dark:border-[#3d4d5e]"
                      }`}
                    >
                      {preset}s
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Value Input */}
          {recIsAlias ? (
            <div>
              <label className="block font-bold mb-1">Alias target DNS endpoint</label>
              <input
                type="text"
                required
                value={recAliasTarget}
                onChange={(e) => setRecAliasTarget(e.target.value)}
                placeholder="d111111abcdef8.cloudfront.net"
                className="w-full px-3 py-2 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] font-mono"
              />
            </div>
          ) : (
            <div>
              <label className="block font-bold mb-1">
                Value {guide.supportsMultiple ? "(one value per line)" : "(single value)"}
              </label>
              <textarea
                rows={4}
                required
                value={recValuesText}
                onChange={(e) => setRecValuesText(e.target.value)}
                placeholder={guide.placeholder}
                className="w-full px-3 py-2 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#0972d3]"
              />
            </div>
          )}

          <div className="pt-2 flex justify-end gap-2 border-t border-[#eaeded] dark:border-[#2a3848]">
            <button
              type="button"
              onClick={() => setRecordModalOpen(false)}
              className="px-4 py-1.5 rounded font-semibold border border-[#879596] dark:border-[#3d4d5e] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-1.5 rounded font-bold bg-[#ec7211] hover:bg-[#dd6b10] dark:bg-[#ff9900] dark:hover:bg-[#ec7211] text-white dark:text-[#0f141a] cursor-pointer"
            >
              {submitting
                ? "Saving..."
                : editingRecord
                ? "Save record"
                : "Create record"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Record Confirmation Modal */}
      <Modal
        open={Boolean(deleteRecordTarget)}
        onClose={() => setDeleteRecordTarget(null)}
        title="Delete record"
        subtitle="This removes the DNS record from the hosted zone immediately."
      >
        <div className="space-y-4 text-xs">
          {deleteRecordTarget && (
            <div className="p-3 rounded border border-[#d91515]/40 bg-[#fdf3f3] dark:bg-[#2c1518] space-y-1">
              <div>
                Record name: <strong className="font-mono">{deleteRecordTarget.name}</strong>
              </div>
              <div>
                Type: <strong className="font-mono">{deleteRecordTarget.record_type}</strong>
              </div>
              <div>
                Values: <code className="font-mono">{deleteRecordTarget.values.join(", ")}</code>
              </div>
            </div>
          )}
          <div className="pt-2 flex justify-end gap-2 border-t border-[#eaeded] dark:border-[#2a3848]">
            <button
              type="button"
              onClick={() => setDeleteRecordTarget(null)}
              className="px-4 py-1.5 rounded font-semibold border border-[#879596] dark:border-[#3d4d5e] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleDeleteRecord}
              className="px-4 py-1.5 rounded font-bold bg-[#d91515] hover:bg-[#b51212] text-white cursor-pointer"
            >
              {submitting ? "Deleting..." : "Delete"}
            </button>
          </div>
        </div>
      </Modal>

      {/* Bulk Delete Records Modal */}
      <Modal
        open={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        title={`Delete ${selectedIds.length} records`}
        subtitle="Default apex NS and SOA records are protected and will be skipped automatically."
      >
        <div className="space-y-4 text-xs">
          <p>
            Confirm deleting <strong>{selectedIds.length}</strong> selected record(s) from{" "}
            <strong className="font-mono">{zone?.domain_name}</strong>?
          </p>
          <div className="pt-2 flex justify-end gap-2 border-t border-[#eaeded] dark:border-[#2a3848]">
            <button
              type="button"
              onClick={() => setBulkDeleteOpen(false)}
              className="px-4 py-1.5 rounded font-semibold border border-[#879596] dark:border-[#3d4d5e] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleBulkDelete}
              className="px-4 py-1.5 rounded font-bold bg-[#d91515] hover:bg-[#b51212] text-white cursor-pointer"
            >
              {submitting ? "Deleting..." : "Delete selected"}
            </button>
          </div>
        </div>
      </Modal>

      {/* Bulk TTL Update Modal */}
      <Modal
        open={bulkTtlOpen}
        onClose={() => setBulkTtlOpen(false)}
        title={`Bulk update TTL (${selectedIds.length} records)`}
      >
        <form onSubmit={handleBulkTtlSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold mb-1">New TTL (seconds: 60–86400)</label>
            <input
              type="number"
              min={60}
              max={86400}
              required
              value={bulkTtlValue}
              onChange={(e) => setBulkTtlValue(Number(e.target.value))}
              className="w-full px-3 py-2 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] font-mono"
            />
          </div>
          <div className="pt-2 flex justify-end gap-2 border-t border-[#eaeded] dark:border-[#2a3848]">
            <button
              type="button"
              onClick={() => setBulkTtlOpen(false)}
              className="px-4 py-1.5 rounded font-semibold border border-[#879596] dark:border-[#3d4d5e] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-1.5 rounded font-bold bg-[#ec7211] hover:bg-[#dd6b10] dark:bg-[#ff9900] text-white dark:text-[#0f141a] cursor-pointer"
            >
              {submitting ? "Updating..." : "Update TTL"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Import BIND Zone Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import zone file (BIND format)"
        subtitle={`Parse standard BIND records and create them inside ${zone?.domain_name || ""}.`}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleBindImport} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold mb-1">Upload .zone / .txt file (optional)</label>
            <input
              type="file"
              accept=".zone,.txt,.bind"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                file.text().then((txt) => setBindContent(txt));
              }}
              className="block w-full text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded file:border file:border-[#879596] file:text-xs file:font-semibold file:bg-[#fafafa] dark:file:bg-[#121a24] cursor-pointer"
            />
          </div>

          <div>
            <label className="block font-bold mb-1">Or paste BIND zone snippet</label>
            <textarea
              rows={8}
              required
              value={bindContent}
              onChange={(e) => setBindContent(e.target.value)}
              placeholder={`$TTL 300\n@    IN A     203.0.113.10\nblog IN CNAME edge.${zone?.domain_name || "example.com"}.\n@    IN TXT   "v=spf1 -all"`}
              className="w-full px-3 py-2 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] font-mono text-[11px]"
            />
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={bindOverwrite}
              onChange={(e) => setBindOverwrite(e.target.checked)}
              className="accent-[#0972d3]"
            />
            <span>Overwrite existing records matching name &amp; type</span>
          </label>

          {importResultSummary && (
            <div className="p-3 rounded border border-[#0972d3]/30 bg-[#f2f8fd] dark:bg-[#152433]">
              {importResultSummary}
            </div>
          )}

          <div className="pt-2 flex justify-end gap-2 border-t border-[#eaeded] dark:border-[#2a3848]">
            <button
              type="button"
              onClick={() => setImportOpen(false)}
              className="px-4 py-1.5 rounded font-semibold border border-[#879596] dark:border-[#3d4d5e] cursor-pointer"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-1.5 rounded font-bold bg-[#ec7211] hover:bg-[#dd6b10] dark:bg-[#ff9900] text-white dark:text-[#0f141a] cursor-pointer"
            >
              {submitting ? "Importing..." : "Import records"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Export Zone Modal */}
      <Modal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title={`Export hosted zone · ${zone?.domain_name || ""}`}
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-4 text-xs">
          <div className="flex items-center justify-between gap-3">
            <div className="inline-flex rounded border border-[#d5dbdb] dark:border-[#3d4d5e] overflow-hidden">
              {(["bind", "json"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => {
                    setExportFormat(fmt);
                    loadExportPreview(fmt);
                  }}
                  className={`px-3 py-1.5 font-semibold uppercase flex items-center gap-1.5 cursor-pointer ${
                    exportFormat === fmt
                      ? "bg-[#0972d3] text-white"
                      : "bg-white dark:bg-[#0f141a]"
                  }`}
                >
                  <FileCode2 className="w-3.5 h-3.5" />
                  {fmt}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(exportPreview);
                  notify({
                    type: "info",
                    title: "Copied export to clipboard",
                  });
                }}
                className="px-3 py-1.5 rounded font-semibold border border-[#879596] dark:border-[#3d4d5e] flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy
              </button>
              <button
                type="button"
                onClick={downloadExport}
                className="px-3 py-1.5 rounded font-bold bg-[#ec7211] dark:bg-[#ff9900] text-white dark:text-[#0f141a] flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </button>
            </div>
          </div>

          <pre className="p-3 rounded border border-[#d5dbdb] dark:border-[#2a3848] bg-[#f8f9fa] dark:bg-[#0f141a] font-mono text-[11px] overflow-x-auto max-h-80">
            {exportLoading ? "Generating export..." : exportPreview}
          </pre>
        </div>
      </Modal>

      {/* Edit Zone Modal from detail page */}
      <Modal
        open={editZoneOpen}
        onClose={() => setEditZoneOpen(false)}
        title={`Edit hosted zone · ${zone?.domain_name || ""}`}
      >
        <form onSubmit={handleZoneEditSubmit} className="space-y-4 text-xs">
          {zoneModalError && (
            <div className="text-[#d91515] dark:text-[#ff8a8a]">{zoneModalError}</div>
          )}
          <div>
            <label className="block font-bold mb-1">Zone Type</label>
            <select
              value={zoneTypeInput}
              onChange={(e) => setZoneTypeInput(e.target.value as ZoneType)}
              className="w-full px-3 py-2 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a]"
            >
              <option value="Public">Public</option>
              <option value="Private">Private</option>
            </select>
          </div>
          <div>
            <label className="block font-bold mb-1">Comment</label>
            <textarea
              rows={3}
              value={zoneCommentInput}
              onChange={(e) => setZoneCommentInput(e.target.value)}
              className="w-full px-3 py-2 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a]"
            />
          </div>
          <div className="pt-2 flex justify-end gap-2 border-t border-[#eaeded] dark:border-[#2a3848]">
            <button
              type="button"
              onClick={() => setEditZoneOpen(false)}
              className="px-4 py-1.5 rounded font-semibold border border-[#879596] dark:border-[#3d4d5e] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-1.5 rounded font-bold bg-[#ec7211] dark:bg-[#ff9900] text-white dark:text-[#0f141a] cursor-pointer"
            >
              Save changes
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Zone Modal from detail page */}
      <Modal
        open={deleteZoneOpen}
        onClose={() => setDeleteZoneOpen(false)}
        title={`Delete hosted zone · ${zone?.domain_name || ""}`}
        subtitle="Deletes this hosted zone and all associated DNS records."
      >
        <form onSubmit={handleZoneDeleteConfirm} className="space-y-4 text-xs">
          {zoneModalError && (
            <div className="text-[#d91515] dark:text-[#ff8a8a]">{zoneModalError}</div>
          )}
          <div>
            <label className="block font-bold mb-1">
              Type <code className="font-mono">delete</code> or{" "}
              <code className="font-mono">{zone?.domain_name}</code> to confirm
            </label>
            <input
              type="text"
              value={deleteZoneConfirm}
              onChange={(e) => setDeleteZoneConfirm(e.target.value)}
              placeholder="delete"
              className="w-full px-3 py-2 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a]"
            />
          </div>
          <div className="pt-2 flex justify-end gap-2 border-t border-[#eaeded] dark:border-[#2a3848]">
            <button
              type="button"
              onClick={() => setDeleteZoneOpen(false)}
              className="px-4 py-1.5 rounded font-semibold border border-[#879596] dark:border-[#3d4d5e] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-1.5 rounded font-bold bg-[#d91515] text-white cursor-pointer"
            >
              Delete hosted zone
            </button>
          </div>
        </form>
      </Modal>
    </ConsoleShell>
  );
}
