"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Heart,
  Loader2,
  LogOut,
  Mail,
  User as UserIcon,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/src/context/AuthContext";

/**
 * Post-Login Required Name Modal & Display Name Editor.
 *
 * - Automatically opens right after login whenever a signed-in account does not yet
 *   have a confirmed display name (`name_confirmed !== true` or name < 2 chars).
 * - In required mode, the modal cannot be bypassed without saving a name (or signing out),
 *   guaranteeing every signed-in user in Supabase Auth, `user_profiles`, `love_pages`,
 *   `user_uploads`, and Storage (`users/_by-name/`) is clearly identifiable by name.
 * - Can also be opened anytime from the Navbar menu ("Edit Name") to update their name.
 */
export default function ProfileNameModal() {
  const {
    user,
    isAuthModalOpen,
    needsProfileName,
    profileDisplayName,
    isProfileModalOpen,
    closeProfileModal,
    saveProfileName,
    signOut,
  } = useAuth();

  const isVisible = Boolean(
    user && !isAuthModalOpen && (needsProfileName || isProfileModalOpen)
  );
  const isRequired = Boolean(needsProfileName);

  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isVisible) return;
    setName(profileDisplayName || "");
    setErrorMsg(null);
    const t = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 120);
    return () => window.clearTimeout(t);
  }, [isVisible, profileDisplayName]);

  if (!isVisible || !user) return null;

  const trimmed = name.trim().replace(/\s+/g, " ");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (trimmed.length < 2) {
      setErrorMsg("Please enter a username (at least 2 characters).");
      inputRef.current?.focus();
      return;
    }
    if (trimmed.length > 60) {
      setErrorMsg("Please keep your username under 60 characters.");
      return;
    }

    setSaving(true);
    try {
      const { error } = await saveProfileName(trimmed);
      if (error) {
        setErrorMsg(error);
        setSaving(false);
        return;
      }
      toast.success(
        isRequired
          ? `Username saved! Welcome to LovePage, ${trimmed}.`
          : `Username updated to ${trimmed}.`
      );
      closeProfileModal();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isRequired ? "Complete Your Profile" : "Edit Your Display Name"}
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#140e0c]/65 backdrop-blur-sm"
      style={{ paddingBottom: "var(--kb-offset, 0px)" }}
      onClick={() => {
        if (!isRequired && !saving) closeProfileModal();
      }}
    >
      <div
        className="relative w-full max-w-[420px] rounded-t-3xl sm:rounded-3xl bg-[#fffdf9] text-[#221712] border border-[#e8ddd0] shadow-[0_32px_80px_-20px_rgba(18,12,10,0.48)] overflow-y-auto overscroll-contain font-sans"
        style={{
          maxHeight: "min(92dvh, calc(var(--vv-height, 100dvh) - 16px))",
          paddingBottom: "max(1.25rem, env(safe-area-inset-bottom, 0px))",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle Brand Top Accent */}
        <div className="h-1.5 w-full bg-gradient-to-r from-[#4a0f17] via-[#b84639] to-[#c9a24a]" />

        <div className="p-5 sm:p-7">
          {!isRequired && (
            <button
              type="button"
              onClick={closeProfileModal}
              disabled={saving}
              className="absolute top-4 right-4 h-8 w-8 rounded-full bg-[#f5eee4] hover:bg-[#ebe0d1] text-[#5e4c41] inline-flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          )}

          {/* Brand & Heading */}
          <div className="pr-8 mb-5">
            <div className="flex items-center gap-2 mb-2.5">
              <span className="inline-flex items-center justify-center h-7 w-7 rounded-lg bg-[#4a0f17] text-white">
                <Heart className="h-3.5 w-3.5 fill-white" />
              </span>
              <span className="text-sm font-black tracking-[-0.04em] text-[#221712]">
                lovepage<span className="text-[#cf493e]">.</span>
              </span>
              {isRequired && (
                <span className="px-2 py-0.5 rounded-full bg-[#4a0f17]/10 text-[#4a0f17] text-[10px] font-bold uppercase tracking-wider">
                  1 Quick Step
                </span>
              )}
            </div>

            <h3 className="text-2xl font-bold tracking-[-0.025em] text-[#221712] leading-tight">
              {isRequired ? "Set your username" : "Update your username"}
            </h3>
            <p className="text-xs sm:text-[13px] text-[#6f5d51] mt-1 leading-relaxed">
              {isRequired
                ? "You're verified! Choose a username so all your saved pages and photos are neatly organized under your profile."
                : "Your username is linked to your saved templates and uploaded photos in your account."}
            </p>
          </div>

          {/* Signed-in Account Pill */}
          {user.email && (
            <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#f8f2ea] border border-[#e7dac9] mb-4">
              <Mail className="h-4 w-4 text-[#8c5a52] shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8c7a6c] leading-none mb-0.5">
                  Signed in account
                </p>
                <p className="text-xs font-medium text-[#221712] truncate">
                  {user.email}
                </p>
              </div>
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            </div>
          )}

          {errorMsg && (
            <div className="mb-4 p-3 rounded-xl bg-[#fef2f2] border border-[#f5c2c0] text-[#9b1c1c] text-xs font-medium flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="profile-display-name"
                className="block text-xs font-semibold text-[#43342c] mb-1.5"
              >
                Username <span className="text-[#cf493e]">*</span>
              </label>
              <div className="relative">
                <UserIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9c897c] pointer-events-none" />
                <input
                  ref={inputRef}
                  id="profile-display-name"
                  type="text"
                  autoComplete="username"
                  required
                  minLength={2}
                  maxLength={60}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="e.g. Sokha Chan or sokha_chan"
                  className="w-full h-11 pl-10 pr-4 rounded-xl bg-white border border-[#d9cbb8] text-[#221712] text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#4a0f17]/15 focus:border-[#4a0f17] transition-all placeholder:text-[#a89587]"
                />
              </div>
              <p className="text-[11px] text-[#8c7a6c] mt-1.5">
                Shown in your account menu and linked to all your creations &amp; photos.
              </p>
            </div>

            <button
              type="submit"
              disabled={saving || trimmed.length < 2}
              className="w-full h-11 sm:h-12 rounded-xl bg-[#4a0f17] hover:bg-[#611620] disabled:opacity-55 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-[0_8px_20px_-8px_rgba(74,15,23,0.55)] transition-all active:scale-[0.985] cursor-pointer disabled:cursor-not-allowed"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving username…</span>
                </>
              ) : (
                <>
                  <span>{isRequired ? "Save username & continue" : "Save username"}</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {isRequired && (
            <div className="mt-4 pt-3.5 border-t border-[#ece1d3] flex items-center justify-between text-xs text-[#7d6a5d]">
              <span>Wrong account?</span>
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  await signOut();
                }}
                className="inline-flex items-center gap-1.5 font-semibold text-[#6f5d51] hover:text-red-600 transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
