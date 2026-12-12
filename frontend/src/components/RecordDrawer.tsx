"use client";

import React, { useMemo } from "react";
import { AlertTriangle, X } from "lucide-react";
import { CloudscapeSelect } from "@/components/CloudscapeSelect";
import {
  PRIMARY_PILL_BTN,
  SECONDARY_PILL_BTN,
} from "@/components/CloudscapeButtons";
import {
  CREATABLE_RECORD_TYPES,
  RECORD_TYPE_GUIDES,
} from "@/lib/recordGuidance";
import type { CreatableRecordType, DNSRecord, HostedZone } from "@/types/route53";

interface RecordDrawerProps {
  open: boolean;
  zone: HostedZone | null;
  editingRecord: DNSRecord | null;
  recNameInput: string;
  recType: CreatableRecordType;
  recTtl: number;
  recValuesText: string;
  recIsAlias: boolean;
  recAliasTarget: string;
  recError: string | null;
  submitting: boolean;
  onClose: () => void;
  onChangeName: (v: string) => void;
  onChangeType: (v: CreatableRecordType) => void;
  onChangeTtl: (v: number) => void;
  onChangeValues: (v: string) => void;
  onChangeIsAlias: (v: boolean) => void;
  onChangeAliasTarget: (v: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function RecordDrawer({
  open,
  zone,
  editingRecord,
  recNameInput,
  recType,
  recTtl,
  recValuesText,
  recIsAlias,
  recAliasTarget,
  recError,
  submitting,
  onClose,
  onChangeName,
  onChangeType,
  onChangeTtl,
  onChangeValues,
  onChangeIsAlias,
  onChangeAliasTarget,
  onSubmit,
}: RecordDrawerProps) {
  const guide = RECORD_TYPE_GUIDES[recType];

  const resolvedFqdnPreview = useMemo(() => {
    if (!zone) return "";
    const trimmed = recNameInput.trim().toLowerCase().replace(/\.$/, "");
    if (!trimmed || trimmed === "@") return zone.domain_name;
    if (trimmed === zone.domain_name || trimmed.endsWith(`.${zone.domain_name}`)) {
      return trimmed;
    }
    return `${trimmed}.${zone.domain_name}`;
  }, [recNameInput, zone]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45"
      role="dialog"
      aria-modal="true"
      aria-label={editingRecord ? "Edit record" : "Create record"}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl h-full bg-white dark:bg-[#16202c] border-l border-[#d5dbdb] dark:border-[#2a3848] shadow-2xl flex flex-col">
        <div className="px-6 py-4 border-b border-[#e9ebed] dark:border-[#2a3848] bg-[#fafafa] dark:bg-[#121a24] flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[18px] font-bold text-[#000716] dark:text-[#eaeded]">
              {editingRecord ? "Edit record" : "Create record"}
            </h2>
            <p className="text-xs text-[#5f6b7a] dark:text-[#9ba7b6] mt-0.5">
              Hosted zone: <strong className="font-mono">{zone?.domain_name}</strong> ({zone?.id})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded hover:bg-[#eaeded] dark:hover:bg-[#1f2d3d] text-[#5f6b7a] dark:text-[#9ba7b6] cursor-pointer"
            aria-label="Close drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
            {recError && (
              <div className="p-3 rounded-lg border border-[#d91515] bg-[#fdf3f1] dark:bg-[#2c1518] flex items-start gap-2 text-[#d91515] dark:text-[#ff8a8a]">
                <AlertTriangle className="w-4 h-4 mt-[1px] shrink-0" />
                <span>{recError}</span>
              </div>
            )}

            <div className="p-4 rounded-lg border border-[#e9ebed] dark:border-[#2a3848] space-y-2">
              <label className="block font-bold text-sm">Record name</label>
              <p className="text-[11px] text-[#5f6b7a] dark:text-[#9ba7b6]">
                Enter a subdomain prefix, or leave blank for the zone apex record.
              </p>
              <div className="flex items-stretch">
                <input
                  type="text"
                  autoFocus
                  value={recNameInput}
                  onChange={(e) => onChangeName(e.target.value)}
                  placeholder={guide.exampleName === "@" ? "" : guide.exampleName}
                  className="flex-1 px-3 py-2 rounded-l border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] focus:outline-none focus:ring-2 focus:ring-[#0972d3]"
                />
                <span className="px-3 py-2 rounded-r border border-l-0 border-[#879596] dark:border-[#3d4d5e] bg-[#f2f3f3] dark:bg-[#121a24] text-[#5f6b7a] dark:text-[#9ba7b6] font-mono flex items-center">
                  .{zone?.domain_name}
                </span>
              </div>
              <div className="text-[11px] text-[#5f6b7a] dark:text-[#9ba7b6]">
                Full DNS name:{" "}
                <code className="font-mono font-bold text-[#000716] dark:text-[#eaeded]">
                  {resolvedFqdnPreview}
                </code>
              </div>
            </div>

            <div className="p-4 rounded-lg border border-[#e9ebed] dark:border-[#2a3848] space-y-3">
              <div>
                <label className="block font-bold text-sm mb-1">Record type</label>
                <CloudscapeSelect
                  ariaLabel="Record type"
                  value={recType}
                  onChange={(val) => onChangeType(val as CreatableRecordType)}
                  className="w-full"
                  options={CREATABLE_RECORD_TYPES.map((t) => ({
                    value: t,
                    label: t,
                    description: RECORD_TYPE_GUIDES[t].summary,
                  }))}
                />
                <p className="text-[11px] text-[#5f6b7a] dark:text-[#9ba7b6] mt-1.5">
                  {guide.summary}
                </p>
              </div>

              <div className="pt-2 border-t border-[#e9ebed] dark:border-[#2a3848] flex items-center justify-between">
                <div>
                  <div className="font-bold">Alias</div>
                  <div className="text-[11px] text-[#5f6b7a] dark:text-[#9ba7b6]">
                    Route traffic directly to an AWS CloudFront, ALB, or S3 endpoint.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={recIsAlias}
                  onChange={(e) => onChangeIsAlias(e.target.checked)}
                  aria-label="Alias record"
                  className="w-4 h-4 accent-[#0972d3] cursor-pointer"
                />
              </div>
            </div>

            <div className="p-4 rounded-lg border border-[#e9ebed] dark:border-[#2a3848] space-y-3">
              {recIsAlias ? (
                <div>
                  <label className="block font-bold text-sm mb-1">
                    Route traffic to (Alias endpoint)
                  </label>
                  <input
                    type="text"
                    required
                    value={recAliasTarget}
                    onChange={(e) => onChangeAliasTarget(e.target.value)}
                    placeholder="d111111abcdef8.cloudfront.net"
                    className="w-full px-3 py-2 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] font-mono"
                  />
                </div>
              ) : (
                <div>
                  <label className="block font-bold text-sm mb-1">Value</label>
                  <textarea
                    rows={5}
                    required
                    value={recValuesText}
                    onChange={(e) => onChangeValues(e.target.value)}
                    placeholder={guide.placeholder}
                    className="w-full px-3 py-2 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#0972d3]"
                  />
                  <p className="text-[11px] text-[#5f6b7a] dark:text-[#9ba7b6] mt-1">
                    {guide.formatHint}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#e9ebed] dark:border-[#2a3848]">
                <div>
                  <label className="block font-bold mb-1">TTL (seconds)</label>
                  <input
                    type="number"
                    min={60}
                    max={86400}
                    disabled={recIsAlias}
                    value={recTtl}
                    onChange={(e) => onChangeTtl(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] disabled:opacity-50 font-mono"
                  />
                  {!recIsAlias && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {[
                        { label: "1m (60)", val: 60 },
                        { label: "5m (300)", val: 300 },
                        { label: "1h (3600)", val: 3600 },
                        { label: "24h (86400)", val: 86400 },
                      ].map((p) => (
                        <button
                          key={p.val}
                          type="button"
                          onClick={() => onChangeTtl(p.val)}
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono border cursor-pointer ${
                            recTtl === p.val
                              ? "border-[#0972d3] bg-[#f2f8fd] text-[#0972d3] dark:bg-[#1b2b3b] dark:text-[#539fe5] font-bold"
                              : "border-[#d5dbdb] dark:border-[#3d4d5e]"
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  )}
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
            </div>
          </div>

          <div className="px-6 py-4 border-t border-[#e9ebed] dark:border-[#2a3848] bg-[#fafafa] dark:bg-[#121a24] flex justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className={SECONDARY_PILL_BTN}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={PRIMARY_PILL_BTN}
            >
              {submitting
                ? "Saving..."
                : editingRecord
                ? "Save changes"
                : "Create records"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
