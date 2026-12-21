"use client";

import React, { useEffect, useRef, useState } from "react";
import { Download, RotateCcw, Upload, UserPlus } from "lucide-react";
import { useStudioStore } from "@/store/useStudioStore";
import { getAppServices } from "@/infrastructure/container";
import { BackupPreview } from "@/core/services/backupService";

interface AccountDataSectionProps {
  onToast: (msg: string) => void;
}

/**
 * Settings -> Account & Data
 * Zero-password local session controls:
 *  - Profile editor (username, displayName, workspace label)
 *  - Local Profile Switcher (+ Create Test Profile) proving strict ownerUserId isolation
 *  - Export / Import Backup (.json) with Zod validation & preview confirmation
 *  - Reset Local Workspace (double-confirm)
 */
export const AccountDataSection: React.FC<AccountDataSectionProps> = ({
  onToast,
}) => {
  const activeProfile = useStudioStore((s) => s.activeProfile);
  const activeOrganization = useStudioStore((s) => s.activeOrganization);
  const profiles = useStudioStore((s) => s.profiles);
  const createLocalProfile = useStudioStore((s) => s.createLocalProfile);
  const switchLocalProfile = useStudioStore((s) => s.switchLocalProfile);
  const updateLocalProfile = useStudioStore((s) => s.updateLocalProfile);
  const updateWorkspaceName = useStudioStore((s) => s.updateWorkspaceName);
  const refreshFromServices = useStudioStore((s) => s.hydrateFromServices);

  const [usernameDraft, setUsernameDraft] = useState(
    activeProfile?.username ?? ""
  );
  const [displayDraft, setDisplayDraft] = useState(
    activeProfile?.displayName ?? ""
  );
  const [orgDraft, setOrgDraft] = useState(activeOrganization?.name ?? "");

  const [showNewProfile, setShowNewProfile] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newDisplay, setNewDisplay] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [backupPreview, setBackupPreview] = useState<BackupPreview | null>(
    null
  );
  const [resetArmed, setResetArmed] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setUsernameDraft(activeProfile?.username ?? "");
    setDisplayDraft(activeProfile?.displayName ?? "");
    setOrgDraft(activeOrganization?.name ?? "");
  }, [activeProfile, activeOrganization]);

  const handleSaveProfile = async () => {
    setErrorMsg(null);
    if (!activeProfile) {
      const res = await createLocalProfile({
        username: usernameDraft,
        displayName: displayDraft || usernameDraft,
        organizationName: orgDraft || "Personal Workspace",
      });
      if (!res.ok) {
        setErrorMsg(res.error.message);
        return;
      }
      onToast("Profile created");
      return;
    }

    const res = await updateLocalProfile({
      username: usernameDraft,
      displayName: displayDraft,
    });
    if (!res.ok) {
      setErrorMsg(res.error.message);
      return;
    }
    if (activeOrganization && orgDraft.trim() && orgDraft !== activeOrganization.name) {
      const orgRes = await updateWorkspaceName(orgDraft);
      if (!orgRes.ok) {
        setErrorMsg(orgRes.error.message);
        return;
      }
    }
    onToast("Profile saved");
  };

  const handleCreateTestProfile = async () => {
    setErrorMsg(null);
    const res = await createLocalProfile({
      username: newUsername,
      displayName: newDisplay || newUsername,
    });
    if (!res.ok) {
      setErrorMsg(res.error.message);
      return;
    }
    setNewUsername("");
    setNewDisplay("");
    setShowNewProfile(false);
    onToast(`Switched to @${res.value.username}`);
  };

  const handleExport = async () => {
    setErrorMsg(null);
    if (!activeProfile) {
      setErrorMsg("Create a local profile first before exporting.");
      return;
    }
    const res = await getAppServices().backup.exportJson({
      organizationId: activeProfile.organizationId,
      userId: activeProfile.id,
    });
    if (!res.ok) {
      setErrorMsg(res.error.message);
      return;
    }
    const blob = new Blob([res.value], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `wardrobe-backup-${activeProfile.username}-${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast("Backup exported");
  };

  const handleImportFile = async (file?: File) => {
    if (!file) return;
    setErrorMsg(null);
    const text = await file.text();
    const res = getAppServices().backup.parseAndPreview(text);
    if (!res.ok) {
      setErrorMsg(res.error.message);
      return;
    }
    setBackupPreview(res.value);
  };

  const handleConfirmImport = async () => {
    if (!backupPreview) return;
    setErrorMsg(null);
    const res = await getAppServices().backup.applyImport(
      backupPreview.payload,
      "replace_scope"
    );
    if (!res.ok) {
      setErrorMsg(res.error.message);
      return;
    }
    await refreshFromServices();
    setBackupPreview(null);
    onToast(`Imported ${res.value.garments} garments`);
  };

  const handleReset = async () => {
    if (!resetArmed) {
      setResetArmed(true);
      setTimeout(() => setResetArmed(false), 5000);
      return;
    }
    setErrorMsg(null);
    const res = await getAppServices().backup.resetWorkspace();
    if (!res.ok) {
      setErrorMsg(res.error.message);
      return;
    }
    setResetArmed(false);
    await refreshFromServices();
    onToast("Local workspace reset");
  };

  return (
    <div className="pt-3 border-t border-[#1A1918]/10 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6B665E]">
          Account &amp; Data
        </span>
        <span className="text-[10px] text-[#6B665E]">Local Session Mode</span>
      </div>

      {errorMsg && (
        <div className="px-3 py-2 rounded-xl bg-[#1A1918]/5 border border-[#1A1918]/20 text-[11px] text-[#1A1918]">
          {errorMsg}
        </div>
      )}

      {/* Profile Editor */}
      <div className="p-3 rounded-xl bg-[#F4F2EE] border border-[#1A1918]/[0.08] space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            value={usernameDraft}
            onChange={(e) => setUsernameDraft(e.target.value)}
            placeholder="username"
            aria-label="Username"
            className="w-full px-2.5 py-1.5 rounded-lg bg-[#FAF9F7] border border-[#1A1918]/12 text-xs text-[#1A1918] outline-none focus:border-[#1A1918]/40"
          />
          <input
            type="text"
            value={displayDraft}
            onChange={(e) => setDisplayDraft(e.target.value)}
            placeholder="Display name"
            aria-label="Display name"
            className="w-full px-2.5 py-1.5 rounded-lg bg-[#FAF9F7] border border-[#1A1918]/12 text-xs text-[#1A1918] outline-none focus:border-[#1A1918]/40"
          />
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={orgDraft}
            onChange={(e) => setOrgDraft(e.target.value)}
            placeholder="Workspace label"
            aria-label="Workspace label"
            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#FAF9F7] border border-[#1A1918]/12 text-xs text-[#1A1918] outline-none focus:border-[#1A1918]/40"
          />
          <button
            type="button"
            onClick={handleSaveProfile}
            className="shrink-0 px-3 py-1.5 rounded-lg bg-[#1A1918] text-[#F4F2EE] text-[11px] font-medium"
          >
            {activeProfile ? "Save" : "Set Profile"}
          </button>
        </div>
      </div>

      {/* Local Profile Switcher */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-[#6B665E]">
            Local Profiles ({profiles.length})
          </span>
          <button
            type="button"
            onClick={() => setShowNewProfile((v) => !v)}
            className="inline-flex items-center gap-1 text-[10px] font-medium text-[#1A1918] underline"
          >
            <UserPlus className="w-3 h-3" />
            Create Test Profile
          </button>
        </div>

        {profiles.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {profiles.map((p) => {
              const active = p.id === activeProfile?.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={async () => {
                    const res = await switchLocalProfile(p.id);
                    if (res.ok) onToast(`Switched to @${p.username}`);
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition ${
                    active
                      ? "bg-[#1A1918] text-[#F4F2EE] border-[#1A1918]"
                      : "bg-[#F4F2EE] text-[#1A1918] border-[#1A1918]/15"
                  }`}
                >
                  @{p.username}
                </button>
              );
            })}
          </div>
        )}

        {showNewProfile && (
          <div className="p-2.5 rounded-xl bg-[#F4F2EE] border border-[#1A1918]/10 flex items-center gap-1.5">
            <input
              type="text"
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="new-user"
              aria-label="New profile username"
              className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-[#FAF9F7] border border-[#1A1918]/12 text-xs outline-none"
            />
            <input
              type="text"
              value={newDisplay}
              onChange={(e) => setNewDisplay(e.target.value)}
              placeholder="Name"
              aria-label="New profile display name"
              className="w-24 px-2 py-1 rounded-lg bg-[#FAF9F7] border border-[#1A1918]/12 text-xs outline-none"
            />
            <button
              type="button"
              onClick={handleCreateTestProfile}
              className="shrink-0 px-2.5 py-1 rounded-lg bg-[#1A1918] text-[#F4F2EE] text-[10px] font-medium"
            >
              Add
            </button>
          </div>
        )}
      </div>

      {/* Backup Export / Import */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#F4F2EE] border border-[#1A1918]/12 text-[11px] font-medium"
        >
          <Download className="w-3.5 h-3.5" />
          Export Backup
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#F4F2EE] border border-[#1A1918]/12 text-[11px] font-medium"
        >
          <Upload className="w-3.5 h-3.5" />
          Import Backup
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            handleImportFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>

      {/* Backup Preview Confirmation */}
      {backupPreview && (
        <div className="p-3 rounded-xl bg-[#F4F2EE] border border-[#1A1918]/20 space-y-2">
          <div className="text-[11px] font-semibold">
            Confirm Import · v{backupPreview.schemaVersion}
          </div>
          <div className="text-[10px] text-[#6B665E]">
            @{backupPreview.username} ({backupPreview.organizationName}) —{" "}
            {backupPreview.counts.garments} garments,{" "}
            {backupPreview.counts.outfits} outfits,{" "}
            {backupPreview.counts.wearLogs} logs
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleConfirmImport}
              className="flex-1 py-1.5 rounded-lg bg-[#1A1918] text-[#F4F2EE] text-[11px] font-medium"
            >
              Overwrite &amp; Import
            </button>
            <button
              type="button"
              onClick={() => setBackupPreview(null)}
              className="px-3 py-1.5 rounded-lg border border-[#1A1918]/20 text-[11px]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Reset Local Workspace (double-confirm) */}
      <button
        type="button"
        onClick={handleReset}
        className={`w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl border text-[11px] font-medium transition ${
          resetArmed
            ? "bg-[#1A1918] text-[#F4F2EE] border-[#1A1918]"
            : "border-[#1A1918]/15 text-[#6B665E] hover:text-[#1A1918]"
        }`}
      >
        <RotateCcw className="w-3.5 h-3.5" />
        {resetArmed
          ? "Click Again to Confirm Reset"
          : "Reset Local Workspace"}
      </button>
    </div>
  );
};
