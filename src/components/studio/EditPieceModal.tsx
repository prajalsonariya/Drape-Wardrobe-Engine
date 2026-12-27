"use client";

import React, { useState } from "react";
import { Camera, Smartphone, Trash2, X } from "lucide-react";
import {
  ItemOwnership,
  LibraryItem,
  useStudioStore,
} from "@/store/useStudioStore";
import { StylingPreference } from "@/core/domain/schemas";
import { getTemplateDef } from "@/types/templates";
import { LiveTemplatePreview } from "./LiveTemplatePreview";
import { LightColorPicker2D } from "./LightColorPicker2D";
import { PhotoColorScannerSheet } from "./PhotoColorScannerSheet";

interface EditPieceModalProps {
  item: LibraryItem;
  onClose: () => void;
  onToast?: (msg: string) => void;
}

export const EditPieceModal: React.FC<EditPieceModalProps> = ({
  item,
  onClose,
  onToast,
}) => {
  const updateLibraryItem = useStudioStore((s) => s.updateLibraryItem);
  const deleteLibraryItem = useStudioStore((s) => s.deleteLibraryItem);

  const [name, setName] = useState(item.name);
  const [hex, setHex] = useState(item.hex.toUpperCase());
  const [status, setStatus] = useState<ItemOwnership>(item.status);
  const [stylingPreference, setStylingPreference] = useState<StylingPreference>(
    item.stylingPreference ?? "auto"
  );
  const [price, setPrice] = useState(item.price !== undefined ? String(item.price) : "");
  const [notes, setNotes] = useState(item.notes ?? "");

  const [scannerState, setScannerState] = useState<{
    open: boolean;
    screenMatchOnly: boolean;
  }>({ open: false, screenMatchOnly: false });
  const [confirmDelete, setConfirmDelete] = useState(false);

  const tpl = getTemplateDef(item.templateId);

  const handleSave = () => {
    const cleanHex = /^#[0-9A-Fa-f]{6}$/.test(hex.trim())
      ? hex.trim().toUpperCase()
      : item.hex.toUpperCase();
    const parsedPrice = price.trim() === "" ? undefined : Number(price);

    updateLibraryItem(item.id, {
      name: name.trim() || item.name,
      hex: cleanHex,
      status,
      stylingPreference:
        item.slot === "base" || item.slot === "mid"
          ? stylingPreference
          : item.stylingPreference,
      price:
        parsedPrice !== undefined && Number.isFinite(parsedPrice) && parsedPrice >= 0
          ? parsedPrice
          : undefined,
      notes: notes.trim() || undefined,
    });
    onToast?.("Changes saved");
    onClose();
  };

  const handleDelete = () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    deleteLibraryItem(item.id);
    onToast?.("Piece deleted");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[65] bg-[#1A1918]/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#FAF9F7] text-[#1A1918] border border-[#1A1918]/12 shadow-2xl flex flex-col max-h-[90dvh] overflow-hidden">
        {/* Header */}
        <div className="shrink-0 px-5 py-4 border-b border-[#1A1918]/[0.08] flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.16em]">
              Edit Piece
            </div>
            <div className="text-[10px] text-[#6B665E]">
              {tpl?.label ?? item.slot}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit modal"
            className="p-1.5 rounded-full text-[#6B665E] hover:bg-[#ECE8E1]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-4">
          {/* Live 2.5D Preview */}
          <div className="w-full h-44 rounded-2xl bg-[#E1DCD2] border border-[#1A1918]/[0.08] flex items-center justify-center overflow-hidden p-2">
            <LiveTemplatePreview
              slot={item.slot}
              templateId={item.templateId}
              hex={hex}
              className="w-full h-full"
            />
          </div>

          {/* Scan / Phone-on-Cloth Match Actions */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                setScannerState({ open: true, screenMatchOnly: false })
              }
              className="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#F4F2EE] border border-[#1A1918]/15 text-[11px] font-medium text-[#1A1918] hover:bg-[#ECE8E1]"
            >
              <Camera className="w-3.5 h-3.5" />
              Scan Photo
            </button>
            <button
              type="button"
              onClick={() =>
                setScannerState({ open: true, screenMatchOnly: true })
              }
              className="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#1A1918] text-[#F4F2EE] text-[11px] font-medium"
            >
              <Smartphone className="w-3.5 h-3.5" />
              Screen Match
            </button>
          </div>

          {/* Color Swatches + 16.7M Picker */}
          <div className="p-3 rounded-2xl bg-[#F4F2EE] border border-[#1A1918]/[0.08]">
            <LightColorPicker2D
              value={hex}
              onChange={(next) => setHex(next.toUpperCase())}
            />
          </div>

          {/* Metadata Fields */}
          <div className="space-y-2.5">
            <label className="block space-y-1">
              <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6B665E]">
                Name
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#F4F2EE] border border-[#1A1918]/12 text-xs text-[#1A1918] outline-none focus:border-[#1A1918]/40"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6B665E]">
                  Status
                </span>
                <div className="grid grid-cols-2 p-0.5 rounded-xl bg-[#ECE8E1] border border-[#1A1918]/[0.08]">
                  {(["owned", "wishlist"] as ItemOwnership[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatus(st)}
                      className={`py-1.5 rounded-lg text-[11px] font-medium capitalize transition ${
                        status === st
                          ? "bg-[#1A1918] text-[#F4F2EE]"
                          : "text-[#6B665E]"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6B665E]">
                  Price (₹)
                </span>
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-1.5 rounded-xl bg-[#F4F2EE] border border-[#1A1918]/12 text-xs font-mono text-[#1A1918] outline-none focus:border-[#1A1918]/40"
                />
              </label>
            </div>

            {(item.slot === "base" || item.slot === "mid") && (
              <div className="space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6B665E]">
                  Wearing Style
                </span>
                <div className="grid grid-cols-3 p-0.5 rounded-xl bg-[#ECE8E1] border border-[#1A1918]/[0.08]">
                  {(
                    [
                      { id: "auto", label: "Auto" },
                      { id: "solo_ok", label: "Looks good solo" },
                      { id: "prefer_jacket", label: "Pair with jacket" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setStylingPreference(opt.id)}
                      className={`py-1.5 px-1 rounded-lg text-[10px] font-medium transition ${
                        stylingPreference === opt.id
                          ? "bg-[#1A1918] text-[#F4F2EE]"
                          : "text-[#6B665E]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <label className="block space-y-1">
              <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6B665E]">
                Notes
              </span>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Fit, brand, fabric, or care notes (optional)"
                className="w-full px-3 py-2 rounded-xl bg-[#F4F2EE] border border-[#1A1918]/12 text-xs text-[#1A1918] outline-none focus:border-[#1A1918]/40 resize-none"
              />
            </label>
          </div>
        </div>

        {/* Footer Actions: Save Changes + Complete Delete */}
        <div className="shrink-0 px-5 py-3.5 border-t border-[#1A1918]/[0.08] space-y-2 bg-[#FAF9F7]">
          <button
            type="button"
            onClick={handleSave}
            className="w-full py-2.5 rounded-full bg-[#1A1918] text-[#F4F2EE] text-xs font-semibold active:scale-[0.99] transition"
          >
            Save Changes
          </button>

          <button
            type="button"
            onClick={handleDelete}
            className={`w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-full border text-[11px] font-medium transition ${
              confirmDelete
                ? "bg-[#1A1918] text-[#F4F2EE] border-[#1A1918]"
                : "border-[#1A1918]/15 text-[#6B665E] hover:text-[#1A1918]"
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            {confirmDelete ? "Tap Again to Permanently Delete" : "Delete Piece"}
          </button>
        </div>
      </div>

      {scannerState.open && (
        <PhotoColorScannerSheet
          previewSlot={item.slot}
          previewTemplateId={item.templateId}
          initialHex={hex}
          startInScreenMatch={scannerState.screenMatchOnly}
          onApplyHex={(nextHex) => {
            setHex(nextHex.toUpperCase());
            setScannerState({ open: false, screenMatchOnly: false });
          }}
          onClose={() =>
            setScannerState({ open: false, screenMatchOnly: false })
          }
        />
      )}
    </div>
  );
};
