"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Download,
  FileCode2,
  Globe,
  Info,
  Keyboard,
  Lock,
  RefreshCw,
  Search,
  Settings,
  Upload,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { validateRecordValuesClient } from "@/lib/recordGuidance";
import { useConsole } from "@/context/ConsoleContext";
import { ConsoleShell } from "@/components/ConsoleShell";
import { CloudscapeSelect } from "@/components/CloudscapeSelect";
import {
  PRIMARY_PILL_BTN,
  SECONDARY_PILL_BTN,
} from "@/components/CloudscapeButtons";
import { ShortcutsModal } from "@/components/ShortcutsModal";
import { ConfirmDeleteModal } from "@/components/ConfirmDeleteModal";
import { RecordDrawer } from "@/components/RecordDrawer";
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
  const [soaRecordValue, setSoaRecordValue] = useState<string>("");
  const [copiedZoneId, setCopiedZoneId] = useState(false);

  const [shortcutsModalOpen, setShortcutsModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [ioMenuOpen, setIoMenuOpen] = useState(false);

  const [records, setRecords] = useState<DNSRecord[]>([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [recordsLoading, setRecordsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Search, filter, pagination
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  // Selection
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Record Create/Edit Split-Panel Drawer
  const [recordDrawerOpen, setRecordDrawerOpen] = useState(false);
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
  const ioMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (ioMenuRef.current && !ioMenuRef.current.contains(e.target as Node)) {
        setIoMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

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
      const [z, nsRes, soaRes] = await Promise.all([
        api.getHostedZone(zoneId),
        api.listRecords(zoneId, { record_type: "NS", page: 1, page_size: 10 }),
        api.listRecords(zoneId, { record_type: "SOA", page: 1, page_size: 5 }),
      ]);
      setZone(z);
      const apexNs = nsRes.items.find(
        (r) => r.name === z.domain_name && r.record_type === "NS"
      );
      setNameServers(apexNs?.values || []);
      const apexSoa = soaRes.items.find(
        (r) => r.name === z.domain_name && r.record_type === "SOA"
      );
      setSoaRecordValue(apexSoa?.values[0] || "");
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

  const handleRefresh = async () => {
    setIsRefreshing(true);
    setSelectedIds([]);
    await Promise.all([
      loadZone(),
      loadRecords(),
      new Promise((resolve) => setTimeout(resolve, 350)),
    ]);
    setIsRefreshing(false);
  };

  const openCreateRecordDrawer = useCallback(() => {
    setEditingRecord(null);
    setRecNameInput("");
    setRecType("A");
    setRecTtl(300);
    setRecValuesText("");
    setRecIsAlias(false);
    setRecAliasTarget("");
    setRecError(null);
    setRecordDrawerOpen(true);
  }, []);

  // Keyboard shortcuts: '/' search, 'n' create record, 'Esc' closes drawer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && recordDrawerOpen) {
        e.preventDefault();
        setRecordDrawerOpen(false);
        return;
      }

      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      const isTyping =
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        (e.target as HTMLElement | null)?.isContentEditable;
      if (isTyping) return;
      if (
        recordDrawerOpen ||
        deleteRecordTarget ||
        bulkDeleteOpen ||
        bulkTtlOpen ||
        editZoneOpen ||
        deleteZoneOpen ||
        importOpen ||
        exportOpen ||
        shortcutsModalOpen
      ) {
        return;
      }

      if (e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key.toLowerCase() === "n" && zone) {
        e.preventDefault();
        openCreateRecordDrawer();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    zone,
    recordDrawerOpen,
    deleteRecordTarget,
    bulkDeleteOpen,
    bulkTtlOpen,
    editZoneOpen,
    deleteZoneOpen,
    importOpen,
    exportOpen,
    shortcutsModalOpen,
    openCreateRecordDrawer,
  ]);

  const openEditRecordDrawer = (rec: DNSRecord) => {
    if (rec.record_type === "SOA") return;
    setEditingRecord(rec);
    setRecNameInput(zone ? toRelativeName(rec.name, zone.domain_name) : rec.name);
    setRecType(rec.record_type as CreatableRecordType);
    setRecTtl(rec.ttl);
    setRecValuesText(rec.values.join("\n"));
    setRecIsAlias(rec.is_alias);
    setRecAliasTarget(rec.alias_target || "");
    setRecError(null);
    setRecordDrawerOpen(true);
  };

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
      setRecordDrawerOpen(false);
      await Promise.all([loadZone(), loadRecords()]);
    } catch (err) {
      setRecError(
        err instanceof ApiError ? err.message : "Failed to save DNS record."
      );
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

  const selectedRecords = records.filter((r) => selectedIds.includes(r.id));
  const selectedSingleRecord =
    selectedRecords.length === 1 ? selectedRecords[0] : null;
  const hasSelectedDefaultRecord = selectedRecords.some((r) => r.is_default);

  const canEditSelected =
    Boolean(selectedSingleRecord) && selectedSingleRecord?.record_type !== "SOA";

  const canDeleteSelected = selectedRecords.some((r) => !r.is_default);

  if (zoneError) {
    return (
      <ConsoleShell
        breadcrumbs={[
          { label: "Hosted zones", href: "/route53/hosted-zones" },
          { label: zoneId },
        ]}
      >
        <div className="bg-white dark:bg-[#16202c] border border-[#d91515] rounded-lg p-6 space-y-3">
          <h1 className="text-lg font-bold text-[#d91515] dark:text-[#ff8a8a]">
            Unable to load hosted zone
          </h1>
          <p className="text-xs text-[#5f6b7a] dark:text-[#9ba7b6]">{zoneError}</p>
          <Link
            href="/route53/hosted-zones"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0972d3] dark:text-[#539fe5] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Hosted zones</span>
          </Link>
        </div>
      </ConsoleShell>
    );
  }

  return (
    <ConsoleShell
      breadcrumbs={[
        { label: "Hosted zones", href: "/route53/hosted-zones" },
        { label: zone?.domain_name || zoneId },
      ]}
      infoTitle={zone?.domain_name || "Hosted zone"}
      infoDescription="Manage DNS resource record sets for this hosted zone. Default apex NS and SOA records are created automatically."
    >
      <div className="space-y-4">
        {/* Top Page Title Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="inline-flex items-center gap-2.5 flex-wrap">
            <Link
              href="/route53/hosted-zones"
              className="p-1.5 rounded-full border border-[#d5dbdb] dark:border-[#3d4d5e] bg-white dark:bg-[#16202c] hover:bg-[#f2f3f3] dark:hover:bg-[#1f2d3d]"
              title="Back to Hosted zones"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <h1 className="text-[20px] font-bold tracking-tight text-[#000716] dark:text-[#eaeded]">
              {zoneLoading ? "Loading..." : zone?.domain_name}
            </h1>
          </div>

          {zone && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setZoneModalError(null);
                  setDeleteZoneOpen(true);
                }}
                className={SECONDARY_PILL_BTN}
              >
                Delete zone
              </button>
            </div>
          )}
        </div>

        {/* Top Card: Collapsible "Hosted zone details" (4-col grid with 1px solid #e9ebed vertical dividers + Edit button in card header) */}
        <section className="bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] rounded-lg shadow-none overflow-hidden">
          <div className="px-5 py-3 bg-[#fafafa] dark:bg-[#121a24] border-b border-[#e9ebed] dark:border-[#2a3848] flex items-center justify-between">
            <button
              type="button"
              onClick={() => setDetailsOpen((o) => !o)}
              className="inline-flex items-center gap-2 text-left cursor-pointer"
            >
              {detailsOpen ? (
                <ChevronUp className="w-4 h-4 text-[#5f6b7a] shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#5f6b7a] shrink-0" />
              )}
              <span className="text-sm font-bold text-[#000716] dark:text-[#eaeded]">
                Hosted zone details
              </span>
            </button>

            {zone && (
              <button
                type="button"
                onClick={() => {
                  setZoneCommentInput(zone.comment);
                  setZoneTypeInput(zone.zone_type);
                  setZoneModalError(null);
                  setEditZoneOpen(true);
                }}
                className={SECONDARY_PILL_BTN}
              >
                Edit
              </button>
            )}
          </div>

          {detailsOpen && zone && (
            <div className="divide-y divide-[#e9ebed] dark:divide-[#2a3848] text-xs">
              {/* 4-Column Key-Value Grid with vertical dividers */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#e9ebed] dark:divide-[#2a3848]">
                <div className="p-4">
                  <div className="text-[#5f6b7a] dark:text-[#9ba7b6] font-medium mb-1">
                    Hosted zone name
                  </div>
                  <div className="font-bold text-[#000716] dark:text-[#eaeded]">
                    {zone.domain_name}
                  </div>
                </div>

                <div className="p-4">
                  <div className="text-[#5f6b7a] dark:text-[#9ba7b6] font-medium mb-1">
                    Type
                  </div>
                  <div className="inline-flex items-center gap-1.5 font-medium">
                    {zone.zone_type === "Public" ? (
                      <Globe className="w-3.5 h-3.5 text-[#5f6b7a] dark:text-[#9ba7b6] shrink-0" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-[#5f6b7a] dark:text-[#9ba7b6] shrink-0" />
                    )}
                    <span>{zone.zone_type}</span>
                  </div>
                </div>

                <div className="p-4">
                  <div className="text-[#5f6b7a] dark:text-[#9ba7b6] font-medium mb-1">
                    Record count
                  </div>
                  <div className="font-mono font-bold">{zone.record_count}</div>
                </div>

                <div className="p-4">
                  <div className="text-[#5f6b7a] dark:text-[#9ba7b6] font-medium mb-1">
                    Hosted zone ID
                  </div>
                  <div className="font-mono inline-flex items-center gap-2 relative">
                    <span>{zone.id}</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(zone.id);
                        setCopiedZoneId(true);
                        setTimeout(() => setCopiedZoneId(false), 1800);
                      }}
                      className="text-[#0972d3] dark:text-[#539fe5] hover:text-[#033160] inline-flex items-center gap-1 cursor-pointer"
                      title="Copy Hosted Zone ID"
                    >
                      {copiedZoneId ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#037f0c]" />
                          <span className="font-sans text-[11px] font-semibold text-[#037f0c]">
                            Copied
                          </span>
                        </>
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Full-width Comment Row + Authority Summary */}
              <div className="px-4 py-3 grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-4">
                  <div className="text-[#5f6b7a] dark:text-[#9ba7b6] font-medium mb-1">
                    Comment
                  </div>
                  <div>{zone.comment || "–"}</div>
                  {zone.zone_type === "Private" && (
                    <div className="mt-2 font-mono text-[11px] text-[#5f6b7a] dark:text-[#9ba7b6]">
                      VPC: {zone.vpc_id} ({zone.vpc_region})
                    </div>
                  )}
                </div>

                {nameServers.length > 0 && (
                  <div className="lg:col-span-4">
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
                        className="ml-2 text-[#0972d3] dark:text-[#539fe5] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 font-mono text-[11px]">
                      {nameServers.map((ns) => (
                        <div key={ns}>{ns}</div>
                      ))}
                    </div>
                  </div>
                )}

                {soaRecordValue && (
                  <div className="lg:col-span-4">
                    <div className="text-[#5f6b7a] dark:text-[#9ba7b6] font-medium mb-1">
                      SOA record
                    </div>
                    <div className="font-mono text-[11px] break-all">
                      {soaRecordValue}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Bottom Card: Records (N) Table */}
        <section className="bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] rounded-lg shadow-none">
          {/* Header & Right-Aligned Actions */}
          <div className="px-5 py-3.5 border-b border-[#e9ebed] dark:border-[#2a3848] flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
            <h2 className="text-base font-bold text-[#000716] dark:text-[#eaeded]">
              Records{" "}
              <span className="font-normal text-[#5f6b7a] dark:text-[#9ba7b6]">
                ({totalRecords})
              </span>
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="w-8 h-8 rounded-full bg-white dark:bg-[#16202c] border border-[#5f6b7a] text-[#000716] dark:border-[#879596] dark:text-[#eaeded] flex items-center justify-center hover:bg-[#f2f3f3] dark:hover:bg-[#1f2d3d] disabled:opacity-60 cursor-pointer"
                title="Refresh"
                aria-label="Refresh"
              >
                <RefreshCw
                  className={`w-4 h-4 ${
                    isRefreshing || recordsLoading ? "animate-spin" : ""
                  }`}
                />
              </button>

              <button
                type="button"
                disabled={!canEditSelected}
                onClick={() => selectedSingleRecord && openEditRecordDrawer(selectedSingleRecord)}
                className={SECONDARY_PILL_BTN}
              >
                Edit record
              </button>

              <button
                type="button"
                disabled={!canDeleteSelected}
                onClick={() => {
                  if (selectedSingleRecord && !selectedSingleRecord.is_default) {
                    setDeleteRecordTarget(selectedSingleRecord);
                  } else if (selectedIds.length > 0) {
                    setBulkDeleteOpen(true);
                  }
                }}
                className={SECONDARY_PILL_BTN}
              >
                {selectedIds.length > 1
                  ? `Delete records (${selectedIds.length})`
                  : "Delete records"}
              </button>

              {selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setBulkTtlValue(300);
                    setBulkTtlOpen(true);
                  }}
                  className={SECONDARY_PILL_BTN}
                >
                  Bulk TTL ({selectedIds.length})
                </button>
              )}

              {/* BIND Import / Export Dropdown */}
              <div className="relative" ref={ioMenuRef}>
                <button
                  type="button"
                  onClick={() => setIoMenuOpen((v) => !v)}
                  className={`${SECONDARY_PILL_BTN} inline-flex items-center gap-1.5`}
                >
                  <span>Import / Export</span>
                  <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                </button>
                {ioMenuOpen && (
                  <div className="absolute right-0 mt-1.5 w-52 rounded-lg bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] shadow-lg py-1 z-30 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setIoMenuOpen(false);
                        setBindContent("");
                        setBindOverwrite(false);
                        setImportResultSummary(null);
                        setImportOpen(true);
                      }}
                      className="w-full px-3.5 py-2 text-left hover:bg-[#f2f8fd] dark:hover:bg-[#1f2d3d] inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 shrink-0" />
                      <span>Import BIND zone file</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIoMenuOpen(false);
                        openExportModal("bind");
                      }}
                      className="w-full px-3.5 py-2 text-left hover:bg-[#f2f8fd] dark:hover:bg-[#1f2d3d] inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" />
                      <span>Export BIND zone</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIoMenuOpen(false);
                        openExportModal("json");
                      }}
                      className="w-full px-3.5 py-2 text-left hover:bg-[#f2f8fd] dark:hover:bg-[#1f2d3d] inline-flex items-center gap-2 cursor-pointer"
                    >
                      <FileCode2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Export JSON</span>
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={openCreateRecordDrawer}
                className={PRIMARY_PILL_BTN}
              >
                Create record
              </button>
            </div>
          </div>

          {/* Subtle warning if root NS / SOA record is selected */}
          {hasSelectedDefaultRecord && (
            <div className="mx-5 mt-3 px-4 py-2.5 rounded-lg border border-[#0972d3] bg-[#f2f8fd] dark:bg-[#152433] flex items-start gap-2 text-xs text-[#000716] dark:text-[#eaeded]">
              <Info className="w-4 h-4 mt-[1px] shrink-0 text-[#0972d3] dark:text-[#539fe5]" />
              <span>
                Default apex <strong>NS</strong> and <strong>SOA</strong> system records cannot be deleted individually. To remove them, delete the hosted zone.
              </span>
            </div>
          )}

          {/* Search, Type Filter & Table Controls Row */}
          <div className="px-5 py-3 border-b border-[#e9ebed] dark:border-[#2a3848] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 max-w-md">
                <Search className="w-3.5 h-3.5 text-[#5f6b7a] dark:text-[#9ba7b6] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter records by name or value"
                  className="w-full h-8 pl-8 pr-3 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] text-xs focus:outline-none focus:ring-2 focus:ring-[#0972d3]"
                />
              </div>

              <CloudscapeSelect
                ariaLabel="Filter by record type"
                value={typeFilter}
                onChange={(val) => {
                  setTypeFilter(val);
                  setPage(1);
                }}
                className="w-40"
                options={RECORD_FILTER_TYPES.map((t) => ({
                  value: t,
                  label: t === "ALL" ? "All record types" : t,
                }))}
              />

              <button
                type="button"
                onClick={() => setShortcutsModalOpen(true)}
                className="p-1.5 rounded border border-[#d5dbdb] dark:border-[#3d4d5e] hover:bg-[#f2f3f3] dark:hover:bg-[#1f2d3d] text-[#5f6b7a] dark:text-[#9ba7b6] cursor-pointer"
                title="Keyboard shortcuts"
                aria-label="Open keyboard shortcuts"
              >
                <Keyboard className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs text-[#5f6b7a] dark:text-[#9ba7b6]">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1 rounded hover:bg-[#f2f3f3] dark:hover:bg-[#1f2d3d] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                aria-label="Previous page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-medium text-[#000716] dark:text-[#eaeded]">
                {page}
              </span>
              <span>of {totalPages}</span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-1 rounded hover:bg-[#f2f3f3] dark:hover:bg-[#1f2d3d] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                aria-label="Next page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <span className="h-4 w-px bg-[#d5dbdb] dark:bg-[#2a3848] mx-1" />

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setSettingsOpen((v) => !v)}
                  className="p-1.5 rounded hover:bg-[#f2f3f3] dark:hover:bg-[#1f2d3d] cursor-pointer"
                  title="Preferences"
                  aria-label="Table preferences"
                >
                  <Settings className="w-4 h-4" />
                </button>
                {settingsOpen && (
                  <div className="absolute right-0 mt-1.5 w-48 rounded-lg bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] shadow-lg p-3 z-30 text-xs space-y-2 text-[#000716] dark:text-[#eaeded]">
                    <div className="font-bold">Page size</div>
                    <CloudscapeSelect
                      ariaLabel="Records per page"
                      value={String(pageSize)}
                      onChange={(val) => {
                        setPageSize(Number(val));
                        setPage(1);
                        setSettingsOpen(false);
                      }}
                      className="w-full"
                      options={[
                        { value: "10", label: "10 records" },
                        { value: "20", label: "20 records" },
                        { value: "50", label: "50 records" },
                      ]}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Exact 9-Column Records Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-[#fafafa] dark:bg-[#121a24] border-b border-[#d5dbdb] dark:border-[#2a3848] text-[#5f6b7a] dark:text-[#9ba7b6] text-xs">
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
                  <th className="px-3 py-2.5 font-bold">Differentiator</th>
                  <th className="px-3 py-2.5 font-bold">Alias</th>
                  <th className="px-3 py-2.5 font-bold">Value / Route traffic to</th>
                  <th className="px-3 py-2.5 font-bold">TTL (seconds)</th>
                  <th className="px-3 py-2.5 font-bold">Health check ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e9ebed] dark:divide-[#2a3848]">
                {recordsLoading && records.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="px-4 py-10 text-center text-xs text-[#5f6b7a] dark:text-[#9ba7b6]"
                    >
                      Loading DNS records...
                    </td>
                  </tr>
                ) : records.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-10 text-center">
                      <div className="text-sm font-semibold mb-1">
                        No matching records
                      </div>
                      <p className="text-xs text-[#5f6b7a] dark:text-[#9ba7b6] mb-3">
                        Adjust your search or record type filter, or create a new record.
                      </p>
                      {(debouncedSearch || typeFilter !== "ALL") && (
                        <button
                          type="button"
                          onClick={() => {
                            setSearch("");
                            setTypeFilter("ALL");
                            setPage(1);
                          }}
                          className={SECONDARY_PILL_BTN}
                        >
                          Clear filter
                        </button>
                      )}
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
                        <td className="px-3 py-3 font-mono text-xs font-semibold break-all">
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
                        <td className="px-3 py-3 text-xs">
                          {rec.routing_policy || "Simple"}
                        </td>
                        <td className="px-3 py-3 text-xs text-[#5f6b7a] dark:text-[#9ba7b6]">
                          -
                        </td>
                        <td className="px-3 py-3 text-xs">
                          {rec.is_alias ? (
                            <span className="text-[#037f0c] dark:text-[#7ce366] font-semibold">
                              Yes
                            </span>
                          ) : (
                            <span className="text-[#5f6b7a] dark:text-[#9ba7b6]">No</span>
                          )}
                        </td>
                        <td className="px-3 py-3 font-mono text-xs space-y-0.5 max-w-md break-all">
                          {rec.values.map((v, i) => (
                            <div key={i}>{v}</div>
                          ))}
                        </td>
                        <td className="px-3 py-3 font-mono text-xs">
                          {rec.is_alias ? "-" : rec.ttl}
                        </td>
                        <td className="px-3 py-3 text-xs text-[#5f6b7a] dark:text-[#9ba7b6]">
                          -
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <RecordDrawer
        open={recordDrawerOpen}
        zone={zone}
        editingRecord={editingRecord}
        recNameInput={recNameInput}
        recType={recType}
        recTtl={recTtl}
        recValuesText={recValuesText}
        recIsAlias={recIsAlias}
        recAliasTarget={recAliasTarget}
        recError={recError}
        submitting={submitting}
        onClose={() => setRecordDrawerOpen(false)}
        onChangeName={setRecNameInput}
        onChangeType={(t) => {
          setRecType(t);
          setRecError(null);
        }}
        onChangeTtl={setRecTtl}
        onChangeValues={setRecValuesText}
        onChangeIsAlias={setRecIsAlias}
        onChangeAliasTarget={setRecAliasTarget}
        onSubmit={handleRecordSubmit}
      />

      <ShortcutsModal
        open={shortcutsModalOpen}
        onClose={() => setShortcutsModalOpen(false)}
        filterLabel="Focus records filter"
        createLabel="Open Create record drawer"
      />

      <ConfirmDeleteModal
        open={Boolean(deleteRecordTarget)}
        onClose={() => setDeleteRecordTarget(null)}
        title="Delete record"
        warningContent={
          deleteRecordTarget && (
            <>
              <div className="font-bold">
                Deleting this DNS record can immediately impact live traffic.
              </div>
              <div>
                <strong className="font-mono">{deleteRecordTarget.name}</strong> ({deleteRecordTarget.record_type}):{" "}
                <code className="font-mono">{deleteRecordTarget.values.join(", ")}</code>
              </div>
            </>
          )
        }
        acceptedTokens={
          deleteRecordTarget ? ["delete", deleteRecordTarget.name] : ["delete"]
        }
        confirmHint={
          <>
            Type <code className="font-mono px-1 py-0.5 bg-[#eaeded] dark:bg-[#232f3e] rounded">delete</code> to confirm
          </>
        }
        submitting={submitting}
        onConfirm={async () => {
          if (!deleteRecordTarget) return;
          setSubmitting(true);
          try {
            await api.deleteRecord(zoneId, deleteRecordTarget.id);
            notify({
              type: "success",
              title: `Deleted ${deleteRecordTarget.record_type} record for ${deleteRecordTarget.name}.`,
            });
            setDeleteRecordTarget(null);
            setSelectedIds([]);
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
        }}
      />

      <ConfirmDeleteModal
        open={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        title={`Delete ${selectedIds.length} records`}
        warningContent={
          <span>
            Deleting selected records from <strong className="font-mono">{zone?.domain_name}</strong> can impact live traffic. Default apex NS/SOA records are protected and skipped automatically.
          </span>
        }
        acceptedTokens={["delete"]}
        confirmHint={
          <>
            Type <code className="font-mono px-1 py-0.5 bg-[#eaeded] dark:bg-[#232f3e] rounded">delete</code> to confirm
          </>
        }
        submitLabel="Delete selected"
        submitting={submitting}
        onConfirm={async () => {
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
        }}
      />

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
          <div className="pt-2 flex justify-end gap-2 border-t border-[#e9ebed] dark:border-[#2a3848]">
            <button
              type="button"
              onClick={() => setBulkTtlOpen(false)}
              className={SECONDARY_PILL_BTN}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={PRIMARY_PILL_BTN}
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
              className="block w-full text-xs file:mr-3 file:py-1.5 file:px-4 file:rounded-full file:border file:border-[#5f6b7a] file:text-xs file:font-bold file:bg-white dark:file:bg-[#16202c] cursor-pointer"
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
            <div className="p-3 rounded-lg border border-[#0972d3] bg-[#f2f8fd] dark:bg-[#152433]">
              {importResultSummary}
            </div>
          )}

          <div className="pt-2 flex justify-end gap-2 border-t border-[#e9ebed] dark:border-[#2a3848]">
            <button
              type="button"
              onClick={() => setImportOpen(false)}
              className={SECONDARY_PILL_BTN}
            >
              Close
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={PRIMARY_PILL_BTN}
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
            <div className="inline-flex rounded-full border border-[#d5dbdb] dark:border-[#3d4d5e] overflow-hidden">
              {(["bind", "json"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => {
                    setExportFormat(fmt);
                    loadExportPreview(fmt);
                  }}
                  className={`px-4 py-1.5 font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer ${
                    exportFormat === fmt
                      ? "bg-[#0972d3] text-white"
                      : "bg-white dark:bg-[#0f141a]"
                  }`}
                >
                  <FileCode2 className="w-3.5 h-3.5" />
                  <span>{fmt}</span>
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
                className={`${SECONDARY_PILL_BTN} inline-flex items-center gap-1.5`}
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </button>
              <button
                type="button"
                onClick={downloadExport}
                className={`${PRIMARY_PILL_BTN} inline-flex items-center gap-1.5`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </button>
            </div>
          </div>

          <pre className="p-3 rounded-lg border border-[#d5dbdb] dark:border-[#2a3848] bg-[#f8f9fa] dark:bg-[#0f141a] font-mono text-[11px] overflow-x-auto max-h-80">
            {exportLoading ? "Generating export..." : exportPreview}
          </pre>
        </div>
      </Modal>

      {/* Edit Zone Modal from detail card */}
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
            <CloudscapeSelect
              ariaLabel="Zone Type"
              value={zoneTypeInput}
              onChange={(val) => setZoneTypeInput(val as ZoneType)}
              className="w-full"
              options={[
                { value: "Public", label: "Public" },
                { value: "Private", label: "Private" },
              ]}
            />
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
          <div className="pt-2 flex justify-end gap-2 border-t border-[#e9ebed] dark:border-[#2a3848]">
            <button
              type="button"
              onClick={() => setEditZoneOpen(false)}
              className={SECONDARY_PILL_BTN}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={PRIMARY_PILL_BTN}
            >
              Save changes
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDeleteModal
        open={deleteZoneOpen}
        onClose={() => setDeleteZoneOpen(false)}
        title="Delete hosted zone"
        warningContent={
          <span>
            Deleting <strong className="font-mono">{zone?.domain_name}</strong> and all associated DNS records can immediately impact live traffic.
          </span>
        }
        acceptedTokens={zone ? ["delete", zone.domain_name] : ["delete"]}
        confirmHint={
          <>
            Type <code className="font-mono px-1 py-0.5 bg-[#eaeded] dark:bg-[#232f3e] rounded">delete</code> or{" "}
            <code className="font-mono px-1 py-0.5 bg-[#eaeded] dark:bg-[#232f3e] rounded">{zone?.domain_name}</code> to confirm
          </>
        }
        submitLabel="Delete hosted zone"
        submitting={submitting}
        error={zoneModalError}
        onConfirm={async () => {
          if (!zone) return;
          setSubmitting(true);
          try {
            await api.deleteHostedZone(zone.id);
            notify({
              type: "success",
              title: `Hosted zone "${zone.domain_name}" deleted.`,
            });
            refreshAwsContext();
            router.push("/route53/hosted-zones");
          } catch (err) {
            setZoneModalError(
              err instanceof ApiError ? err.message : "Failed to delete hosted zone."
            );
            setSubmitting(false);
          }
        }}
      />
    </ConsoleShell>
  );
}
