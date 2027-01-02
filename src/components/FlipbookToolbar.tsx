"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Crown,
  Eye,
  ImagePlus,
  Layers,
  Loader2,
  Music,
  Pause,
  Pencil,
  Play,
  Share2,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import SongSearchPicker from "@/src/components/SongSearchPicker";
import { useStopAudioOnLeave } from "@/src/hooks/useStopAudioOnLeave";

export interface FlipbookToolbarSong {
  src: string;
  title: string;
  albumArt?: string;
}

export type FlipbookToolbarTheme =
  | "light-linen"
  | "dark-gold"
  | "velvet-crimson"
  | "forest-mat";

interface FlipbookToolbarProps {
  theme: FlipbookToolbarTheme;
  maxWidthClass?: string;
  className?: string;
  readOnly?: boolean;

  // Connected Smart Back destination
  backHref: string;
  backLabel: string;
  onBackClick?: (e?: React.MouseEvent) => void;

  // Optional subtle desktop-only template label
  titleBadge?: string;
  /** Template identifier so custom audio uploads land inside the user's template folder */
  templateType?: string;

  // Background song state (SongSearchPicker + audio playback built-in)
  song: FlipbookToolbarSong | null;
  onSongChange?: (next: FlipbookToolbarSong | null) => void;
  /** Optional override if the parent already manages playback/picker (e.g. LittleBook / Adventure) */
  externalSongControls?: {
    isPlaying: boolean;
    onTogglePlay: () => void;
    onOpenPicker: () => void;
  };

  // Optional Preview / Edit toggle (for 3D flipbooks with edit vs flip modes)
  interactionMode?: "edit" | "flip";
  onToggleInteractionMode?: () => void;

  // Optional Batch Photo Upload trigger
  onBatchUpload?: () => void;
  isBatchUploading?: boolean;

  // Optional Switch Template link (for editors without batch upload)
  showTemplatesLink?: boolean;

  // Primary CTA (Save & Share or Unlock)
  isUnlocked?: boolean;
  unlockLabel?: string;
  onUnlockClick?: () => void;
  onSaveClick?: () => void;
  isSaving?: boolean;
  saveDisabled?: boolean;
  saveLabel?: string;

  // Optional secondary quick-copy Share button after saving
  onQuickShareClick?: () => void;
  copiedQuickShare?: boolean;
}

const THEME_STYLES: Record<
  FlipbookToolbarTheme,
  {
    pill: string;
    pillActive: string;
    primary: string;
    accentIcon: string;
    badge: string;
    dockWrap: string;
  }
> = {
  "light-linen": {
    pill: "bg-white/92 hover:bg-white text-[#351a0f] border border-[#351a0f]/15 shadow-2xs",
    pillActive: "bg-[#4a281b] text-[#faf4e6] border border-[#4a281b] shadow-xs",
    primary:
      "bg-[#4a281b] hover:bg-[#351a0f] text-[#faf4e6] border border-[#c9a24a]/35 shadow-sm",
    accentIcon: "text-[#cf493e]",
    badge: "bg-white/75 text-[#5c3e2e] border border-[#351a0f]/12",
    dockWrap: "bg-white/70 border border-[#351a0f]/12 backdrop-blur-md",
  },
  "dark-gold": {
    pill: "bg-[#f2e7d0]/12 hover:bg-[#f2e7d0]/20 text-[#f2e7d0] border border-[#f2e7d0]/22",
    pillActive: "bg-[#c9a24a] text-[#2a1510] border border-[#c9a24a] font-bold",
    primary:
      "bg-[#c9a24a] hover:bg-[#d8b45c] text-[#2a070c] border border-transparent font-bold shadow-sm",
    accentIcon: "text-[#c9a24a]",
    badge: "bg-[#f2e7d0]/10 text-[#d8be84] border border-[#c9a24a]/30",
    dockWrap: "bg-black/28 border border-[#f2e7d0]/15 backdrop-blur-md",
  },
  "velvet-crimson": {
    pill: "bg-black/48 hover:bg-black/65 text-[#f7f1df] border border-white/22 backdrop-blur-md",
    pillActive: "bg-[#eee6b6] text-[#2a1212] border border-[#eee6b6] font-bold",
    primary:
      "bg-[#eee6b6] hover:bg-[#f7f1df] text-[#2a1212] border border-transparent font-bold shadow-sm",
    accentIcon: "text-[#eee6b6]",
    badge: "bg-black/40 text-[#eee6b6] border border-white/20 backdrop-blur-md",
    dockWrap: "bg-black/38 border border-white/18 backdrop-blur-md",
  },
  "forest-mat": {
    pill: "bg-white/12 hover:bg-white/20 text-white border border-white/20 backdrop-blur-md",
    pillActive: "bg-[#a6d9c0] text-[#1d2742] border border-[#a6d9c0] font-bold",
    primary:
      "bg-[#e5533d] hover:bg-[#cc442f] text-white border border-white/20 font-bold shadow-sm",
    accentIcon: "text-[#f7d56a]",
    badge: "bg-white/10 text-white/90 border border-white/15 backdrop-blur-md",
    dockWrap: "bg-black/25 border border-white/15 backdrop-blur-md",
  },
};

export default function FlipbookToolbar({
  theme,
  maxWidthClass = "max-w-5xl",
  className = "",
  readOnly = false,
  backHref,
  backLabel,
  onBackClick,
  titleBadge,
  templateType,
  song,
  onSongChange,
  externalSongControls,
  interactionMode,
  onToggleInteractionMode,
  onBatchUpload,
  isBatchUploading = false,
  showTemplatesLink = false,
  isUnlocked = true,
  unlockLabel = "Unlock",
  onUnlockClick,
  onSaveClick,
  isSaving = false,
  saveDisabled = false,
  saveLabel = "Share",
  onQuickShareClick,
  copiedQuickShare = false,
}: FlipbookToolbarProps) {
  const styles = THEME_STYLES[theme];
  const audioRef = useRef<HTMLAudioElement>(null);
  const [internalPlaying, setInternalPlaying] = useState(false);
  const [isPickerOpen, setIsPickerOpen] = useState(false);

  const usingExternalSong = Boolean(externalSongControls);
  const isPlaying = usingExternalSong
    ? Boolean(externalSongControls?.isPlaying)
    : internalPlaying;

  useStopAudioOnLeave(audioRef, () => setInternalPlaying(false));

  // Pause background track when SongSearchPicker opens so preview clips don't overlap
  useEffect(() => {
    if (isPickerOpen && audioRef.current) {
      audioRef.current.pause();
      setInternalPlaying(false);
    }
  }, [isPickerOpen]);

  const togglePlay = useCallback(() => {
    if (externalSongControls) {
      externalSongControls.onTogglePlay();
      return;
    }
    const audio = audioRef.current;
    if (!audio || !song?.src) return;
    if (!audio.paused) {
      audio.pause();
      setInternalPlaying(false);
    } else {
      audio
        .play()
        .then(() => setInternalPlaying(true))
        .catch(() => {
          setInternalPlaying(false);
          toast.error("Tap Play again to start the song.");
        });
    }
  }, [externalSongControls, song?.src]);

  const openPicker = useCallback(() => {
    if (externalSongControls) {
      externalSongControls.onOpenPicker();
      return;
    }
    setIsPickerOpen(true);
  }, [externalSongControls]);

  const handleSelectSong = (picked: {
    src: string;
    title: string;
    albumArt?: string;
  }) => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setInternalPlaying(false);
    onSongChange?.({
      src: picked.src,
      title: picked.title,
      albumArt: picked.albumArt,
    });
    toast.success(`Added "${picked.title}"`);
  };

  const handleClearSong = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setInternalPlaying(false);
    onSongChange?.(null);
  };

  // Base equal-height pill classes: fixed h-9, strict whitespace-nowrap, zero jitter
  const pillBase =
    "h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-full text-xs font-semibold leading-none whitespace-nowrap shrink-0 transition-all active:scale-95 cursor-pointer select-none";

  // Build mobile secondary dock items so mobile stays in a clean, symmetric 1-row grid (zero uneven drops!)
  const hasModeBtn = !readOnly && Boolean(onToggleInteractionMode && interactionMode);
  const hasBatchBtn = !readOnly && Boolean(onBatchUpload);
  const hasSongBtn = !readOnly && (Boolean(onSongChange) || Boolean(externalSongControls));
  const hasTemplatesBtn = !readOnly && showTemplatesLink && !hasBatchBtn;

  const mobileDockCount =
    (hasModeBtn ? 1 : 0) +
    (hasSongBtn ? 1 : 0) +
    (hasBatchBtn ? 1 : 0) +
    (hasTemplatesBtn ? 1 : 0);

  const mobileGridCols =
    mobileDockCount >= 3
      ? "grid-cols-3"
      : mobileDockCount === 2
        ? "grid-cols-2"
        : "grid-cols-1";

  const renderPrimaryCta = () => {
    if (readOnly) {
      return (
        <Link href="/" className={`${pillBase} ${styles.primary} px-3.5`}>
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          <span>Make Yours</span>
        </Link>
      );
    }

    if (!isUnlocked && onUnlockClick) {
      return (
        <button
          type="button"
          onClick={onUnlockClick}
          className={`${pillBase} ${styles.primary} px-3.5`}
        >
          <Crown className="h-3.5 w-3.5 shrink-0" />
          <span>{unlockLabel}</span>
        </button>
      );
    }

    return (
      <div className="inline-flex items-center gap-1.5 shrink-0">
        {onSaveClick && (
          <button
            type="button"
            disabled={isSaving || saveDisabled}
            onClick={onSaveClick}
            className={`${pillBase} ${styles.primary} px-3.5 disabled:opacity-55`}
          >
            {isSaving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
            ) : (
              <Share2 className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>{isSaving ? "Saving…" : saveLabel}</span>
          </button>
        )}
        {onQuickShareClick && (
          <button
            type="button"
            onClick={onQuickShareClick}
            aria-label="Copy share link"
            className={`${pillBase} ${styles.pill} px-3`}
          >
            {copiedQuickShare ? (
              <Check className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
            ) : (
              <Share2 className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="hidden sm:inline">
              {copiedQuickShare ? "Copied" : "Copy Link"}
            </span>
          </button>
        )}
      </div>
    );
  };

  return (
    <>
      <div
        className={`relative z-30 w-full ${maxWidthClass} mx-auto font-sans ${className}`}
      >
        {/* ── ROW 1: Single Non-Wrapping Header (Aligned on EVERY Phone & Desktop) ── */}
        <div className="flex flex-nowrap items-center justify-between gap-2 min-w-0">
          {/* Left: Connected Smart Back + Optional Desktop Title Badge */}
          <div className="flex items-center gap-2 min-w-0">
            <Link
              href={readOnly ? "/" : backHref}
              onClick={readOnly ? undefined : onBackClick}
              title={readOnly ? "Back to LovePage" : `Back to ${backLabel}`}
              className={`${pillBase} ${styles.pill} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a24a] focus-visible:ring-offset-1`}
            >
              <ArrowLeft className={`h-3.5 w-3.5 shrink-0 ${styles.accentIcon}`} />
              <span className="max-w-[104px] sm:max-w-[148px] truncate">
                {readOnly ? "LovePage" : backLabel}
              </span>
            </Link>

            {!readOnly && titleBadge && (
              <span
                className={`hidden xl:inline-flex h-9 items-center gap-1.5 px-3 rounded-full text-[11px] font-semibold whitespace-nowrap ${styles.badge}`}
              >
                <Sparkles className={`h-3 w-3 shrink-0 ${styles.accentIcon}`} />
                <span className="max-w-[200px] truncate">{titleBadge}</span>
              </span>
            )}
          </div>

          {/* Right: Desktop Single Aligned Row (md+) */}
          <div className="hidden md:flex flex-nowrap items-center justify-end gap-1.5 shrink-0">
            {/* Read-only Song Player */}
            {readOnly && song?.src && (
              <button
                type="button"
                onClick={togglePlay}
                title={song.title}
                className={`${pillBase} ${isPlaying ? styles.pillActive : styles.pill}`}
              >
                {isPlaying ? (
                  <Pause className="h-3.5 w-3.5 fill-current shrink-0" />
                ) : (
                  <Play className="h-3.5 w-3.5 fill-current shrink-0 translate-x-[0.5px]" />
                )}
                <Music className={`h-3.5 w-3.5 shrink-0 ${isPlaying ? "" : styles.accentIcon}`} />
                <span className="max-w-[140px] truncate">{song.title}</span>
              </button>
            )}

            {/* Edit Mode: Mode Toggle */}
            {hasModeBtn && (
              <button
                type="button"
                onClick={onToggleInteractionMode}
                className={`${pillBase} ${
                  interactionMode === "flip" ? styles.pillActive : styles.pill
                }`}
              >
                {interactionMode === "edit" ? (
                  <>
                    <Eye className={`h-3.5 w-3.5 shrink-0 ${styles.accentIcon}`} />
                    <span>Preview</span>
                  </>
                ) : (
                  <>
                    <Pencil className="h-3.5 w-3.5 shrink-0" />
                    <span>Edit</span>
                  </>
                )}
              </button>
            )}

            {/* Edit Mode: Integrated Song Control (Play/Pause + Picker + Remove) */}
            {hasSongBtn && (
              song?.src ? (
                <div
                  className={`h-9 inline-flex items-center rounded-full overflow-hidden shrink-0 ${
                    isPlaying ? styles.pillActive : styles.pill
                  }`}
                >
                  <button
                    type="button"
                    onClick={togglePlay}
                    aria-label={isPlaying ? "Pause song" : "Play song"}
                    className="h-full pl-2.5 pr-1.5 inline-flex items-center justify-center cursor-pointer"
                  >
                    {isPlaying ? (
                      <Pause className="h-3.5 w-3.5 fill-current shrink-0" />
                    ) : (
                      <Play className="h-3.5 w-3.5 fill-current shrink-0 translate-x-[0.5px]" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={openPicker}
                    title={`Change song (${song.title})`}
                    className="h-full pr-2 inline-flex items-center gap-1 text-xs font-semibold max-w-[120px] cursor-pointer"
                  >
                    <span className="truncate">{song.title}</span>
                  </button>
                  {onSongChange && !usingExternalSong && (
                    <button
                      type="button"
                      onClick={handleClearSong}
                      aria-label="Remove song"
                      title="Remove song"
                      className="h-full pr-2.5 pl-0.5 inline-flex items-center justify-center opacity-70 hover:opacity-100 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={openPicker}
                  className={`${pillBase} ${styles.pill}`}
                  title="Add a background song"
                >
                  <Music className={`h-3.5 w-3.5 shrink-0 ${styles.accentIcon}`} />
                  <span>Song</span>
                </button>
              )
            )}

            {/* Edit Mode: Batch Upload */}
            {hasBatchBtn && (
              <button
                type="button"
                disabled={isBatchUploading}
                onClick={onBatchUpload}
                className={`${pillBase} ${styles.pill} disabled:opacity-55`}
              >
                {isBatchUploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                ) : (
                  <ImagePlus className={`h-3.5 w-3.5 shrink-0 ${styles.accentIcon}`} />
                )}
                <span>{isBatchUploading ? "Uploading…" : "Add Photos"}</span>
              </button>
            )}

            {/* Edit Mode: Switch Template (when no batch upload) */}
            {hasTemplatesBtn && (
              <Link href="/templates" className={`${pillBase} ${styles.pill}`}>
                <Layers className={`h-3.5 w-3.5 shrink-0 ${styles.accentIcon}`} />
                <span>Templates</span>
              </Link>
            )}

            {/* Primary Save/Share or Make Yours */}
            {renderPrimaryCta()}
          </div>

          {/* Right: Mobile Single Row (< md) — Primary CTA + Read-only Song Pill */}
          <div className="flex md:hidden flex-nowrap items-center justify-end gap-1.5 min-w-0 shrink-0">
            {readOnly && song?.src && (
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? "Pause song" : "Play song"}
                className={`${pillBase} px-2.5 max-w-[138px] ${
                  isPlaying ? styles.pillActive : styles.pill
                }`}
              >
                {isPlaying ? (
                  <Pause className="h-3.5 w-3.5 fill-current shrink-0" />
                ) : (
                  <Play className="h-3.5 w-3.5 fill-current shrink-0 translate-x-[0.5px]" />
                )}
                <span className="truncate">{song.title}</span>
              </button>
            )}
            {renderPrimaryCta()}
          </div>
        </div>

        {/* ── ROW 2 (Mobile < md Only, Edit Mode): Symmetric Equal-Width Action Dock (Zero Jagged Wrap!) ── */}
        {!readOnly && mobileDockCount > 0 && (
          <div
            className={`mt-2 md:hidden grid ${mobileGridCols} gap-1.5 p-1 rounded-2xl ${styles.dockWrap}`}
          >
            {hasModeBtn && (
              <button
                type="button"
                onClick={onToggleInteractionMode}
                className={`h-9 w-full min-w-0 px-2 rounded-xl inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold whitespace-nowrap transition-all active:scale-95 cursor-pointer ${
                  interactionMode === "flip" ? styles.pillActive : styles.pill
                }`}
              >
                {interactionMode === "edit" ? (
                  <>
                    <Eye className={`h-3.5 w-3.5 shrink-0 ${styles.accentIcon}`} />
                    <span className="truncate">Preview</span>
                  </>
                ) : (
                  <>
                    <Pencil className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Edit</span>
                  </>
                )}
              </button>
            )}

            {hasSongBtn && (
              song?.src ? (
                <div
                  className={`h-9 w-full min-w-0 rounded-xl inline-flex items-center justify-between overflow-hidden ${
                    isPlaying ? styles.pillActive : styles.pill
                  }`}
                >
                  <button
                    type="button"
                    onClick={togglePlay}
                    aria-label={isPlaying ? "Pause song" : "Play song"}
                    className="h-full pl-2.5 pr-1 inline-flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    {isPlaying ? (
                      <Pause className="h-3.5 w-3.5 fill-current shrink-0" />
                    ) : (
                      <Play className="h-3.5 w-3.5 fill-current shrink-0 translate-x-[0.5px]" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={openPicker}
                    title={`Change song (${song.title})`}
                    className="flex-1 min-w-0 h-full pr-2 inline-flex items-center justify-center text-[11px] font-semibold cursor-pointer"
                  >
                    <span className="truncate">{song.title}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={openPicker}
                  className={`h-9 w-full min-w-0 px-2 rounded-xl inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold whitespace-nowrap transition-all active:scale-95 cursor-pointer ${styles.pill}`}
                >
                  <Music className={`h-3.5 w-3.5 shrink-0 ${styles.accentIcon}`} />
                  <span className="truncate">Song</span>
                </button>
              )
            )}

            {hasBatchBtn && (
              <button
                type="button"
                disabled={isBatchUploading}
                onClick={onBatchUpload}
                className={`h-9 w-full min-w-0 px-2 rounded-xl inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold whitespace-nowrap transition-all active:scale-95 cursor-pointer disabled:opacity-55 ${styles.pill}`}
              >
                {isBatchUploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                ) : (
                  <ImagePlus className={`h-3.5 w-3.5 shrink-0 ${styles.accentIcon}`} />
                )}
                <span className="truncate">
                  {isBatchUploading ? "Uploading…" : "Photos"}
                </span>
              </button>
            )}

            {hasTemplatesBtn && (
              <Link
                href="/templates"
                className={`h-9 w-full min-w-0 px-2 rounded-xl inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold whitespace-nowrap transition-all active:scale-95 ${styles.pill}`}
              >
                <Layers className={`h-3.5 w-3.5 shrink-0 ${styles.accentIcon}`} />
                <span className="truncate">Templates</span>
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Built-in SongSearchPicker & Audio Element (when managed internally) */}
      {!usingExternalSong && !readOnly && onSongChange && (
        <SongSearchPicker
          isOpen={isPickerOpen}
          onClose={() => setIsPickerOpen(false)}
          onSelect={handleSelectSong}
          currentSongSrc={song?.src}
          templateType={templateType}
        />
      )}

      {!usingExternalSong && song?.src && (
        <audio
          ref={audioRef}
          src={song.src}
          loop
          preload="metadata"
          onPlay={() => setInternalPlaying(true)}
          onPause={() => setInternalPlaying(false)}
          onEnded={() => setInternalPlaying(false)}
          onError={() => setInternalPlaying(false)}
        />
      )}
    </>
  );
}
