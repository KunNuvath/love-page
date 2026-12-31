"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Layers,
  Share2,
  Copy,
  Check,
  Crown,
  Sparkles,
  Loader2,
  ExternalLink,
  Music,
  Play,
  Pause,
} from "lucide-react";
import { copyTextToClipboard, ensurePhotoUrlUploaded, supabase, isHeicFile, isImageFile, uploadImage, getAuthHeaders } from "@/src/lib/supabase";
import ShareModal from "@/src/components/ShareModal";
import { useAuth } from "@/src/context/AuthContext";
import { useSmartBack } from "@/src/lib/navigation-memory";
import FlipbookToolbar from "@/src/components/FlipbookToolbar";
import { hasTemplateAccess } from "@/src/lib/premium";
import { useAbaPaymentReturn } from "@/src/hooks/useAbaPaymentReturn";
import {
  ADVENTURE_TEMPLATE_ID,
  createDefaultAdventure,
  sanitizeAdventure,
  type AdventureScrapbookData,
  type SlotShape,
} from "@/src/lib/adventure";
import SongSearchPicker from "@/src/components/SongSearchPicker";
import { useStopAudioOnLeave } from "@/src/hooks/useStopAudioOnLeave";
import { gochiHand, specialElite } from "./fonts";
import styles from "./adventure.module.css";
import ScrapbookSheet from "./ScrapbookSheet";
import PremiumUnlockModal from "./PremiumUnlockModal";

const STORAGE_KEY = "lovepage_adventure_draft_v1";

// Sample preview photos shown while the premium template is in locked preview mode
const PREVIEW_SAMPLE_PHOTOS: Record<SlotShape, string> = {
  torn: "https://images.unsplash.com/photo-1516483638261-f4dbaf036963?auto=format&fit=crop&w=900&q=80",
  circle: "https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=700&q=80",
  ticket: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=700&q=80",
  film: "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1000&q=80",
  arch: "https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&w=700&q=80",
  heart: "https://images.unsplash.com/photo-1518199266791-5375a83190b7?auto=format&fit=crop&w=800&q=80",
};

interface AdventureScrapbookProps {
  readOnly?: boolean;
  initialData?: AdventureScrapbookData;
  initialId?: string;
}

export default function AdventureScrapbook({
  readOnly = false,
  initialData,
  initialId,
}: AdventureScrapbookProps) {
  const { user, session, openAuthModal } = useAuth();
  const smartBack = useSmartBack("/templates", "Templates");

  const [data, setData] = useState<AdventureScrapbookData>(
    () => initialData || createDefaultAdventure()
  );
  const [isUnlocked, setIsUnlocked] = useState<boolean>(readOnly);
  const [isUnlockModalOpen, setIsUnlockModalOpen] = useState(false);
  const [uploadingSlot, setUploadingSlot] = useState<SlotShape | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [savedId, setSavedId] = useState<string>(initialId || "");
  const [copiedLink, setCopiedLink] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Full-song soundtrack state
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isSongPickerOpen, setIsSongPickerOpen] = useState(false);

  useStopAudioOnLeave(audioRef, () => setIsPlaying(false));

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  }, []);

  // Auto-play full soundtrack on first gesture in public share view (ignore navigation links)
  useEffect(() => {
    if (!readOnly) return;
    const handleFirstGesture = async (e: Event) => {
      if ((e.target as HTMLElement | null)?.closest?.("a")) return;
      if (!audioRef.current || isPlaying) return;
      try {
        await audioRef.current.play();
        setIsPlaying(true);
      } catch {}
    };
    window.addEventListener("pointerdown", handleFirstGesture, { once: true });
    window.addEventListener("touchstart", handleFirstGesture, { once: true });
    return () => {
      window.removeEventListener("pointerdown", handleFirstGesture);
      window.removeEventListener("touchstart", handleFirstGesture);
    };
  }, [readOnly, isPlaying]);

  const toggleMusic = useCallback(async () => {
    if (!audioRef.current) return;
    const a = audioRef.current;
    if (isPlaying) {
      a.pause();
      setIsPlaying(false);
      return;
    }
    try {
      await a.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
    }
  }, [isPlaying]);

  // Load saved local draft & premium access status on mount
  useEffect(() => {
    if (readOnly) {
      setIsUnlocked(true);
      return;
    }

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        setData((prev) => ({
          ...prev,
          ...sanitizeAdventure(parsed),
          photos: {
            ...prev.photos,
            ...(parsed?.photos || {}),
          },
        }));
      }
    } catch {}

    setIsUnlocked(hasTemplateAccess(user, ADVENTURE_TEMPLATE_ID));
  }, [readOnly, user]);

  // Verify unlock when returning from ABA PayWay checkout (?paid=1&tran_id=...)
  useAbaPaymentReturn({
    readOnly,
    templateId: ADVENTURE_TEMPLATE_ID,
    cleanPath: "/adventure",
    user,
    successMessage: "🎉 Payment confirmed! Welcome to Our Little Adventure!",
    onUnlocked: () => setIsUnlocked(true),
    showToast,
  });

  const persistDraft = useCallback((next: AdventureScrapbookData) => {
    setData(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
  }, []);

  const canEdit = !readOnly && isUnlocked;

  // In locked preview mode, display curated travel sample imagery so the collage looks rich and complete
  const displayData: AdventureScrapbookData =
    !readOnly && !isUnlocked
      ? {
          ...data,
          photos: {
            torn: data.photos.torn || PREVIEW_SAMPLE_PHOTOS.torn,
            circle: data.photos.circle || PREVIEW_SAMPLE_PHOTOS.circle,
            ticket: data.photos.ticket || PREVIEW_SAMPLE_PHOTOS.ticket,
            film: data.photos.film || PREVIEW_SAMPLE_PHOTOS.film,
            arch: data.photos.arch || PREVIEW_SAMPLE_PHOTOS.arch,
            heart: data.photos.heart || PREVIEW_SAMPLE_PHOTOS.heart,
          },
        }
      : data;

  const handlePhotoSelect = async (shape: SlotShape, file: File) => {
    if (!canEdit) return;
    if (!isImageFile(file)) {
      showToast("Please choose an image file (JPG, PNG, WebP, HEIC).");
      return;
    }

    const previousUrl = data.photos[shape] || null;
    // 1. Instant local object URL so the "glue down" animation plays right away
    //    (skip raw HEIC blob previews on non-Safari browsers; wait for converted JPEG)
    const localUrl = !isHeicFile(file) ? URL.createObjectURL(file) : null;
    if (localUrl) {
      setData((prev) => ({
        ...prev,
        photos: { ...prev.photos, [shape]: localUrl },
      }));
    }

    // 2. Compress (JPEG), upload, and preload-verify Supabase Storage URL
    setUploadingSlot(shape);
    try {
      const publicUrl = await uploadImage(file, {
        templateType: "adventure-scrapbook",
        slotName: shape,
      });
      setData((prev) => {
        const next: AdventureScrapbookData = {
          ...prev,
          photos: { ...prev.photos, [shape]: publicUrl },
        };
        try {
          if (!publicUrl.startsWith("blob:")) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
          }
        } catch {}
        return next;
      });
      showToast("Photo glued into your scrapbook!");
    } catch {
      if (localUrl) {
        setData((prev) => ({
          ...prev,
          photos: { ...prev.photos, [shape]: previousUrl },
        }));
      }
      showToast("Could not upload that photo. Please try another one.");
    } finally {
      if (localUrl) setTimeout(() => URL.revokeObjectURL(localUrl), 15000);
      setUploadingSlot(null);
    }
  };

  const executeSave = async () => {
    setIsSaving(true);
    try {
      // Upload any lingering local base64 photos so POST never hits 413
      const nextPhotos = { ...data.photos };
      for (const [shape, url] of Object.entries(nextPhotos)) {
        if (url && url.startsWith("data:image/")) {
          const uploaded = await ensurePhotoUrlUploaded(url, {
            templateType: "adventure-scrapbook",
            slotName: shape,
          });
          if (uploaded) nextPhotos[shape as keyof typeof nextPhotos] = uploaded;
        }
      }
      const cleanData = { ...data, photos: nextPhotos };
      setData(cleanData);

      const authHeaders = await getAuthHeaders();

      const res = await fetch("/api/adventure", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify(cleanData),
      });

      const json = await res.json().catch(() => ({}));
      if (res.status === 401) {
        openAuthModal({
          title: "Sign In to Save & Share",
          subtitle: "Sign in so we can create your permanent scrapbook share link.",
          onSuccess: () => executeSave(),
        });
        return;
      }
      if (!res.ok || !json.id) {
        throw new Error(json.error || "Could not save scrapbook.");
      }

      setSavedId(json.id);
      setIsShareModalOpen(true);
      showToast("Scrapbook saved! Your share link is ready.");
    } catch (err: any) {
      showToast(err?.message || "Could not save right now. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveClick = () => {
    if (!isUnlocked) {
      setIsUnlockModalOpen(true);
      return;
    }
    if (uploadingSlot) {
      showToast("Finishing photo upload — one moment!");
      return;
    }
    if (!user) {
      openAuthModal({
        title: "Sign In to Save & Share",
        subtitle: "Sign in so we can create your permanent scrapbook share link.",
        onSuccess: () => executeSave(),
      });
      return;
    }
    executeSave();
  };

  const sharePath = savedId ? `/adventure/${savedId}` : "";
  const fullShareUrl =
    typeof window !== "undefined" && sharePath
      ? `${window.location.origin}${sharePath}`
      : sharePath;

  const handleCopyShareLink = async () => {
    if (!fullShareUrl) return;
    const ok = await copyTextToClipboard(fullShareUrl);
    if (ok) {
      setCopiedLink(true);
      showToast("Copied share link to clipboard!");
      setTimeout(() => setCopiedLink(false), 2400);
    } else {
      setIsShareModalOpen(true);
    }
  };

  const pillBtn =
    "flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-full backdrop-blur-md text-[11px] xs:text-xs sm:text-sm font-semibold transition-all active:scale-95 shrink-0 cursor-pointer";

  return (
    <div
      className={`${gochiHand.variable} ${specialElite.variable} ${styles.desk} min-h-screen min-h-[100dvh] pt-[max(1rem,env(safe-area-inset-top))] pb-[max(2.25rem,env(safe-area-inset-bottom))] pl-[max(0.875rem,env(safe-area-inset-left))] pr-[max(0.875rem,env(safe-area-inset-right))] sm:py-10 sm:px-6 relative flex flex-col items-center overflow-x-clip selection:bg-[#f7d56a] selection:text-[#1d2742]`}
    >
      {/* Background Couple Soundtrack */}
      <audio
        ref={audioRef}
        src={data.song?.src || "/music/miguel-sure-thing.mp3"}
        loop
        preload="metadata"
        playsInline
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-4 left-4 sm:left-auto sm:right-6 z-50 bg-[#fbf6ea] text-[#1d2742] px-4 py-3 rounded-xl border-2 border-[#1d2742] shadow-[4px_4px_0_#1d2742] flex items-center justify-center sm:justify-start gap-2 text-xs sm:text-sm font-bold">
          <Sparkles className="h-4 w-4 text-[#e5533d] shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* ─── TOP BAR (Aligned, SongSearchPicker + Smart Back) ─── */}
      <FlipbookToolbar
        theme="forest-mat"
        maxWidthClass="max-w-5xl"
        className="mb-5 sm:mb-7"
        readOnly={readOnly}
        backHref={smartBack.href}
        backLabel={smartBack.label}
        onBackClick={smartBack.onReturnClick}
        titleBadge="Vol. 03 · Our Little Adventure"
        song={data.song?.src ? { src: data.song.src, title: data.song.title } : null}
        externalSongControls={
          canEdit || readOnly
            ? {
                isPlaying,
                onTogglePlay: toggleMusic,
                onOpenPicker: () => setIsSongPickerOpen(true),
              }
            : undefined
        }
        showTemplatesLink
        isUnlocked={canEdit}
        unlockLabel="Unlock"
        onUnlockClick={() => setIsUnlockModalOpen(true)}
        onSaveClick={handleSaveClick}
        isSaving={isSaving}
        saveDisabled={Boolean(uploadingSlot)}
        saveLabel="Share"
        onQuickShareClick={savedId ? handleCopyShareLink : undefined}
        copiedQuickShare={copiedLink}
      />

      {/* Share Link Banner after saving */}
      {!readOnly && savedId && (
        <div className="relative z-30 w-full max-w-2xl mb-6 p-3.5 sm:p-4 rounded-2xl bg-[#fbf6ea] text-[#1d2742] border-2 border-[#1d2742] shadow-[5px_5px_0_#1d2742] flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="min-w-0 text-center sm:text-left">
            <span className={`${styles.type} text-[10px] uppercase tracking-widest text-[#e5533d] font-bold block`}>
              ★ Ready to share ★
            </span>
            <p className="font-mono text-xs sm:text-sm text-[#1d2742] truncate">{fullShareUrl}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="px-4 py-2 rounded-xl bg-[#f7d56a] hover:bg-[#efc74c] text-[#1d2742] border-2 border-[#1d2742] shadow-[2px_2px_0_#1d2742] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedLink ? "Link Copied" : "Copy share link"}</span>
            </button>
            <Link
              href={sharePath}
              className="p-2 rounded-xl bg-white hover:bg-[#9cc9ee]/30 text-[#1d2742] border-2 border-[#1d2742] shadow-[2px_2px_0_#1d2742]"
              title="Open public page"
            >
              <ExternalLink className="h-4 w-4" />
            </Link>
          </div>
        </div>
      )}

      {/* ─── THE KRAFT-PAPER SCRAPBOOK SHEET ─── */}
      <ScrapbookSheet
        data={displayData}
        editable={canEdit}
        uploadingSlot={uploadingSlot}
        onTitleChange={(nextTitle) => persistDraft({ ...data, title: nextTitle })}
        onOwnerNameChange={(nextOwner) => persistDraft({ ...data, ownerName: nextOwner })}
        onPhotoSelect={handlePhotoSelect}
        onCaptionChange={(shape, nextCaption) =>
          persistDraft({
            ...data,
            captions: { ...data.captions, [shape]: nextCaption },
          })
        }
        onHeadlineChange={(nextHeadline) =>
          persistDraft({
            ...data,
            news: { ...data.news, headline: nextHeadline },
          })
        }
        onStoryChange={(nextStory) =>
          persistDraft({
            ...data,
            news: { ...data.news, story: nextStory },
          })
        }
      />

      {/* ─── PUBLIC READ-ONLY FOOTER CTA: "Make your own scrapbook" ─── */}
      {readOnly && (
        <div className="relative z-20 mt-10 mb-4 flex flex-col items-center gap-2">
          <Link
            href="/adventure"
            className={`${styles.hand} inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#f7d56a] hover:bg-[#f2ca4b] text-[#1d2742] text-xl sm:text-2xl font-bold border-2 border-[#1d2742] shadow-[4px_4px_0_#1d2742] transition-transform hover:-translate-y-0.5 active:translate-y-0`}
          >
            <Sparkles className="h-5 w-5 text-[#e5533d]" />
            <span>Make your own scrapbook</span>
          </Link>
        </div>
      )}

      {/* Song Picker Modal */}
      <SongSearchPicker
        isOpen={isSongPickerOpen}
        onClose={() => setIsSongPickerOpen(false)}
        currentSongSrc={data.song?.src || "/music/miguel-sure-thing.mp3"}
        templateType="adventure-scrapbook"
        onSelect={(track) => {
          persistDraft({
            ...data,
            song: {
              src: track.src,
              title: track.title,
            },
          });
          showToast(`🎵 Selected "${track.title}"`);
        }}
      />

      {/* Share Modal */}
      {savedId && (
        <ShareModal
          isOpen={isShareModalOpen}
          onClose={() => setIsShareModalOpen(false)}
          slug={savedId}
          customUrl={fullShareUrl}
          title={data.title || "Our Little Adventure"}
        />
      )}

      {/* Premium Checkout / Unlock Modal */}
      <PremiumUnlockModal
        isOpen={isUnlockModalOpen}
        onClose={() => setIsUnlockModalOpen(false)}
        onUnlocked={() => {
          setIsUnlocked(true);
          setIsUnlockModalOpen(false);
          showToast("Unlocked! Tap any shape to add your photos.");
        }}
      />
    </div>
  );
}
