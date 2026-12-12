"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  Globe,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useConsole } from "@/context/ConsoleContext";
import { ConsoleShell } from "@/components/ConsoleShell";
import { Modal } from "@/components/Modal";
import type { HostedZone, ZoneType } from "@/types/route53";

type SortColumn = "domain_name" | "zone_type" | "record_count" | "created_at" | "id";

export function HostedZonesClient() {
  const { notify, refreshAwsContext } = useConsole();

  const [zones, setZones] = useState<HostedZone[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters, sorting, pagination
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [zoneTypeFilter, setZoneTypeFilter] = useState<"ALL" | ZoneType>("ALL");
  const [sortBy, setSortBy] = useState<SortColumn>("created_at");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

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
      if (active) {
        void fetchZones();
      }
    });
    return () => {
      active = false;
    };
  }, [fetchZones]);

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
      if (createOpen || editTarget || deleteTarget || bulkDeleteOpen) return;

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
  }, [createOpen, editTarget, deleteTarget, bulkDeleteOpen, openCreateModal]);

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
        message: `Assigned ID ${created.id} with default NS (4) and SOA records.`,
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

  const handleDeleteConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteTarget) return;
    const valid =
      deleteConfirmText.trim() === "delete" ||
      deleteConfirmText.trim().toLowerCase() === deleteTarget.domain_name;
    if (!valid) {
      setFormError(
        `Type "delete" or "${deleteTarget.domain_name}" to confirm deletion.`
      );
      return;
    }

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

  const handleBulkDelete = async () => {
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

  const publicCount = zones.filter((z) => z.zone_type === "Public").length;
  const privateCount = zones.filter((z) => z.zone_type === "Private").length;

  return (
    <ConsoleShell breadcrumbs={[{ label: "Hosted zones" }]}>
      <div className="space-y-4">
        {/* Summary Banner */}
        <div className="bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] rounded shadow-xs px-5 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight flex items-center gap-2">
              Hosted zones
              <span className="text-sm font-normal text-[#5f6b7a] dark:text-[#9ba7b6]">
                ({total})
              </span>
            </h1>
            <p className="text-xs text-[#5f6b7a] dark:text-[#9ba7b6] mt-0.5">
              A hosted zone is a container for records that define how you want to route traffic for a domain and its subdomains.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div className="px-3 py-1.5 rounded bg-[#f8f9fa] dark:bg-[#121a24] border border-[#eaeded] dark:border-[#2a3848]">
              <span className="text-[#5f6b7a] dark:text-[#9ba7b6]">Showing: </span>
              <span className="font-semibold">{publicCount} Public</span>
              <span className="mx-1.5 text-[#879596]">·</span>
              <span className="font-semibold">{privateCount} Private</span>
            </div>
          </div>
        </div>

        {/* Main Table Container */}
        <div className="bg-white dark:bg-[#16202c] border border-[#d5dbdb] dark:border-[#2a3848] rounded shadow-xs">
          {/* Action Header */}
          <div className="px-4 py-3 border-b border-[#eaeded] dark:border-[#2a3848] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={fetchZones}
                className="p-1.5 rounded border border-[#879596] dark:border-[#3d4d5e] hover:bg-[#f2f3f3] dark:hover:bg-[#1f2d3d] cursor-pointer"
                title="Refresh hosted zones"
                aria-label="Refresh hosted zones"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              </button>

              <button
                type="button"
                disabled={!selectedSingleZone}
                onClick={() => selectedSingleZone && openEditModal(selectedSingleZone)}
                className="px-3 py-1.5 rounded text-xs font-semibold border border-[#879596] dark:border-[#3d4d5e] hover:bg-[#f2f3f3] dark:hover:bg-[#1f2d3d] disabled:opacity-45 disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit
              </button>

              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={() => {
                  if (selectedSingleZone) {
                    openDeleteModal(selectedSingleZone);
                  } else if (selectedIds.length > 1) {
                    setBulkDeleteOpen(true);
                  }
                }}
                className="px-3 py-1.5 rounded text-xs font-semibold border border-[#879596] dark:border-[#3d4d5e] hover:bg-[#fdf3f3] dark:hover:bg-[#2c1518] hover:text-[#d91515] hover:border-[#d91515] disabled:opacity-45 disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {selectedIds.length > 1 ? `Delete (${selectedIds.length})` : "Delete"}
              </button>

              <button
                type="button"
                onClick={openCreateModal}
                className="px-3.5 py-1.5 rounded text-xs font-bold bg-[#ec7211] hover:bg-[#dd6b10] dark:bg-[#ff9900] dark:hover:bg-[#ec7211] text-white dark:text-[#0f141a] transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Create hosted zone
              </button>
            </div>

            {/* Search & Filter */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:w-72">
                <Search className="w-3.5 h-3.5 text-[#5f6b7a] dark:text-[#9ba7b6] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Find hosted zone by domain, ID, or comment..."
                  className="w-full h-8 pl-8 pr-3 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] text-xs focus:outline-none focus:ring-2 focus:ring-[#0972d3]"
                />
              </div>

              <select
                aria-label="Filter by zone type"
                value={zoneTypeFilter}
                onChange={(e) => {
                  setZoneTypeFilter(e.target.value as "ALL" | ZoneType);
                  setPage(1);
                }}
                className="h-8 px-2.5 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] text-xs focus:outline-none focus:ring-2 focus:ring-[#0972d3]"
              >
                <option value="ALL">All types</option>
                <option value="Public">Public</option>
                <option value="Private">Private</option>
              </select>
            </div>
          </div>

          {error && (
            <div className="m-4 p-3 rounded border border-[#d91515] bg-[#fdf3f3] dark:bg-[#2c1518] text-xs text-[#d91515] dark:text-[#ff8a8a]">
              {error}
            </div>
          )}

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#fafafa] dark:bg-[#121a24] border-b border-[#d5dbdb] dark:border-[#2a3848] text-[#5f6b7a] dark:text-[#9ba7b6]">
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
                      className="inline-flex items-center gap-1 hover:text-[#16191f] dark:hover:text-white cursor-pointer"
                    >
                      Hosted zone name {renderSortIcon("domain_name")}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 font-bold">
                    <button
                      type="button"
                      onClick={() => handleSort("zone_type")}
                      className="inline-flex items-center gap-1 hover:text-[#16191f] dark:hover:text-white cursor-pointer"
                    >
                      Type {renderSortIcon("zone_type")}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 font-bold">
                    <button
                      type="button"
                      onClick={() => handleSort("record_count")}
                      className="inline-flex items-center gap-1 hover:text-[#16191f] dark:hover:text-white cursor-pointer"
                    >
                      Record count {renderSortIcon("record_count")}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 font-bold">Comment</th>
                  <th className="px-3 py-2.5 font-bold">
                    <button
                      type="button"
                      onClick={() => handleSort("id")}
                      className="inline-flex items-center gap-1 hover:text-[#16191f] dark:hover:text-white cursor-pointer"
                    >
                      Hosted zone ID {renderSortIcon("id")}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eaeded] dark:divide-[#2a3848]">
                {loading && zones.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-[#5f6b7a] dark:text-[#9ba7b6]">
                      Loading hosted zones...
                    </td>
                  </tr>
                ) : zones.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center">
                      <div className="text-sm font-semibold mb-1">No hosted zones found</div>
                      <p className="text-xs text-[#5f6b7a] dark:text-[#9ba7b6] mb-3">
                        {debouncedSearch || zoneTypeFilter !== "ALL"
                          ? "Try clearing your search or filter criteria."
                          : "Create your first hosted zone to start managing DNS records."}
                      </p>
                      <button
                        type="button"
                        onClick={openCreateModal}
                        className="px-3.5 py-1.5 rounded text-xs font-bold bg-[#ec7211] text-white dark:bg-[#ff9900] dark:text-[#0f141a] cursor-pointer"
                      >
                        Create hosted zone
                      </button>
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
                        <td className="px-3 py-3 font-medium">
                          <Link
                            href={`/hosted-zones/${zone.id}`}
                            className="text-[#0972d3] dark:text-[#539fe5] hover:underline font-semibold"
                          >
                            {zone.domain_name}
                          </Link>
                        </td>
                        <td className="px-3 py-3">
                          {zone.zone_type === "Public" ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#e7f3ff] dark:bg-[#15293f] text-[#0972d3] dark:text-[#7bbef9] border border-[#0972d3]/25">
                              <Globe className="w-3 h-3" />
                              Public
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#f3effc] dark:bg-[#271e3f] text-[#6d28d9] dark:text-[#c4b5fd] border border-[#6d28d9]/25">
                              <Lock className="w-3 h-3" />
                              Private
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3 font-mono">{zone.record_count}</td>
                        <td className="px-3 py-3 text-[#5f6b7a] dark:text-[#9ba7b6] max-w-xs truncate">
                          {zone.comment || "–"}
                        </td>
                        <td className="px-3 py-3 font-mono text-[11px]">
                          <div className="inline-flex items-center gap-1.5">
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
                              className="text-[#5f6b7a] hover:text-[#0972d3] dark:hover:text-[#539fe5] cursor-pointer"
                              title="Copy Hosted Zone ID"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditModal(zone)}
                              className="text-[#0972d3] dark:text-[#539fe5] hover:underline font-medium cursor-pointer"
                            >
                              Edit
                            </button>
                            <span className="text-[#d5dbdb] dark:text-[#3d4d5e]">|</span>
                            <button
                              type="button"
                              onClick={() => openDeleteModal(zone)}
                              className="text-[#d91515] dark:text-[#ff8a8a] hover:underline font-medium cursor-pointer"
                            >
                              Delete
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

          {/* Pagination Footer */}
          <div className="px-4 py-3 border-t border-[#eaeded] dark:border-[#2a3848] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[#5f6b7a] dark:text-[#9ba7b6]">
            <div className="flex items-center gap-2">
              <span>
                Page <strong className="text-[#16191f] dark:text-[#eaeded]">{page}</strong> of{" "}
                <strong className="text-[#16191f] dark:text-[#eaeded]">{totalPages}</strong> ({total} total)
              </span>
              <select
                aria-label="Rows per page"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="h-7 px-2 rounded border border-[#d5dbdb] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a]"
              >
                <option value={5}>5 / page</option>
                <option value={10}>10 / page</option>
                <option value={25}>25 / page</option>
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
        </div>
      </div>

      {/* Create Hosted Zone Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create hosted zone"
        subtitle="Creates an AWS-style Hosted Zone ID and provisions default NS (4) and SOA records."
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
          {formError && (
            <div className="p-3 rounded border border-[#d91515] bg-[#fdf3f3] dark:bg-[#2c1518] text-[#d91515] dark:text-[#ff8a8a]">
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
                  className={`p-3 rounded border text-left transition-all cursor-pointer ${
                    formType === t
                      ? "border-[#0972d3] bg-[#f2f8fd] dark:bg-[#1b2b3b] dark:border-[#539fe5]"
                      : "border-[#d5dbdb] dark:border-[#2a3848] hover:border-[#879596]"
                  }`}
                >
                  <div className="font-bold flex items-center gap-1.5">
                    {t === "Public" ? (
                      <Globe className="w-3.5 h-3.5 text-[#0972d3] dark:text-[#539fe5]" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-[#6d28d9] dark:text-[#c4b5fd]" />
                    )}
                    {t} hosted zone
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
            <div className="grid grid-cols-2 gap-3 p-3 rounded border border-[#eaeded] dark:border-[#2a3848] bg-[#f8f9fa] dark:bg-[#121a24]">
              <div>
                <label className="block font-semibold mb-1">VPC ID (mocked)</label>
                <input
                  type="text"
                  value={formVpcId}
                  onChange={(e) => setFormVpcId(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] font-mono text-[11px]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">VPC Region</label>
                <input
                  type="text"
                  value={formVpcRegion}
                  onChange={(e) => setFormVpcRegion(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] font-mono text-[11px]"
                />
              </div>
            </div>
          )}

          <div className="pt-2 flex justify-end gap-2 border-t border-[#eaeded] dark:border-[#2a3848]">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-1.5 rounded font-semibold border border-[#879596] dark:border-[#3d4d5e] hover:bg-[#f2f3f3] dark:hover:bg-[#1f2d3d] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-1.5 rounded font-bold bg-[#ec7211] hover:bg-[#dd6b10] dark:bg-[#ff9900] dark:hover:bg-[#ec7211] text-white dark:text-[#0f141a] disabled:opacity-60 cursor-pointer"
            >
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
            <div className="p-3 rounded border border-[#d91515] bg-[#fdf3f3] dark:bg-[#2c1518] text-[#d91515] dark:text-[#ff8a8a]">
              {formError}
            </div>
          )}

          <div>
            <label className="block font-bold mb-1">Zone Type</label>
            <select
              value={formType}
              onChange={(e) => setFormType(e.target.value as ZoneType)}
              className="w-full px-3 py-2 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a]"
            >
              <option value="Public">Public</option>
              <option value="Private">Private</option>
            </select>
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

          <div className="pt-2 flex justify-end gap-2 border-t border-[#eaeded] dark:border-[#2a3848]">
            <button
              type="button"
              onClick={() => setEditTarget(null)}
              className="px-4 py-1.5 rounded font-semibold border border-[#879596] dark:border-[#3d4d5e] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-1.5 rounded font-bold bg-[#ec7211] hover:bg-[#dd6b10] dark:bg-[#ff9900] text-white dark:text-[#0f141a] cursor-pointer"
            >
              {submitting ? "Saving..." : "Save changes"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Hosted Zone Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete hosted zone"
        subtitle="This action permanently deletes the hosted zone and cascades deletion of all DNS records."
      >
        <form onSubmit={handleDeleteConfirm} className="space-y-4 text-xs">
          {deleteTarget && (
            <div className="p-3 rounded border border-[#d91515]/50 bg-[#fdf3f3] dark:bg-[#2c1518] space-y-1">
              <div>
                Domain: <strong className="font-mono">{deleteTarget.domain_name}</strong>
              </div>
              <div>
                Hosted zone ID: <strong className="font-mono">{deleteTarget.id}</strong>
              </div>
              <div>
                Records to be cascaded: <strong>{deleteTarget.record_count}</strong>
              </div>
            </div>
          )}

          {formError && (
            <div className="text-[#d91515] dark:text-[#ff8a8a] font-medium">{formError}</div>
          )}

          <div>
            <label className="block font-bold mb-1">
              To confirm deletion, type <code className="font-mono px-1 py-0.5 bg-[#eaeded] dark:bg-[#232f3e] rounded">delete</code> or{" "}
              <code className="font-mono px-1 py-0.5 bg-[#eaeded] dark:bg-[#232f3e] rounded">{deleteTarget?.domain_name}</code>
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

          <div className="pt-2 flex justify-end gap-2 border-t border-[#eaeded] dark:border-[#2a3848]">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="px-4 py-1.5 rounded font-semibold border border-[#879596] dark:border-[#3d4d5e] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-1.5 rounded font-bold bg-[#d91515] hover:bg-[#b51212] text-white cursor-pointer"
            >
              {submitting ? "Deleting..." : "Delete hosted zone"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Bulk Delete Zones Modal */}
      <Modal
        open={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        title={`Delete ${selectedIds.length} hosted zones`}
        subtitle="All selected hosted zones and their DNS records will be permanently removed."
      >
        <div className="space-y-4 text-xs">
          <p>
            Are you sure you want to delete <strong>{selectedIds.length}</strong> selected hosted zones?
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
    </ConsoleShell>
  );
}
