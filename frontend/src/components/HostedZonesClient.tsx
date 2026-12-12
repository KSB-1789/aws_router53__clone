"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Globe,
  Keyboard,
  Lock,
  RefreshCw,
  Search,
  Settings,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useConsole } from "@/context/ConsoleContext";
import { ConsoleShell } from "@/components/ConsoleShell";
import { CloudscapeSelect } from "@/components/CloudscapeSelect";
import { Modal } from "@/components/Modal";
import type { HostedZone, ZoneType } from "@/types/route53";

type SortColumn = "domain_name" | "zone_type" | "record_count" | "created_at" | "id";

const MOCK_VPCS = [
  {
    value: "vpc-0a91f3e2c84d12b09|us-east-1",
    label: "vpc-0a91f3e2c84d12b09 (us-east-1) - prod-vpc",
    vpcId: "vpc-0a91f3e2c84d12b09",
    region: "us-east-1",
  },
  {
    value: "vpc-0f42d8b1a91e77c10|us-west-2",
    label: "vpc-0f42d8b1a91e77c10 (us-west-2) - staging-vpc",
    vpcId: "vpc-0f42d8b1a91e77c10",
    region: "us-west-2",
  },
  {
    value: "vpc-0a1b2c3d4e5f60708|us-east-1",
    label: "vpc-0a1b2c3d4e5f60708 (us-east-1) - default",
    vpcId: "vpc-0a1b2c3d4e5f60708",
    region: "us-east-1",
  },
];

const SECONDARY_PILL_BTN =
  "px-4 py-1.5 rounded-full text-xs font-bold bg-white dark:bg-[#16202c] border border-[#5f6b7a] text-[#000716] dark:border-[#8d99a8] dark:text-[#eaeded] hover:bg-[#f2f3f3] dark:hover:bg-[#1f2d3d] disabled:border-[#9ba7b6] disabled:text-[#9ba7b6] dark:disabled:border-[#3d4d5e] dark:disabled:text-[#5f6b7a] disabled:hover:bg-white dark:disabled:hover:bg-[#16202c] disabled:cursor-not-allowed transition-colors cursor-pointer";

const PRIMARY_PILL_BTN =
  "px-5 py-1.5 rounded-full text-xs font-bold bg-[#ec7211] hover:bg-[#eb5f07] dark:bg-[#ff9900] dark:hover:bg-[#ec7211] text-white dark:text-[#0f141a] transition-colors cursor-pointer";

export function HostedZonesClient() {
  const router = useRouter();
  const { notify, refreshAwsContext } = useConsole();

  const [zones, setZones] = useState<HostedZone[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters, sorting, pagination
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [zoneTypeFilter, setZoneTypeFilter] = useState<"ALL" | ZoneType>("ALL");
  const [sortBy, setSortBy] = useState<SortColumn>("created_at");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modals & popovers
  const [shortcutsModalOpen, setShortcutsModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Selection
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Modals
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<HostedZone | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<HostedZone | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

  // Form states
  const [formDomain, setFormDomain] = useState("");
  const [formType, setFormType] = useState<ZoneType>("Public");
  const [formComment, setFormComment] = useState("");
  const [formVpcId, setFormVpcId] = useState("vpc-0a91f3e2c84d12b09");
  const [formVpcRegion, setFormVpcRegion] = useState("us-east-1");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Delete confirmation input
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [bulkConfirmText, setBulkConfirmText] = useState("");

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 220);
    return () => clearTimeout(t);
  }, [search]);

  const fetchZones = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listHostedZones({
        search: debouncedSearch,
        zone_type: zoneTypeFilter,
        sort_by: sortBy,
        sort_dir: sortDir,
        page,
        page_size: pageSize,
      });
      setZones(res.items);
      setTotal(res.total);
      setTotalPages(res.total_pages);
      setSelectedIds((prev) =>
        prev.filter((id) => res.items.some((z) => z.id === id))
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to load hosted zones. Check that FastAPI backend is running."
      );
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, zoneTypeFilter, sortBy, sortDir, page, pageSize]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void fetchZones();
    });
    return () => {
      active = false;
    };
  }, [fetchZones]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    setSelectedIds([]);
    await Promise.all([
      fetchZones(),
      new Promise((resolve) => setTimeout(resolve, 350)),
    ]);
    setIsRefreshing(false);
  };

  const openCreateModal = useCallback(() => {
    setFormDomain("");
    setFormType("Public");
    setFormComment("");
    setFormVpcId("vpc-0a91f3e2c84d12b09");
    setFormVpcRegion("us-east-1");
    setFormError(null);
    setCreateOpen(true);
  }, []);

  // Keyboard shortcuts: '/' focuses search, 'n' opens Create Hosted Zone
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
        createOpen ||
        editTarget ||
        deleteTarget ||
        bulkDeleteOpen ||
        shortcutsModalOpen
      ) {
        return;
      }

      if (e.key === "/") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key.toLowerCase() === "n") {
        e.preventDefault();
        openCreateModal();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    createOpen,
    editTarget,
    deleteTarget,
    bulkDeleteOpen,
    shortcutsModalOpen,
    openCreateModal,
  ]);

  const openEditModal = (zone: HostedZone) => {
    setFormType(zone.zone_type);
    setFormComment(zone.comment);
    setFormVpcId(zone.vpc_id || "vpc-0a91f3e2c84d12b09");
    setFormVpcRegion(zone.vpc_region || "us-east-1");
    setFormError(null);
    setEditTarget(zone);
  };

  const openDeleteModal = (zone: HostedZone) => {
    setDeleteConfirmText("");
    setFormError(null);
    setDeleteTarget(zone);
  };

  const handleSort = (col: SortColumn) => {
    if (sortBy === col) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(col);
      setSortDir(col === "domain_name" ? "asc" : "desc");
    }
    setPage(1);
  };

  const renderSortIcon = (col: SortColumn) => {
    if (sortBy !== col) return <ArrowUpDown className="w-3.5 h-3.5 opacity-40" />;
    return sortDir === "asc" ? (
      <ArrowUp className="w-3.5 h-3.5 text-[#0972d3] dark:text-[#539fe5]" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-[#0972d3] dark:text-[#539fe5]" />
    );
  };

  const allOnPageSelected = useMemo(
    () => zones.length > 0 && zones.every((z) => selectedIds.includes(z.id)),
    [zones, selectedIds]
  );

  const toggleAllOnPage = () => {
    if (allOnPageSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(zones.map((z) => z.id));
    }
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCopyId = (id: string) => {
    navigator.clipboard?.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1600);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      const created = await api.createHostedZone({
        domain_name: formDomain,
        zone_type: formType,
        comment: formComment,
        vpc_id: formType === "Private" ? formVpcId : undefined,
        vpc_region: formType === "Private" ? formVpcRegion : undefined,
      });
      setCreateOpen(false);
      notify({
        type: "success",
        title: `Hosted zone "${created.domain_name}" created.`,
        message: `Assigned ID ${created.id} with default NS and SOA records.`,
      });
      await fetchZones();
      refreshAwsContext();
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : "Failed to create hosted zone."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setFormError(null);
    setSubmitting(true);
    try {
      const updated = await api.updateHostedZone(editTarget.id, {
        zone_type: formType,
        comment: formComment,
        vpc_id: formType === "Private" ? formVpcId : undefined,
        vpc_region: formType === "Private" ? formVpcRegion : undefined,
      });
      setEditTarget(null);
      notify({
        type: "success",
        title: `Hosted zone "${updated.domain_name}" updated.`,
      });
      await fetchZones();
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : "Failed to update hosted zone."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const isSingleDeleteConfirmed = Boolean(
    deleteTarget &&
      (deleteConfirmText.trim().toLowerCase() === "delete" ||
        deleteConfirmText.trim().toLowerCase() === deleteTarget.domain_name)
  );

  const handleDeleteConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteTarget || !isSingleDeleteConfirmed) return;

    setSubmitting(true);
    setFormError(null);
    try {
      await api.deleteHostedZone(deleteTarget.id);
      const deletedDomain = deleteTarget.domain_name;
      setDeleteTarget(null);
      setSelectedIds((prev) => prev.filter((id) => id !== deleteTarget.id));
      notify({
        type: "success",
        title: `Hosted zone "${deletedDomain}" deleted.`,
        message: "All associated DNS records were removed.",
      });
      await fetchZones();
      refreshAwsContext();
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : "Failed to delete hosted zone."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const isBulkDeleteConfirmed = bulkConfirmText.trim().toLowerCase() === "delete";

  const handleBulkDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isBulkDeleteConfirmed) return;
    setSubmitting(true);
    try {
      const res = await api.bulkDeleteHostedZones(selectedIds);
      setBulkDeleteOpen(false);
      setSelectedIds([]);
      notify({
        type: "success",
        title: `Deleted ${res.deleted_count} hosted zone(s).`,
      });
      await fetchZones();
      refreshAwsContext();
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

  const selectedSingleZone =
    selectedIds.length === 1
      ? zones.find((z) => z.id === selectedIds[0]) || null
      : null;

  return (
    <ConsoleShell
      breadcrumbs={[{ label: "Hosted zones" }]}
      infoTitle="Hosted zones"
      infoDescription="A hosted zone is a container for DNS records that define how you want to route traffic for a domain, such as example.com, and its subdomains."
    >
      <div className="space-y-4">
        {/* Main Cloudscape Table Card (rounded-lg, border #d5dbdb, shadow-none) */}
        <div className="bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] rounded-lg shadow-none">
          {/* Header & Pill Action Bar */}
          <div className="px-5 py-4 border-b border-[#e9ebed] dark:border-[#2a3848] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div>
              <h1 className="text-[20px] font-bold tracking-tight flex items-center gap-2 text-[#000716] dark:text-[#eaeded]">
                Hosted zones
                <span className="text-base font-normal text-[#5f6b7a] dark:text-[#9ba7b6]">
                  ({total})
                </span>
              </h1>
              <p className="text-xs text-[#5f6b7a] dark:text-[#9ba7b6] mt-0.5">
                A hosted zone is a container for records that define how you want to route traffic for a domain and its subdomains.
              </p>
            </div>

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
                    isRefreshing || loading ? "animate-spin" : ""
                  }`}
                />
              </button>

              <button
                type="button"
                disabled={!selectedSingleZone}
                onClick={() =>
                  selectedSingleZone &&
                  router.push(`/route53/hosted-zones/${selectedSingleZone.id}`)
                }
                className={SECONDARY_PILL_BTN}
              >
                View details
              </button>

              <button
                type="button"
                disabled={selectedIds.length !== 1}
                onClick={() => selectedSingleZone && openEditModal(selectedSingleZone)}
                className={SECONDARY_PILL_BTN}
              >
                Edit
              </button>

              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={() => {
                  if (selectedSingleZone) {
                    openDeleteModal(selectedSingleZone);
                  } else if (selectedIds.length > 1) {
                    setBulkConfirmText("");
                    setBulkDeleteOpen(true);
                  }
                }}
                className={SECONDARY_PILL_BTN}
              >
                {selectedIds.length > 1 ? `Delete (${selectedIds.length})` : "Delete"}
              </button>

              <button
                type="button"
                onClick={openCreateModal}
                className={PRIMARY_PILL_BTN}
              >
                Create hosted zone
              </button>
            </div>
          </div>

          {/* Search, Type Filter & Table Controls Row */}
          <div className="px-5 py-3 border-b border-[#e9ebed] dark:border-[#2a3848] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 max-w-md">
                <Search className="w-3.5 h-3.5 text-[#5f6b7a] dark:text-[#9ba7b6] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Find hosted zone by domain, ID, or comment"
                  className="w-full h-8 pl-8 pr-3 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] text-xs focus:outline-none focus:ring-2 focus:ring-[#0972d3]"
                />
              </div>

              <CloudscapeSelect
                ariaLabel="Filter by zone type"
                value={zoneTypeFilter}
                onChange={(val) => {
                  setZoneTypeFilter(val as "ALL" | ZoneType);
                  setPage(1);
                }}
                className="w-36"
                options={[
                  { value: "ALL", label: "All types" },
                  { value: "Public", label: "Public" },
                  { value: "Private", label: "Private" },
                ]}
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

            {/* Pagination & Preferences */}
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
                      ariaLabel="Rows per page"
                      value={String(pageSize)}
                      onChange={(val) => {
                        setPageSize(Number(val));
                        setPage(1);
                        setSettingsOpen(false);
                      }}
                      className="w-full"
                      options={[
                        { value: "5", label: "5 zones" },
                        { value: "10", label: "10 zones" },
                        { value: "25", label: "25 zones" },
                      ]}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          {error && (
            <div className="m-4 p-3 rounded-lg border border-[#d91515] bg-[#fdf3f1] dark:bg-[#2c1518] text-xs text-[#d91515] dark:text-[#ff8a8a]">
              {error}
            </div>
          )}

          {/* Table (no per-row Edit/Delete links) */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-[#fafafa] dark:bg-[#121a24] border-b border-[#d5dbdb] dark:border-[#2a3848] text-[#5f6b7a] dark:text-[#9ba7b6] text-xs">
                  <th className="w-10 px-4 py-2.5">
                    <input
                      type="checkbox"
                      checked={allOnPageSelected}
                      onChange={toggleAllOnPage}
                      aria-label="Select all hosted zones on page"
                      className="rounded border-[#879596] accent-[#0972d3] cursor-pointer"
                    />
                  </th>
                  <th className="px-3 py-2.5 font-bold">
                    <button
                      type="button"
                      onClick={() => handleSort("domain_name")}
                      className="inline-flex items-center gap-1 hover:text-[#000716] dark:hover:text-white cursor-pointer"
                    >
                      Hosted zone name {renderSortIcon("domain_name")}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 font-bold">
                    <button
                      type="button"
                      onClick={() => handleSort("zone_type")}
                      className="inline-flex items-center gap-1 hover:text-[#000716] dark:hover:text-white cursor-pointer"
                    >
                      Type {renderSortIcon("zone_type")}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 font-bold">
                    <button
                      type="button"
                      onClick={() => handleSort("record_count")}
                      className="inline-flex items-center gap-1 hover:text-[#000716] dark:hover:text-white cursor-pointer"
                    >
                      Record count {renderSortIcon("record_count")}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 font-bold">Comment</th>
                  <th className="px-3 py-2.5 font-bold">
                    <button
                      type="button"
                      onClick={() => handleSort("id")}
                      className="inline-flex items-center gap-1 hover:text-[#000716] dark:hover:text-white cursor-pointer"
                    >
                      Hosted zone ID {renderSortIcon("id")}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e9ebed] dark:divide-[#2a3848]">
                {loading && zones.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-10 text-center text-xs text-[#5f6b7a] dark:text-[#9ba7b6]"
                    >
                      Loading hosted zones...
                    </td>
                  </tr>
                ) : zones.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center">
                      <div className="text-sm font-semibold mb-1">
                        No hosted zones found
                      </div>
                      <p className="text-xs text-[#5f6b7a] dark:text-[#9ba7b6] mb-3">
                        {debouncedSearch || zoneTypeFilter !== "ALL"
                          ? "Try clearing your search or filter criteria."
                          : "Create your first hosted zone to start managing DNS records."}
                      </p>
                      {debouncedSearch || zoneTypeFilter !== "ALL" ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSearch("");
                            setZoneTypeFilter("ALL");
                            setPage(1);
                          }}
                          className={SECONDARY_PILL_BTN}
                        >
                          Clear filter
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={openCreateModal}
                          className={PRIMARY_PILL_BTN}
                        >
                          Create hosted zone
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  zones.map((zone) => {
                    const checked = selectedIds.includes(zone.id);
                    return (
                      <tr
                        key={zone.id}
                        className={`transition-colors ${
                          checked
                            ? "bg-[#f2f8fd] dark:bg-[#1b2b3b]/60"
                            : "hover:bg-[#fafafa] dark:hover:bg-[#1b2634]"
                        }`}
                      >
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleRow(zone.id)}
                            aria-label={`Select ${zone.domain_name}`}
                            className="rounded border-[#879596] accent-[#0972d3] cursor-pointer"
                          />
                        </td>
                        <td className="px-3 py-3">
                          <Link
                            href={`/route53/hosted-zones/${zone.id}`}
                            className="text-[#0972d3] hover:text-[#033160] dark:text-[#539fe5] dark:hover:text-[#7bbef9] hover:underline font-bold"
                          >
                            {zone.domain_name}
                          </Link>
                        </td>
                        <td className="px-3 py-3">
                          <span className="inline-flex items-center gap-1.5 text-[#000716] dark:text-[#eaeded]">
                            {zone.zone_type === "Public" ? (
                              <Globe className="w-3.5 h-3.5 text-[#5f6b7a] dark:text-[#9ba7b6] shrink-0" />
                            ) : (
                              <Lock className="w-3.5 h-3.5 text-[#5f6b7a] dark:text-[#9ba7b6] shrink-0" />
                            )}
                            <span>{zone.zone_type}</span>
                          </span>
                        </td>
                        <td className="px-3 py-3 font-mono text-xs">{zone.record_count}</td>
                        <td className="px-3 py-3 text-xs text-[#5f6b7a] dark:text-[#9ba7b6] max-w-md truncate">
                          {zone.comment || "–"}
                        </td>
                        <td className="px-3 py-3 font-mono text-xs">
                          <div className="inline-flex items-center gap-1.5">
                            <span>{zone.id}</span>
                            <button
                              type="button"
                              onClick={() => handleCopyId(zone.id)}
                              className="text-[#5f6b7a] hover:text-[#0972d3] dark:hover:text-[#539fe5] inline-flex items-center gap-1 cursor-pointer"
                              title="Copy Hosted Zone ID"
                              aria-label={`Copy ${zone.id}`}
                            >
                              {copiedId === zone.id ? (
                                <Check className="w-3.5 h-3.5 text-[#037f0c]" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Keyboard Shortcuts Modal */}
      <Modal
        open={shortcutsModalOpen}
        onClose={() => setShortcutsModalOpen(false)}
        title="Keyboard shortcuts"
        subtitle="Navigate and act quickly in the Route 53 Console."
      >
        <div className="space-y-2.5 text-xs">
          <div className="flex justify-between py-1.5 border-b border-[#e9ebed] dark:border-[#2a3848]">
            <span>Focus global AWS search</span>
            <kbd className="px-2 py-0.5 rounded border border-[#d5dbdb] dark:border-[#3d4d5e] font-mono">Alt+S</kbd>
          </div>
          <div className="flex justify-between py-1.5 border-b border-[#e9ebed] dark:border-[#2a3848]">
            <span>Focus hosted zones filter</span>
            <kbd className="px-2 py-0.5 rounded border border-[#d5dbdb] dark:border-[#3d4d5e] font-mono">/</kbd>
          </div>
          <div className="flex justify-between py-1.5 border-b border-[#e9ebed] dark:border-[#2a3848]">
            <span>Open Create hosted zone</span>
            <kbd className="px-2 py-0.5 rounded border border-[#d5dbdb] dark:border-[#3d4d5e] font-mono">n</kbd>
          </div>
          <div className="flex justify-between py-1.5">
            <span>Close modal / drawer</span>
            <kbd className="px-2 py-0.5 rounded border border-[#d5dbdb] dark:border-[#3d4d5e] font-mono">Esc</kbd>
          </div>
        </div>
      </Modal>

      {/* Create Hosted Zone Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create hosted zone"
        subtitle="Creates an AWS-style Hosted Zone ID and provisions default NS (4) and SOA records."
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
          {formError && (
            <div className="p-3 rounded-lg border border-[#d91515] bg-[#fdf3f1] dark:bg-[#2c1518] text-[#d91515] dark:text-[#ff8a8a]">
              {formError}
            </div>
          )}

          <div>
            <label className="block font-bold mb-1">Domain name</label>
            <input
              type="text"
              required
              autoFocus
              value={formDomain}
              onChange={(e) => setFormDomain(e.target.value)}
              placeholder="example.com"
              className="w-full px-3 py-2 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] focus:outline-none focus:ring-2 focus:ring-[#0972d3]"
            />
            <p className="text-[11px] text-[#5f6b7a] dark:text-[#9ba7b6] mt-1">
              Normalized automatically (e.g., <code className="font-mono">Example.COM.</code> →{" "}
              <code className="font-mono">example.com</code>).
            </p>
          </div>

          <div>
            <label className="block font-bold mb-1">Description / Comment (optional)</label>
            <input
              type="text"
              maxLength={256}
              value={formComment}
              onChange={(e) => setFormComment(e.target.value)}
              placeholder="Production DNS zone for web and API traffic"
              className="w-full px-3 py-2 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] focus:outline-none focus:ring-2 focus:ring-[#0972d3]"
            />
          </div>

          <div>
            <label className="block font-bold mb-1.5">Type</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(["Public", "Private"] as ZoneType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setFormType(t)}
                  className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                    formType === t
                      ? "border-[#0972d3] bg-[#f2f8fd] dark:bg-[#1b2b3b] dark:border-[#539fe5]"
                      : "border-[#d5dbdb] dark:border-[#2a3848] hover:border-[#879596]"
                  }`}
                >
                  <div className="font-bold inline-flex items-center gap-1.5">
                    {t === "Public" ? (
                      <Globe className="w-3.5 h-3.5 text-[#0972d3] dark:text-[#539fe5] shrink-0" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-[#5f6b7a] dark:text-[#9ba7b6] shrink-0" />
                    )}
                    <span>{t} hosted zone</span>
                  </div>
                  <p className="text-[11px] text-[#5f6b7a] dark:text-[#9ba7b6] mt-1">
                    {t === "Public"
                      ? "Determines how traffic is routed on the internet."
                      : "Routes traffic inside one or more Amazon VPCs."}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {formType === "Private" && (
            <div className="p-3.5 rounded-lg border border-[#e9ebed] dark:border-[#2a3848] bg-[#fafafa] dark:bg-[#121a24] space-y-2">
              <label className="block font-bold">
                VPCs to associate
              </label>
              <CloudscapeSelect
                ariaLabel="VPCs to associate"
                value={`${formVpcId}|${formVpcRegion}`}
                onChange={(val) => {
                  const [id, region] = val.split("|");
                  setFormVpcId(id);
                  setFormVpcRegion(region);
                }}
                className="w-full"
                options={MOCK_VPCS.map((v) => ({
                  value: v.value,
                  label: v.label,
                }))}
              />
              <p className="text-[11px] text-[#5f6b7a] dark:text-[#9ba7b6]">
                Select the Amazon VPC to associate with this private hosted zone.
              </p>
            </div>
          )}

          <div className="pt-2 flex justify-end gap-2 border-t border-[#e9ebed] dark:border-[#2a3848]">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className={SECONDARY_PILL_BTN}
            >
              Cancel
            </button>
            <button type="submit" disabled={submitting} className={PRIMARY_PILL_BTN}>
              {submitting ? "Creating..." : "Create hosted zone"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Hosted Zone Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={`Edit hosted zone · ${editTarget?.domain_name || ""}`}
        subtitle={editTarget ? `Hosted zone ID: ${editTarget.id}` : undefined}
      >
        <form onSubmit={handleEditSubmit} className="space-y-4 text-xs">
          {formError && (
            <div className="p-3 rounded-lg border border-[#d91515] bg-[#fdf3f1] dark:bg-[#2c1518] text-[#d91515] dark:text-[#ff8a8a]">
              {formError}
            </div>
          )}

          <div>
            <label className="block font-bold mb-1">Zone Type</label>
            <CloudscapeSelect
              ariaLabel="Zone Type"
              value={formType}
              onChange={(val) => setFormType(val as ZoneType)}
              className="w-full"
              options={[
                { value: "Public", label: "Public" },
                { value: "Private", label: "Private" },
              ]}
            />
          </div>

          {formType === "Private" && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">VPC ID</label>
                <input
                  type="text"
                  value={formVpcId}
                  onChange={(e) => setFormVpcId(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">VPC Region</label>
                <input
                  type="text"
                  value={formVpcRegion}
                  onChange={(e) => setFormVpcRegion(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] font-mono"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block font-bold mb-1">Comment</label>
            <textarea
              rows={3}
              maxLength={256}
              value={formComment}
              onChange={(e) => setFormComment(e.target.value)}
              className="w-full px-3 py-2 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a]"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2 border-t border-[#e9ebed] dark:border-[#2a3848]">
            <button
              type="button"
              onClick={() => setEditTarget(null)}
              className={SECONDARY_PILL_BTN}
            >
              Cancel
            </button>
            <button type="submit" disabled={submitting} className={PRIMARY_PILL_BTN}>
              {submitting ? "Saving..." : "Save changes"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Hosted Zone Modal (bg-[#fdf3f1] border-[#d91515] + disabled until typed) */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete hosted zone"
      >
        <form onSubmit={handleDeleteConfirm} className="space-y-4 text-xs">
          {deleteTarget && (
            <div className="p-3 rounded-lg border border-[#d91515] bg-[#fdf3f1] dark:bg-[#2c1518] flex items-start gap-2 text-[#000716] dark:text-[#eaeded]">
              <AlertTriangle className="w-4 h-4 mt-[2px] shrink-0 text-[#d91515]" />
              <div className="space-y-1">
                <div className="font-bold">
                  Deleting this hosted zone can immediately impact live traffic.
                </div>
                <div>
                  Domain: <strong className="font-mono">{deleteTarget.domain_name}</strong> · ID:{" "}
                  <strong className="font-mono">{deleteTarget.id}</strong> ·{" "}
                  <strong>{deleteTarget.record_count}</strong> records will be deleted.
                </div>
              </div>
            </div>
          )}

          {formError && (
            <div className="text-[#d91515] dark:text-[#ff8a8a] font-medium">
              {formError}
            </div>
          )}

          <div>
            <label className="block font-bold mb-1">
              Type <code className="font-mono px-1 py-0.5 bg-[#eaeded] dark:bg-[#232f3e] rounded">delete</code> or{" "}
              <code className="font-mono px-1 py-0.5 bg-[#eaeded] dark:bg-[#232f3e] rounded">{deleteTarget?.domain_name}</code> to confirm
            </label>
            <input
              type="text"
              autoFocus
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="delete"
              className="w-full px-3 py-2 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a]"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2 border-t border-[#e9ebed] dark:border-[#2a3848]">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className={SECONDARY_PILL_BTN}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isSingleDeleteConfirmed || submitting}
              className="px-5 py-1.5 rounded-full font-bold bg-[#d91515] hover:bg-[#b51212] disabled:bg-[#f2f3f3] disabled:text-[#9ba7b6] dark:disabled:bg-[#232f3e] dark:disabled:text-[#5f6b7a] text-white disabled:cursor-not-allowed cursor-pointer"
            >
              {submitting ? "Deleting..." : "Delete"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Bulk Delete Zones Modal */}
      <Modal
        open={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        title={`Delete ${selectedIds.length} hosted zones`}
      >
        <form onSubmit={handleBulkDelete} className="space-y-4 text-xs">
          <div className="p-3 rounded-lg border border-[#d91515] bg-[#fdf3f1] dark:bg-[#2c1518] flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 mt-[2px] shrink-0 text-[#d91515]" />
            <span>
              Deleting <strong>{selectedIds.length}</strong> selected hosted zones and all associated DNS records can impact live traffic.
            </span>
          </div>

          <div>
            <label className="block font-bold mb-1">
              Type <code className="font-mono px-1 py-0.5 bg-[#eaeded] dark:bg-[#232f3e] rounded">delete</code> to confirm
            </label>
            <input
              type="text"
              autoFocus
              value={bulkConfirmText}
              onChange={(e) => setBulkConfirmText(e.target.value)}
              placeholder="delete"
              className="w-full px-3 py-2 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a]"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2 border-t border-[#e9ebed] dark:border-[#2a3848]">
            <button
              type="button"
              onClick={() => setBulkDeleteOpen(false)}
              className={SECONDARY_PILL_BTN}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isBulkDeleteConfirmed || submitting}
              className="px-5 py-1.5 rounded-full font-bold bg-[#d91515] hover:bg-[#b51212] disabled:bg-[#f2f3f3] disabled:text-[#9ba7b6] text-white disabled:cursor-not-allowed cursor-pointer"
            >
              {submitting ? "Deleting..." : "Delete selected"}
            </button>
          </div>
        </form>
      </Modal>
    </ConsoleShell>
  );
}
