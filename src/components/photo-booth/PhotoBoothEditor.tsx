"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Music,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Trash2,
  X,
} from "lucide-react";
import PhotoStripTemplate, { ScaledFrame } from "./PhotoStripTemplate";
import SongSearchPicker from "@/src/components/SongSearchPicker";
import {
  getDefaultPhotoBoothState,
  getPhotoBoothTemplate,
  type PhotoBoothSong,
  type PhotoBoothState,
  type PhotoBoothTemplateId,
} from "@/src/lib/photo-booth";
import { downloadPhotoStripPng } from "@/src/lib/photo-booth-export";
import { copyTextToClipboard, getAuthHeaders, isHeicFile, isImageFile, uploadImage } from "@/src/lib/supabase";
import { useStopAudioOnLeave } from "@/src/hooks/useStopAudioOnLeave";
import { useAuth } from "@/src/context/AuthContext";
import { useSmartBack } from "@/src/lib/navigation-memory";

const storageKey = (id: string) => `lovepage_photobooth_${id}`;

const LEGACY_PLACEHOLDER_IDS = [
  "photo-1534528741775-53994a69daeb",
  "photo-1502823403499-6ccfcf4fb453",
  "photo-1529626455594-4ff0802cfb7e",
];

function isLegacyPlaceholder(url: string | undefined): boolean {
  return Boolean(url && LEGACY_PLACEHOLDER_IDS.some((id) => url.includes(id)));
}

function loadState(id: PhotoBoothTemplateId): PhotoBoothState | null {
  try {
    const raw = localStorage.getItem(storageKey(id));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PhotoBoothState>;
    if (!Array.isArray(parsed.photos) || typeof parsed.texts !== "object" || !parsed.texts) {
      return null;
    }
    return {
      photos: parsed.photos.filter((p) => typeof p === "string"),
      texts: parsed.texts as Record<string, string>,
      song: parsed.song && typeof parsed.song.src === "string" ? parsed.song : null,
    };
  } catch {
    return null;
  }
}

async function uploadDataUrlIfNeeded(
  src: string,
  templateId: string,
  index: number,
  authHeaders: Record<string, string>
): Promise<string> {
  if (!src.startsWith("data:image/")) return src;
  const res = await fetch("/api/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders },
    body: JSON.stringify({
      base64: src,
      filename: `${templateId}-${index + 1}.jpg`,
      templateType: `photo-booth-${templateId}`,
      slotName: `slot-${index + 1}`,
    }),
  });
  if (!res.ok) return src;
  const data = await res.json().catch(() => ({}));
  return typeof data.url === "string" ? data.url : src;
}

export default function PhotoBoothEditor({ templateId }: { templateId: PhotoBoothTemplateId }) {
  const queryClient = useQueryClient();
  const { user, openAuthModal } = useAuth();
  const smartBack = useSmartBack("/", "Home");
  const template = getPhotoBoothTemplate(templateId)!;
  const [state, setState] = useState<PhotoBoothState>(() => getDefaultPhotoBoothState(template));
  const [uploadingSlots, setUploadingSlots] = useState<Record<number, boolean>>({});
  const [isDownloading, setIsDownloading] = useState(false);

  // Clean Share Sheet state (separate from Download PNG so user is never confused)
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isSongPickerOpen, setIsSongPickerOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const targetIndexRef = useRef<number>(0);
  const uploadTokensRef = useRef<Record<number, number>>({});
  const hydratedRef = useRef(false);
  const dirtyRef = useRef(false);

  const activeUploadCount = Object.keys(uploadingSlots).length;
  const isAnyUploading = activeUploadCount > 0;

  useStopAudioOnLeave(audioRef, () => setIsPreviewPlaying(false));

  // Restore saved draft for this template after mount (filter out any stale blob: URLs)
  useEffect(() => {
    const saved = loadState(templateId);
    if (saved) {
      const defaults = getDefaultPhotoBoothState(template);
      const mergedTexts = { ...defaults.texts, ...saved.texts };
      if (templateId === "christmas-booth" && mergedTexts.brand === "selfie booth") {
        mergedTexts.brand = "Merry Christmas";
      }
      setState({
        photos: defaults.photos.map((p, i) => {
          const savedPhoto = saved.photos[i];
          if (!savedPhoto || savedPhoto.startsWith("blob:") || isLegacyPlaceholder(savedPhoto)) {
            return p;
          }
          return savedPhoto;
        }),
        texts: mergedTexts,
        song: saved.song ?? null,
      });
    }
    hydratedRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templateId]);

  // Persist draft locally ONLY after the user actually edits photos, text, or song
  // (skip temporary blob: preview URLs until the permanent URL resolves)
  useEffect(() => {
    if (!hydratedRef.current || !dirtyRef.current) return;
    if (state.photos.some((p) => p.startsWith("blob:"))) return;
    try {
      localStorage.setItem(storageKey(templateId), JSON.stringify(state));
    } catch {
      toast.warning("Storage is full — your latest changes are kept for this session only.");
    }
  }, [state, templateId]);

  // Stop audio preview when opening the Song Search Picker so two tracks never overlap
  useEffect(() => {
    if (isSongPickerOpen && audioRef.current) {
      audioRef.current.pause();
      setIsPreviewPlaying(false);
    }
  }, [isSongPickerOpen]);

  const handlePhotoClick = useCallback((index: number) => {
    targetIndexRef.current = index;
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
      fileInputRef.current.click();
    }
  }, []);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!isImageFile(file)) {
      toast.error("Please choose a JPG, PNG, WebP or HEIC photo.");
      return;
    }

    const index = targetIndexRef.current;
    const token = (uploadTokensRef.current[index] || 0) + 1;
    uploadTokensRef.current[index] = token;

    // 1. Instant local preview (0ms delay) for browser-decodable formats + visible loading spinner.
    //    For HEIC/HEIF on non-Safari browsers, keep the previous photo visible behind the spinner
    //    until uploadImage returns a universally renderable JPEG URL.
    const canPreviewRawBlob = !isHeicFile(file);
    const localPreviewUrl = canPreviewRawBlob ? URL.createObjectURL(file) : null;
    let previousPhoto = "";
    dirtyRef.current = true;
    setState((prev) => {
      previousPhoto = prev.photos[index] || "";
      if (!localPreviewUrl) return prev;
      const photos = [...prev.photos];
      photos[index] = localPreviewUrl;
      return { ...prev, photos };
    });
    setShareUrl(null);
    setUploadingSlots((prev) => ({ ...prev, [index]: true }));

    try {
      // 2. Optimize (JPEG), upload, and preload-verify the final URL so it is guaranteed visible
      const photoUrl = await uploadImage(file, {
        templateType: `photo-booth-${templateId}`,
        slotName: `slot-${index + 1}`,
      });
      if (uploadTokensRef.current[index] === token) {
        dirtyRef.current = true;
        setState((prev) => {
          const photos = [...prev.photos];
          photos[index] = photoUrl;
          return { ...prev, photos };
        });
        setShareUrl(null);
        toast.success(`Photo ${index + 1} updated`);
      }
    } catch (err) {
      if (uploadTokensRef.current[index] === token) {
        setState((prev) => {
          const photos = [...prev.photos];
          if (localPreviewUrl && photos[index] === localPreviewUrl) {
            photos[index] = previousPhoto;
          }
          return { ...prev, photos };
        });
        toast.error(
          err instanceof Error && err.message
            ? err.message
            : "Could not upload that photo. Please try another one."
        );
      }
    } finally {
      // Keep the blob preview alive long enough for the preloaded permanent URL to paint smoothly
      if (localPreviewUrl) {
        setTimeout(() => URL.revokeObjectURL(localPreviewUrl), 15000);
      }
      if (uploadTokensRef.current[index] === token) {
        setUploadingSlots((prev) => {
          const next = { ...prev };
          delete next[index];
          return next;
        });
      }
    }
  };

  const handleTextChange = useCallback((key: string, value: string) => {
    setState((prev) => {
      if (prev.texts[key] === value) return prev;
      dirtyRef.current = true;
      return { ...prev, texts: { ...prev.texts, [key]: value } };
    });
    setShareUrl(null);
  }, []);

  const handleSongSelect = (track: PhotoBoothSong) => {
    dirtyRef.current = true;
    setState((prev) => ({ ...prev, song: track }));
    setShareUrl(null);
    toast.success(`Added "${track.title}"`);
  };

  const handleRemoveSong = () => {
    if (audioRef.current) audioRef.current.pause();
    setIsPreviewPlaying(false);
    dirtyRef.current = true;
    setState((prev) => ({ ...prev, song: null }));
    setShareUrl(null);
  };

  const toggleSongPreview = () => {
    const audio = audioRef.current;
    if (!audio || !state.song?.src) return;
    if (isPreviewPlaying) {
      audio.pause();
      setIsPreviewPlaying(false);
    } else {
      audio
        .play()
        .then(() => setIsPreviewPlaying(true))
        .catch(() => setIsPreviewPlaying(false));
    }
  };

  const handleReset = () => {
    if (audioRef.current) audioRef.current.pause();
    setIsPreviewPlaying(false);
    setShareUrl(null);
    dirtyRef.current = false;
    setState(getDefaultPhotoBoothState(template));
    try {
      localStorage.removeItem(storageKey(templateId));
    } catch {}
    toast.success("Template reset");
  };

  // Option 1: Instant 3x PNG Download (always photo-only, even if a song is attached)
  const handleDownloadPng = async () => {
    if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setIsDownloading(true);
    try {
      await downloadPhotoStripPng(template, state, rootRef.current);
      if (state.song) {
        toast.success("Photo saved as PNG! Use Share Link to include your song.");
      } else {
        toast.success("Saved crisp PNG photo!");
      }
    } catch {
      toast.error("Could not export PNG. Please try again.");
    } finally {
      setIsDownloading(false);
    }
  };

  // Option 2: Create Permanent Share Link (with optional Song)
  const shareMutation = useMutation({
    mutationFn: async () => {
      if (isAnyUploading || state.photos.some((p) => p.startsWith("blob:"))) {
        throw new Error("Finishing photo upload — please wait a second.");
      }
      const authHeaders = await getAuthHeaders();
      const uploadedPhotos = await Promise.all(
        state.photos
          .slice(0, template.photoCount)
          .map((src, i) => uploadDataUrlIfNeeded(src, template.id, i, authHeaders))
      );

      const res = await fetch("/api/photo-booth", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          templateId: template.id,
          photos: uploadedPhotos,
          texts: state.texts,
          song: state.song ?? null,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setIsShareOpen(false);
        openAuthModal({
          title: "Sign In to Share",
          subtitle:
            "Sign in with your Gmail or email account to save this photo strip and create a share link.",
          onSuccess: () => {
            setIsShareOpen(true);
            shareMutation.mutate();
          },
        });
        throw new Error("Please sign in to create a share link.");
      }
      if (!res.ok || !data.publicUrl) {
        throw new Error(data.error || "Could not create share link.");
      }

      const fullUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}${data.publicUrl}`
          : data.publicUrl;
      return fullUrl as string;
    },
    onSuccess: (url) => {
      setShareUrl(url);
      queryClient.invalidateQueries({ queryKey: ["user-templates"] });
      toast.success("Share link ready!");
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Could not create share link.");
    },
  });

  const handleCopyShareUrl = async () => {
    if (!shareUrl) return;
    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      setCopiedLink(true);
      toast.success("Link copied!");
      setTimeout(() => setCopiedLink(false), 2000);
    } else {
      toast.info("Tap the link box to copy your link.");
    }
  };

  return (
    <div
      ref={rootRef}
      style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
      className="h-[100svh] sm:h-[100dvh] w-full overflow-x-clip overflow-y-auto sm:overflow-hidden overscroll-y-contain touch-manipulation bg-[#141416] bg-[radial-gradient(circle_at_50%_0%,#22222a_0%,#141416_65%)] text-[#f4f4f6] px-3 sm:px-6 pt-[max(0.75rem,env(safe-area-inset-top))] flex flex-col items-center justify-between gap-2"
    >
      <input ref={fileInputRef} type="file" accept="image/*" hidden onChange={handleFile} />

      {/* Compact Top Bar — mathematically centered title on every device */}
      <div className="w-full max-w-2xl mx-auto grid grid-cols-[1fr_auto_1fr] items-center gap-2 shrink-0">
        <div className="flex items-center gap-2.5 justify-self-start min-w-0">
          <Link
            href={smartBack.href}
            onClick={smartBack.onReturnClick}
            title={`Back to ${smartBack.label}`}
            className="h-9 sm:h-8 inline-flex items-center justify-center gap-1.5 px-3 rounded-full bg-white/[0.07] hover:bg-white/[0.13] border border-white/10 text-xs font-semibold leading-none whitespace-nowrap shrink-0 transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 touch-manipulation"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
            <span className="max-w-[92px] sm:max-w-[130px] truncate">{smartBack.label}</span>
          </Link>
          <Link
            href="/"
            className="hidden sm:inline-flex items-center h-8 text-lg font-black tracking-[-0.045em] leading-none text-white hover:text-white/90 whitespace-nowrap shrink-0 transition-colors"
            aria-label="LovePage Home"
          >
            lovepage<span className="text-[#cf493e]">.</span>
          </Link>
        </div>

        <div className="min-w-0 max-w-[160px] xs:max-w-[200px] sm:max-w-[280px] text-center justify-self-center px-1">
          <h1 className="text-xs sm:text-sm font-bold text-white leading-tight truncate">
            {template.name}
          </h1>
          <p className="text-[10px] text-[#9898a3] leading-tight truncate mt-0.5 inline-flex items-center justify-center gap-1 max-w-full">
            {isAnyUploading ? (
              <>
                <Loader2 className="h-2.5 w-2.5 animate-spin text-white shrink-0" />
                <span className="text-white/90 truncate">
                  {activeUploadCount > 1
                    ? `Uploading ${activeUploadCount} photos…`
                    : "Uploading photo…"}
                </span>
              </>
            ) : template.textFields.length > 0 ? (
              <span className="truncate">Tap photo or text to edit</span>
            ) : (
              <span className="truncate">Tap any photo to replace</span>
            )}
          </p>
        </div>

        <div className="flex items-center justify-self-end shrink-0">
          <button
            type="button"
            onClick={handleReset}
            aria-label="Reset template"
            className="h-8 inline-flex items-center justify-center gap-1.5 px-3 rounded-full bg-white/[0.07] hover:bg-white/[0.13] border border-white/10 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors active:scale-95 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden xs:inline">Reset</span>
          </button>
        </div>
      </div>

      {/* Song Pill on Top */}
      <div className="w-full max-w-sm mx-auto flex items-center justify-center shrink-0">
        {state.song ? (
          <div className="w-full h-9 flex items-center justify-between gap-2 px-2.5 rounded-full bg-white/[0.08] border border-white/12 min-w-0">
            <button
              type="button"
              onClick={toggleSongPreview}
              aria-label={isPreviewPlaying ? "Pause song" : "Play song"}
              className="flex h-6 w-6 items-center justify-center rounded-full bg-[#cf493e] text-white shrink-0 cursor-pointer"
            >
              {isPreviewPlaying ? (
                <Pause className="h-3 w-3 fill-white" />
              ) : (
                <Play className="h-3 w-3 fill-white translate-x-[0.5px]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setIsSongPickerOpen(true)}
              className="flex-1 min-w-0 text-left text-[11px] font-semibold text-white truncate cursor-pointer hover:text-[#f7d56a] transition-colors"
              title="Change song"
            >
              {state.song.title}
            </button>
            <button
              type="button"
              onClick={handleRemoveSong}
              aria-label="Remove song"
              className="p-1 rounded-full hover:bg-white/10 text-[#9898a3] hover:text-rose-400 shrink-0 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setIsSongPickerOpen(true)}
            className="h-9 max-w-full inline-flex items-center justify-center gap-1.5 px-4 rounded-full bg-white/[0.07] hover:bg-white/[0.13] border border-white/12 text-[11px] font-semibold text-[#e6e6ee] whitespace-nowrap transition-colors cursor-pointer"
          >
            <Music className="h-3.5 w-3.5 text-[#cf493e] shrink-0" />
            <span className="truncate">Add Song for Share Link</span>
          </button>
        )}
      </div>

      {/* Zero-Scroll Full-Fit Stage (Always fits 100% on any phone or desktop) */}
      <div className="flex-1 min-h-0 w-full max-w-2xl mx-auto py-1 flex items-center justify-center">
        <ScaledFrame width={template.width} height={template.height} maxScale={1.12} fitHeight>
          <PhotoStripTemplate
            template={template}
            state={state}
            editable
            uploadingSlots={uploadingSlots}
            onPhotoClick={handlePhotoClick}
            onTextChange={handleTextChange}
          />
        </ScaledFrame>
      </div>

      {/* 2 Equal-Width Centered Export Buttons on Bottom */}
      <div className="w-full max-w-sm mx-auto grid grid-cols-2 gap-2.5 shrink-0 pt-0.5">
        <button
          type="button"
          onClick={handleDownloadPng}
          disabled={isDownloading}
          className="w-full h-11 min-w-0 px-3 sm:px-4 rounded-full bg-white text-[#141416] hover:bg-neutral-200 font-bold text-xs sm:text-sm whitespace-nowrap inline-flex items-center justify-center gap-1.5 shadow-lg transition-all active:scale-95 cursor-pointer disabled:opacity-60"
        >
          {isDownloading ? (
            <Loader2 className="h-4 w-4 animate-spin shrink-0" />
          ) : (
            <Download className="h-4 w-4 shrink-0" />
          )}
          <span className="truncate">{isDownloading ? "Saving…" : "Download PNG"}</span>
        </button>

        <button
          type="button"
          onClick={() => setIsShareOpen(true)}
          className="w-full h-11 min-w-0 px-3 sm:px-4 rounded-full bg-[#cf493e] hover:bg-[#b83b31] text-white font-bold text-xs sm:text-sm whitespace-nowrap inline-flex items-center justify-center gap-1.5 shadow-lg transition-all active:scale-95 cursor-pointer"
        >
          <Share2 className="h-4 w-4 shrink-0" />
          <span className="truncate">{state.song ? "Share + Song" : "Share Link"}</span>
        </button>
      </div>

      {/* Clean Share Sheet (Optional Song + Link Generation) */}
      {isShareOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Share Photo Strip"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3.5 sm:p-6 overflow-y-auto overscroll-contain"
        >
          <div
            className="w-full max-w-md my-auto rounded-3xl bg-[#1d1d22] border border-white/12 p-5 sm:p-6 text-white shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto overscroll-contain"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold text-white">Share Photo Strip</h2>
                <p className="text-xs text-[#9898a3]">
                  Send a live link — optionally add a song to play with it
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsShareOpen(false)}
                aria-label="Close"
                className="p-1.5 rounded-full hover:bg-white/10 text-[#9898a3] hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Optional Song Picker Row */}
            <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-3.5">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#b5b5c0] flex items-center gap-1.5">
                  <Music className="h-3.5 w-3.5 text-[#cf493e]" />
                  Background Song (Optional)
                </span>
                {state.song && (
                  <button
                    type="button"
                    onClick={handleRemoveSong}
                    className="text-[11px] text-[#9898a3] hover:text-rose-400 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    Remove
                  </button>
                )}
              </div>

              {state.song ? (
                <div className="flex items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={toggleSongPreview}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-[#cf493e] text-white shrink-0 cursor-pointer"
                    aria-label={isPreviewPlaying ? "Pause song" : "Play song"}
                  >
                    {isPreviewPlaying ? (
                      <Pause className="h-4 w-4 fill-white" />
                    ) : (
                      <Play className="h-4 w-4 fill-white translate-x-0.5" />
                    )}
                  </button>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-white truncate">{state.song.title}</p>
                    <p className="text-[11px] text-[#9898a3]">Plays when they open your link</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsSongPickerOpen(true)}
                    className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-[11px] font-semibold text-white shrink-0 cursor-pointer"
                  >
                    Change
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsSongPickerOpen(true)}
                  className="w-full py-2.5 px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-dashed border-white/20 text-xs font-semibold text-[#e2e2ea] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Music className="h-3.5 w-3.5 text-[#cf493e]" />
                  <span>Add a Song or Upload MP3</span>
                </button>
              )}
            </div>

            {/* Share Link Result OR Create Button */}
            {shareUrl ? (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 p-2 rounded-xl bg-black/40 border border-white/10 min-w-0">
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    className="flex-1 min-w-0 bg-transparent text-xs font-mono text-[#e2e2ea] px-2 focus:outline-none truncate"
                  />
                  <button
                    type="button"
                    onClick={handleCopyShareUrl}
                    className="px-3 py-1.5 rounded-lg bg-white text-[#141416] text-xs font-bold whitespace-nowrap inline-flex items-center justify-center gap-1 shrink-0 cursor-pointer"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>

                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 rounded-full bg-white/10 hover:bg-white/15 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Open Shared Strip</span>
                </a>
              </div>
            ) : (
              <button
                type="button"
                disabled={shareMutation.isPending}
                onClick={() => {
                  if (!user) {
                    setIsShareOpen(false);
                    openAuthModal({
                      title: "Sign In to Share",
                      subtitle:
                        "Sign in with your Gmail or email account to save this photo strip and create a share link.",
                      onSuccess: () => {
                        setIsShareOpen(true);
                        shareMutation.mutate();
                      },
                    });
                    return;
                  }
                  shareMutation.mutate();
                }}
                className="w-full py-3 rounded-full bg-[#cf493e] hover:bg-[#b83b31] text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-all active:scale-98 cursor-pointer disabled:opacity-60"
              >
                {shareMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Creating Share Link…</span>
                  </>
                ) : (
                  <>
                    <Share2 className="h-4 w-4" />
                    <span>Create Share Link</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Audio Studio Song Picker */}
      <SongSearchPicker
        isOpen={isSongPickerOpen}
        onClose={() => setIsSongPickerOpen(false)}
        onSelect={handleSongSelect}
        currentSongSrc={state.song?.src}
        templateType={`photo-booth-${templateId}`}
      />

      {state.song?.src && (
        <audio
          ref={audioRef}
          src={state.song.src}
          onEnded={() => setIsPreviewPlaying(false)}
          onPause={() => setIsPreviewPlaying(false)}
        />
      )}
    </div>
  );
}
