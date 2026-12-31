"use client";

import React, { useEffect, useState } from "react";
import { X, Copy, Check, ExternalLink, Share2, Heart, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { copyTextToClipboard } from "@/src/lib/supabase";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  slug: string;
  /** Optional full custom share URL (e.g. /flipbook/abc, /anniversary/abc). Defaults to /p/<slug>. */
  customUrl?: string;
  /** Optional private owner edit URL (for 3D flipbooks & albums). */
  editUrl?: string;
  title?: string;
  theme?: "light" | "cutting-mat";
}

export default function ShareModal({
  isOpen,
  onClose,
  slug,
  customUrl,
  editUrl,
  title = "Our Love Keepsake",
  theme = "light",
}: Props) {
  const [copied, setCopied] = useState(false);
  const [copiedEdit, setCopiedEdit] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const origin =
    (typeof window !== "undefined" ? window.location.origin : "") ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://www.lovepage.site";
  const shareUrl = customUrl
    ? customUrl.startsWith("http")
      ? customUrl
      : `${origin}${customUrl.startsWith("/") ? customUrl : `/${customUrl}`}`
    : `${origin}/p/${slug}`;

  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(
    shareUrl
  )}&bgcolor=faf6ee&color=2d221e`;

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      setCopied(true);
      toast.success("Share link copied!");
      setTimeout(() => setCopied(false), 2200);
    } else {
      toast.info("Tap the link box to copy your link.");
    }
  };

  const handleCopyEdit = async () => {
    if (!editUrl) return;
    const ok = await copyTextToClipboard(editUrl);
    if (ok) {
      setCopiedEdit(true);
      toast.success("Private edit link copied!");
      setTimeout(() => setCopiedEdit(false), 2200);
    } else {
      toast.info("Tap the edit link box to copy.");
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title,
          text: `I made a special love page keepsake for you! 💖`,
          url: shareUrl,
        });
        return;
      } catch {
        // User dismissed native share or unsupported — fall back to copy
      }
    }
    await handleCopy();
  };

  const isDark = theme === "cutting-mat";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share Your Keepsake"
      className="fixed inset-0 z-50 flex items-center justify-center p-3.5 sm:p-6 bg-black/65 backdrop-blur-xs overflow-y-auto overscroll-contain font-sans"
    >
      <div
        className={`relative w-full max-w-md my-auto rounded-3xl p-5 sm:p-7 shadow-2xl border text-center max-h-[90dvh] overflow-y-auto overscroll-contain ${
          isDark
            ? "bg-[#183d31] text-white border-white/20"
            : "bg-[#faf6ee] text-[#362e2b] border-[#e4d6c4]"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close share dialog"
          className={`absolute top-4 right-4 h-8 w-8 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${
            isDark
              ? "bg-white/10 hover:bg-white/20 text-white"
              : "bg-black/5 hover:bg-black/10 text-[#362e2b]"
          }`}
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mx-auto mb-3 h-11 w-11 rounded-2xl bg-[#cf493e] text-white flex items-center justify-center shadow-md">
          <Heart className="h-5 w-5 fill-white" />
        </div>

        <h3 className="font-handwriting text-2xl sm:text-3xl font-bold mb-1">
          Share Your Keepsake
        </h3>
        <p className="text-xs opacity-75 mb-4 sm:mb-5">
          Only people with this private link can view your keepsake.
        </p>

        {/* QR Code */}
        <div className="p-3 bg-white rounded-2xl shadow-inner inline-block mx-auto mb-4 border border-black/10">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qrUrl}
            alt="Scan QR to open love page"
            className="w-36 h-36 sm:w-40 sm:h-40 rounded-lg object-contain mx-auto"
          />
          <span className="text-[10px] font-mono text-[#6b5d54] block mt-1.5">
            Scan with smartphone camera
          </span>
        </div>

        {/* Public Link Copy Box */}
        <div
          className={`flex items-center gap-2 p-2 rounded-xl border mb-4 text-left ${
            isDark
              ? "bg-black/25 border-white/15"
              : "bg-white border-[#dfd0bc]"
          }`}
        >
          <input
            type="text"
            readOnly
            value={shareUrl}
            onFocus={(e) => e.currentTarget.select()}
            onClick={(e) => e.currentTarget.select()}
            aria-label="Share link URL"
            className={`flex-1 min-w-0 bg-transparent px-2 text-xs font-mono truncate focus:outline-none ${
              isDark ? "text-white" : "text-[#2d221e]"
            }`}
          />
          <button
            type="button"
            onClick={handleCopy}
            className="px-3.5 py-2 rounded-lg bg-[#cf493e] hover:bg-[#b83b31] text-white text-xs font-bold flex items-center gap-1.5 shrink-0 shadow-xs transition-all active:scale-95 cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? "Copied!" : "Copy"}</span>
          </button>
        </div>

        {/* Optional Private Owner Edit Link */}
        {editUrl && (
          <div
            className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border mb-4 text-left ${
              isDark
                ? "bg-white/10 border-white/15 text-white/90"
                : "bg-[#f3ece1] border-[#e2d2be] text-[#4a3b32]"
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <KeyRound className="h-3.5 w-3.5 text-[#c9a24a] shrink-0" />
              <span className="text-[11px] font-semibold truncate">
                Private owner edit link
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyEdit}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 cursor-pointer transition-colors ${
                isDark
                  ? "bg-white/15 hover:bg-white/25 text-white"
                  : "bg-white hover:bg-[#faf6ee] text-[#4a0f17] border border-[#d9cab6]"
              }`}
            >
              {copiedEdit ? "Copied!" : "Copy Edit URL"}
            </button>
          </div>
        )}

        {/* Native Share + Open Link */}
        <div className="flex items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={handleNativeShare}
            className="flex-1 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 shadow-sm transition-all active:scale-95 cursor-pointer"
          >
            <Share2 className="h-4 w-4 shrink-0" />
            <span>Send to Partner</span>
          </button>
          <a
            href={shareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`h-11 px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 border transition-colors ${
              isDark
                ? "bg-white/15 hover:bg-white/25 text-white border-white/20"
                : "bg-white hover:bg-[#f2e8dc] text-[#362e2b] border-[#d9cab6]"
            }`}
          >
            <ExternalLink className="h-4 w-4 shrink-0" />
            <span>Open</span>
          </a>
        </div>
      </div>
    </div>
  );
}
