"use client";

import React from "react";
import { Modal } from "@/components/Modal";

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
  filterLabel: string;
  createLabel: string;
}

export function ShortcutsModal({
  open,
  onClose,
  filterLabel,
  createLabel,
}: ShortcutsModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Keyboard shortcuts"
      subtitle="Navigate and manage Route 53 resources quickly."
    >
      <div className="space-y-2.5 text-xs">
        <div className="flex justify-between py-1.5 border-b border-[#e9ebed] dark:border-[#2a3848]">
          <span>Focus global AWS search</span>
          <kbd className="px-2 py-0.5 rounded border border-[#d5dbdb] dark:border-[#3d4d5e] font-mono">
            Alt+S
          </kbd>
        </div>
        <div className="flex justify-between py-1.5 border-b border-[#e9ebed] dark:border-[#2a3848]">
          <span>{filterLabel}</span>
          <kbd className="px-2 py-0.5 rounded border border-[#d5dbdb] dark:border-[#3d4d5e] font-mono">
            /
          </kbd>
        </div>
        <div className="flex justify-between py-1.5 border-b border-[#e9ebed] dark:border-[#2a3848]">
          <span>{createLabel}</span>
          <kbd className="px-2 py-0.5 rounded border border-[#d5dbdb] dark:border-[#3d4d5e] font-mono">
            n
          </kbd>
        </div>
        <div className="flex justify-between py-1.5">
          <span>Close modal / drawer</span>
          <kbd className="px-2 py-0.5 rounded border border-[#d5dbdb] dark:border-[#3d4d5e] font-mono">
            Esc
          </kbd>
        </div>
      </div>
    </Modal>
  );
}
