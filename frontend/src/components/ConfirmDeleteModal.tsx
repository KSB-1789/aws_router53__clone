"use client";

import React, { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Modal } from "@/components/Modal";
import {
  DESTRUCTIVE_PILL_BTN,
  SECONDARY_PILL_BTN,
} from "@/components/CloudscapeButtons";

interface ConfirmDeleteModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  warningContent: React.ReactNode;
  acceptedTokens: string[];
  confirmHint: React.ReactNode;
  submitLabel?: string;
  submitting?: boolean;
  error?: string | null;
  onConfirm: () => void | Promise<void>;
}

export function ConfirmDeleteModal({
  open,
  onClose,
  title,
  warningContent,
  acceptedTokens,
  confirmHint,
  submitLabel = "Delete",
  submitting = false,
  error = null,
  onConfirm,
}: ConfirmDeleteModalProps) {
  const [confirmText, setConfirmText] = useState("");

  const normalized = confirmText.trim().toLowerCase();
  const isConfirmed = acceptedTokens.some(
    (token) => token.toLowerCase() === normalized
  );

  const handleClose = () => {
    setConfirmText("");
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isConfirmed || submitting) return;
    await onConfirm();
    setConfirmText("");
  };

  return (
    <Modal open={open} onClose={handleClose} title={title}>
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div className="p-3 rounded-lg border border-[#d91515] bg-[#fdf3f1] dark:bg-[#2c1518] flex items-start gap-2 text-[#000716] dark:text-[#eaeded]">
          <AlertTriangle className="w-4 h-4 mt-[2px] shrink-0 text-[#d91515]" />
          <div className="space-y-1">{warningContent}</div>
        </div>

        {error && (
          <div className="text-[#d91515] dark:text-[#ff8a8a] font-medium">
            {error}
          </div>
        )}

        <div>
          <label className="block font-bold mb-1">{confirmHint}</label>
          <input
            type="text"
            autoFocus
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder="delete"
            className="w-full px-3 py-2 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a]"
          />
        </div>

        <div className="pt-2 flex justify-end gap-2 border-t border-[#e9ebed] dark:border-[#2a3848]">
          <button
            type="button"
            onClick={handleClose}
            className={SECONDARY_PILL_BTN}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!isConfirmed || submitting}
            className={DESTRUCTIVE_PILL_BTN}
          >
            {submitting ? "Deleting..." : submitLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}
