"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Eye,
  Gift,
  ImagePlus,
  Loader2,
  Music,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import HolidayCardStageFrame, {
  type HolidayCardStageHandle,
} from "@/src/components/holiday-cards/HolidayCardStageFrame";
import SongSearchPicker from "@/src/components/SongSearchPicker";
import {
  type HolidayCardSong,
  type HolidayCardState,
  type HolidayCardTemplate,
  getDefaultHolidayCardState,
} from "@/src/lib/holiday-card";
import { useAuth } from "@/src/context/AuthContext";
import { getAuthHeaders, uploadImage } from "@/src/lib/supabase";
import { useStopAudioOnLeave } from "@/src/hooks/useStopAudioOnLeave";

interface HolidayCardEditorProps {
  template: HolidayCardTemplate;
}

export default function HolidayCardEditor({
  template,
}: HolidayCardEditorProps) {
  const { user, openAuthModal } = useAuth();
  const stageRef = useRef<HolidayCardStageHandle | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const storageKey = `lovepage_holiday_card_${template.id}`;

  const [state, setState] = useState<HolidayCardState>(() =>
    getDefaultHolidayCardState(template)
  );
  const [hydrated, setHydrated] = useState(false);
  const [isOpen, setIsOpen] = useState(true);
  const [previewAsFriend, setPreviewAsFriend] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isSongPickerOpen, setIsSongPickerOpen] = useState(false);
  const [isPlayingSong, setIsPlayingSong] = useState(false);
  const [saving, setSaving] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useStopAudioOnLeave(audioRef, () => setIsPlayingSong(false));

  // Restore saved local draft on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<HolidayCardState>;
        const parsedSong =
          parsed.song &&
          typeof parsed.song === "object" &&
          typeof parsed.song.src === "string" &&
          parsed.song.src.trim()
            ? {
                src: parsed.song.src.trim(),
                title:
                  typeof parsed.song.title === "string" &&
                  parsed.song.title.trim()
                    ? parsed.song.title.trim().slice(0, 120)
                    : "Selected Song",
                albumArt:
                  typeof parsed.song.albumArt === "string"
                    ? parsed.song.albumArt
                    : undefined,
              }
            : null;
        setState((prev) => ({
          to: typeof parsed.to === "string" ? parsed.to.slice(0, 40) : prev.to,
          from:
            typeof parsed.from === "string"
              ? parsed.from.slice(0, 40)
              : prev.from,
          msg:
            typeof parsed.msg === "string"
              ? parsed.msg.slice(0, 500)
              : prev.msg,
          photo:
            parsed.photo === null || typeof parsed.photo === "string"
              ? parsed.photo
              : prev.photo,
          song: parsedSong,
        }));
      }
    } catch {}
    setHydrated(true);
  }, [storageKey]);

  // Persist local draft whenever user edits (skip non-persistent blob: URLs)
  useEffect(() => {
    if (!hydrated) return;
    try {
      const persistPhoto =
        state.photo && state.photo.startsWith("blob:") ? null : state.photo;
      localStorage.setItem(
        storageKey,
        JSON.stringify({ ...state, photo: persistPhoto })
      );
    } catch {}
  }, [state, hydrated, storageKey]);

  // Pause card preview audio only when opening the SongSearchPicker so preview tracks don't overlap
  useEffect(() => {
    if (isSongPickerOpen && audioRef.current) {
      audioRef.current.pause();
      setIsPlayingSong(false);
    }
  }, [isSongPickerOpen]);

  const startSongPlayback = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !state.song?.src) return;
    if (!audio.paused) return;
    audio
      .play()
      .then(() => setIsPlayingSong(true))
      .catch(() => setIsPlayingSong(false));
  }, [state.song?.src]);

  const toggleSongPlayback = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !state.song?.src) return;
    if (!audio.paused) {
      audio.pause();
      setIsPlayingSong(false);
    } else {
      audio
        .play()
        .then(() => setIsPlayingSong(true))
        .catch(() => {
          setIsPlayingSong(false);
          toast.error("Tap Play again to start the song on this device.");
        });
    }
  }, [state.song?.src]);

  const handleSongSelect = (track: HolidayCardSong) => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsPlayingSong(false);
    setState((prev) => ({
      ...prev,
      song: {
        src: track.src,
        title: track.title,
        albumArt: track.albumArt,
      },
    }));
    setShareUrl(null);
    toast.success(`Added "${track.title}" to your 3D card!`);
  };

  const handleRemoveSong = () => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsPlayingSong(false);
    setState((prev) => ({ ...prev, song: null }));
    setShareUrl(null);
  };

  const handleToggleOpen = () => {
    const next = !isOpen;
    setIsOpen(next);
    stageRef.current?.setOpen(next, 1.6);
    if (next && state.song?.src && previewAsFriend) {
      startSongPlayback();
    }
  };

  const handleToggleFriendPreview = () => {
    const next = !previewAsFriend;
    setPreviewAsFriend(next);
    stageRef.current?.setMode(next ? "viewer" : "editor");
    setIsOpen(!next);
  };

  const handlePhotoFile = async (file: File | undefined | null) => {
    if (!file) return;
    setPhotoError(null);

    if (!user) {
      toast.info("Please sign in to upload your personal photo.");
      openAuthModal();
      return;
    }

    if (file.size > 30 * 1024 * 1024) {
      setPhotoError("That photo is over 30 MB. Please choose a smaller image.");
      return;
    }

    const previousPhoto = state.photo;
    let instantPreviewUrl: string | null = null;
    try {
      instantPreviewUrl = URL.createObjectURL(file);
      setState((prev) => ({ ...prev, photo: instantPreviewUrl }));
      if (!isOpen) {
        setIsOpen(true);
        stageRef.current?.setOpen(true, 1.2);
      }
    } catch {}

    setUploadingPhoto(true);
    try {
      const permanentUrl = await uploadImage(file, {
        templateType: `holiday-card-${template.id}`,
        slotName: "polaroid",
      });
      setState((prev) => ({ ...prev, photo: permanentUrl }));
      setShareUrl(null);
      toast.success("Photo added to your 3D card!");
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Could not upload photo. Please try a JPG, PNG, or HEIC image.";
      setPhotoError(msg);
      toast.error(msg);
      setState((prev) => ({ ...prev, photo: previousPhoto }));
    } finally {
      setUploadingPhoto(false);
      if (instantPreviewUrl) {
        setTimeout(() => URL.revokeObjectURL(instantPreviewUrl!), 2000);
      }
    }
  };

  const handleReset = () => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsPlayingSong(false);
    const defaults = getDefaultHolidayCardState(template);
    setState(defaults);
    setPhotoError(null);
    setShareUrl(null);
    try {
      localStorage.removeItem(storageKey);
    } catch {}
    toast.success("Reset to default sample card.");
  };

  const handleSaveAndShare = async () => {
    if (!state.msg.trim()) {
      toast.error("Please write a holiday message first.");
      return;
    }
    if (uploadingPhoto) {
      toast.info("Please wait a moment while your photo finishes uploading.");
      return;
    }
    if (!user) {
      toast.info("Please sign in to save and get your shareable 3D card link.");
      openAuthModal();
      return;
    }

    setSaving(true);
    try {
      const authHeaders = await getAuthHeaders();
      let safePhoto =
        state.photo && state.photo.startsWith("blob:") ? null : state.photo;

      // If photo fell back to a local data URL during a brief network hiccup, upload it now
      if (safePhoto && safePhoto.startsWith("data:image/")) {
        const upRes = await fetch("/api/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeaders },
          body: JSON.stringify({
            base64: safePhoto,
            filename: `${template.id}-polaroid.jpg`,
            templateType: `holiday-card-${template.id}`,
            slotName: "polaroid",
          }),
        });
        if (upRes.ok) {
          const upJson = await upRes.json().catch(() => ({}));
          if (typeof upJson.url === "string" && upJson.url.startsWith("http")) {
            safePhoto = upJson.url;
            setState((prev) => ({ ...prev, photo: safePhoto }));
          }
        }
      }

      const res = await fetch("/api/holiday-card", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          templateId: template.id,
          to: state.to.trim(),
          from: state.from.trim(),
          msg: state.msg.trim(),
          photo: safePhoto,
          song: state.song,
        }),
      });

      const json = await res.json().catch(() => ({}));
      if (res.status === 401) {
        openAuthModal();
        return;
      }
      if (!res.ok || !json.publicUrl) {
        throw new Error(json.error || "Could not save your 3D Holiday Card.");
      }

      const fullUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}${json.publicUrl}`
          : json.publicUrl;
      setShareUrl(fullUrl);
      setCopied(false);
      toast.success("Your 3D Holiday Card link is ready!");
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Could not save your 3D Holiday Card right now.";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleCopyShareUrl = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success("Share link copied!");
      setTimeout(() => setCopied(false), 2200);
    } catch {
      toast.error("Could not copy automatically — tap the link box to copy.");
    }
  };

  const handleNativeShare = async () => {
    if (!shareUrl || typeof navigator === "undefined" || !navigator.share) return;
    try {
      await navigator.share({
        title: state.to
          ? `${template.name} for ${state.to}`
          : `${template.name} 3D Card`,
        text: state.from
          ? `${state.from} sent you a 3D holiday card!`
          : "You received a 3D holiday card!",
        url: shareUrl,
      });
    } catch {}
  };

  return (
    <div className="min-h-[100dvh] bg-[#0b1a13] text-[#f4efe6] flex flex-col">
      {/* ── Clean Responsive Top Header (Zero crowding on any phone) ── */}
      <header className="sticky top-0 z-30 h-14 px-3 sm:px-5 bg-[#0e2018]/95 backdrop-blur-md border-b border-[#244334] flex items-center justify-between gap-2 shrink-0">
        {/* Left: Back + LovePage Brand Wordmark + Title */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <Link
            href="/holiday-cards"
            aria-label="Back to 3D Holiday Cards"
            className="h-9 w-9 sm:w-auto sm:px-3 inline-flex items-center justify-center gap-1.5 rounded-full bg-white/6 hover:bg-white/12 border border-[#284a3a] text-xs font-semibold text-[#d5dfd8] hover:text-white transition-colors shrink-0"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Back</span>
          </Link>

          <Link
            href="/"
            aria-label="LovePage Home"
            className="inline-flex items-baseline select-none shrink-0 leading-none"
          >
            <span className="text-[19px] sm:text-[21px] font-black tracking-[-0.045em] text-[#f7f2e8]">
              lovepage
            </span>
            <span className="text-[21px] sm:text-[23px] font-black text-[#cf493e]">
              .
            </span>
          </Link>

          <div className="hidden md:flex items-center gap-2 pl-2 border-l border-[#284a3a] min-w-0">
            <span className="px-2 py-0.5 rounded-full bg-[#d9b25e]/15 border border-[#d9b25e]/40 text-[#f0d894] text-[10px] font-bold uppercase tracking-wider shrink-0">
              Vol. {template.vol}
            </span>
            <span className="text-xs font-semibold text-[#c6d4ca] truncate">
              {template.name}
            </span>
          </div>
        </div>

        {/* Right: Equal-height crisp pill buttons */}
        <div className="flex items-center gap-2 shrink-0">
          {state.song?.src && !previewAsFriend && (
            <button
              type="button"
              onClick={toggleSongPlayback}
              aria-label={isPlayingSong ? "Pause song" : "Play song"}
              title={state.song.title}
              className={`hidden sm:inline-flex h-9 items-center gap-1.5 px-3 rounded-full border text-xs font-semibold transition-colors cursor-pointer max-w-[180px] ${
                isPlayingSong
                  ? "bg-[#d9b25e]/20 border-[#d9b25e]/60 text-[#f0d894]"
                  : "bg-white/8 hover:bg-white/15 border-[#2d5240] text-[#d5dfd8]"
              }`}
            >
              {isPlayingSong ? (
                <Pause className="h-3.5 w-3.5 fill-current shrink-0" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current shrink-0 translate-x-[0.5px]" />
              )}
              <span className="truncate">{state.song.title}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleOpen}
            className="h-9 px-3 sm:px-3.5 rounded-full bg-white/8 hover:bg-white/15 border border-[#2d5240] text-xs font-semibold text-[#f4efe6] inline-flex items-center justify-center transition-colors cursor-pointer whitespace-nowrap"
          >
            {isOpen ? "Front" : "Open"}
          </button>

          <button
            type="button"
            onClick={handleToggleFriendPreview}
            className={`h-9 px-3 sm:px-3.5 rounded-full text-xs font-semibold border inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              previewAsFriend
                ? "bg-[#f0d894] text-[#1b130d] border-transparent"
                : "bg-white/8 hover:bg-white/15 border-[#2d5240] text-[#f0d894]"
            }`}
          >
            <Eye className="h-3.5 w-3.5 shrink-0" />
            <span>{previewAsFriend ? "Edit" : "Preview"}</span>
          </button>
        </div>
      </header>

      {/* ── Main Responsive Workspace: Stage Left/Top, Calm Editor Right/Bottom ── */}
      <div
        className={`flex-1 grid min-h-0 ${
          previewAsFriend
            ? "grid-cols-1"
            : "grid-cols-1 lg:grid-cols-[minmax(0,1fr)_410px]"
        }`}
      >
        {/* 3D Interactive Card Stage */}
        <div
          className={`relative bg-[#110c09] overflow-hidden ${
            previewAsFriend
              ? "h-[calc(100dvh-3.5rem)]"
              : "h-[48dvh] min-h-[290px] sm:h-[52dvh] lg:h-[calc(100dvh-3.5rem)]"
          }`}
        >
          <HolidayCardStageFrame
            stageTpl={template.stageTpl}
            mode={previewAsFriend ? "viewer" : "editor"}
            card={{
              to: state.to,
              from: state.from,
              msg: state.msg,
              photo: state.photo,
            }}
            placeholder="Your holiday message will appear here."
            stageRef={stageRef}
            onOpenStateChange={setIsOpen}
            onUserOpened={() => {
              if (previewAsFriend && state.song?.src) {
                startSongPlayback();
              }
            }}
            title={`${template.name} Interactive 3D Card`}
          />

          {/* Editor Stage Bottom Overlays: Mobile Music Pill (if song chosen) + LovePage Credit */}
          {!previewAsFriend && (
            <>
              {state.song?.src && (
                <button
                  type="button"
                  onClick={toggleSongPlayback}
                  className="sm:hidden absolute bottom-3 left-3 z-10 inline-flex items-center gap-2 max-w-[62vw] pl-1.5 pr-3 h-8 rounded-full bg-[#11271d]/88 border border-[#d9b25e]/45 backdrop-blur-md text-[11px] font-semibold text-[#f4efe6] shadow-md cursor-pointer"
                >
                  <span className="h-5 w-5 rounded-full bg-[#f0d894] text-[#1b130d] flex items-center justify-center shrink-0">
                    {isPlayingSong ? (
                      <Pause className="h-2.5 w-2.5 fill-current" />
                    ) : (
                      <Play className="h-2.5 w-2.5 fill-current translate-x-[0.5px]" />
                    )}
                  </span>
                  <span className="truncate">{state.song.title}</span>
                </button>
              )}

              <div className="hidden sm:flex items-center gap-2 absolute bottom-4 left-4 z-10 px-3 py-1.5 rounded-full bg-black/55 backdrop-blur-md border border-white/10 text-[11px] text-[#d5dfd8] pointer-events-none">
                <Sparkles className="h-3 w-3 text-[#f0d894]" />
                <span>Drag to rotate · Tap train, bear, tree, or sky</span>
              </div>

              <div className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 z-10 px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-xs border border-white/10 text-[11px] font-bold tracking-[-0.02em] text-[#f4efe6]/85 pointer-events-none">
                lovepage<span className="text-[#cf493e]">.</span>
              </div>
            </>
          )}

          {/* Friend Preview Bottom Controls (Exact Recipient Experience — Equal-Width Grid) */}
          {previewAsFriend && (
            <div className="absolute inset-x-0 bottom-[max(14px,env(safe-area-inset-bottom))] z-20 px-4 pointer-events-none">
              <div className="w-full max-w-sm mx-auto flex flex-col items-center gap-2.5">
                {state.song?.src && (
                  <button
                    type="button"
                    onClick={toggleSongPlayback}
                    className="pointer-events-auto inline-flex items-center justify-center gap-2.5 w-full max-w-[300px] h-10 pl-1.5 pr-3.5 rounded-full bg-[#11271d]/90 hover:bg-[#173326] border border-[#d9b25e]/45 backdrop-blur-md text-xs font-semibold text-[#f4efe6] shadow-lg transition-all active:scale-[0.98] cursor-pointer"
                  >
                    <span className="h-7 w-7 rounded-full bg-gradient-to-b from-[#f0d894] to-[#cfa04b] text-[#1b130d] flex items-center justify-center shrink-0">
                      {isPlayingSong ? (
                        <Pause className="h-3.5 w-3.5 fill-current" />
                      ) : (
                        <Play className="h-3.5 w-3.5 fill-current translate-x-[0.5px]" />
                      )}
                    </span>
                    <span className="truncate flex-1 text-left">
                      {state.song.title}
                    </span>
                    <Music
                      className={`h-3.5 w-3.5 text-[#f0d894] shrink-0 ${
                        isPlayingSong ? "animate-pulse" : ""
                      }`}
                    />
                  </button>
                )}

                {!isOpen ? (
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(true);
                      stageRef.current?.setOpen(true, 2.0);
                      if (state.song?.src) startSongPlayback();
                    }}
                    className="pointer-events-auto w-full max-w-[240px] h-11 px-5 rounded-full bg-gradient-to-b from-[#f0d894] to-[#cfa04b] text-[#1b130d] text-sm font-bold shadow-lg inline-flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer"
                  >
                    <Sparkles className="h-4 w-4 shrink-0" />
                    <span>Open the card</span>
                  </button>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5 w-full max-w-[300px]">
                    <button
                      type="button"
                      onClick={() => stageRef.current?.openNote()}
                      className="pointer-events-auto h-11 w-full px-3 rounded-full bg-[#11271d]/90 border border-[#2d5240] text-[#f4efe6] text-xs font-semibold backdrop-blur-md inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <BookOpen className="h-3.5 w-3.5 text-[#f0d894] shrink-0" />
                      <span>Read Note</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsOpen(false);
                        stageRef.current?.setOpen(false, 1.6);
                      }}
                      className="pointer-events-auto h-11 w-full px-3 rounded-full bg-[#11271d]/90 border border-[#2d5240] text-[#f4efe6] text-xs font-semibold backdrop-blur-md inline-flex items-center justify-center whitespace-nowrap cursor-pointer"
                    >
                      Close Card
                    </button>
                  </div>
                )}

                <p className="text-[11px] font-semibold tracking-tight text-[#b5c6ba]/80">
                  Made with{" "}
                  <span className="font-black text-[#f4efe6]">
                    lovepage<span className="text-[#cf493e]">.</span>
                  </span>
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Right / Bottom Editorial Customizer Panel */}
        {!previewAsFriend && (
          <aside className="bg-[#11271d] border-t lg:border-t-0 lg:border-l border-[#254636] flex flex-col lg:h-[calc(100dvh-3.5rem)] lg:overflow-y-auto">
            <div className="p-4 sm:p-6 space-y-5 flex-1">
              {/* Intro */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#d9b25e] mb-1">
                    <Gift className="h-3.5 w-3.5" />
                    <span>3D Holiday Card · Vol. {template.vol} of 3</span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-extrabold text-[#f7f2e8] leading-tight">
                    Personalize Your Card
                  </h2>
                  <p className="text-xs text-[#a8bdb0] mt-0.5">
                    Updates live on the 3D pop-up card.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleReset}
                  title="Reset to default sample"
                  aria-label="Reset card to sample"
                  className="h-9 w-9 rounded-xl bg-white/5 hover:bg-white/10 border border-[#284a3a] text-[#a8bdb0] hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>

              {/* Step 1: Words */}
              <section className="space-y-3 pt-4 border-t border-[#224132]">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#d9b25e]">
                  1. Your Words
                </h3>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="block text-xs font-semibold text-[#c0d1c6] mb-1.5">
                      To
                    </span>
                    <input
                      type="text"
                      maxLength={40}
                      value={state.to}
                      onChange={(e) => {
                        setState((prev) => ({ ...prev, to: e.target.value }));
                        setShareUrl(null);
                        if (!isOpen) {
                          setIsOpen(true);
                          stageRef.current?.setOpen(true, 1.2);
                        }
                      }}
                      placeholder="Ana"
                      className="w-full h-11 px-3 rounded-xl bg-[#0b1c14] border border-[#284a3a] text-[#f4efe6] text-base sm:text-sm placeholder:text-[#6f8778] focus:outline-none focus:border-[#d9b25e]"
                    />
                  </label>

                  <label className="block">
                    <span className="block text-xs font-semibold text-[#c0d1c6] mb-1.5">
                      From
                    </span>
                    <input
                      type="text"
                      maxLength={40}
                      value={state.from}
                      onChange={(e) => {
                        setState((prev) => ({ ...prev, from: e.target.value }));
                        setShareUrl(null);
                        if (!isOpen) {
                          setIsOpen(true);
                          stageRef.current?.setOpen(true, 1.2);
                        }
                      }}
                      placeholder="Your name"
                      className="w-full h-11 px-3 rounded-xl bg-[#0b1c14] border border-[#284a3a] text-[#f4efe6] text-base sm:text-sm placeholder:text-[#6f8778] focus:outline-none focus:border-[#d9b25e]"
                    />
                  </label>
                </div>

                <label className="block">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-semibold text-[#c0d1c6]">
                      Message
                    </span>
                    <span className="text-[11px] font-mono text-[#8ea597]">
                      {state.msg.length} / 500
                    </span>
                  </div>
                  <textarea
                    rows={4}
                    maxLength={500}
                    value={state.msg}
                    onChange={(e) => {
                      setState((prev) => ({ ...prev, msg: e.target.value }));
                      setShareUrl(null);
                      if (!isOpen) {
                        setIsOpen(true);
                        stageRef.current?.setOpen(true, 1.2);
                      }
                    }}
                    placeholder="Write something warm they'll want to keep."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0b1c14] border border-[#284a3a] text-[#f4efe6] text-base sm:text-sm leading-relaxed placeholder:text-[#6f8778] focus:outline-none focus:border-[#d9b25e] resize-y"
                  />
                </label>
              </section>

              {/* Step 2: Optional Polaroid Photo */}
              <section className="space-y-3 pt-4 border-t border-[#224132]">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#d9b25e]">
                    2. Polaroid Photo{" "}
                    <span className="font-normal normal-case text-[#8ea597]">
                      (optional)
                    </span>
                  </h3>
                  {state.photo !== "sample" && (
                    <button
                      type="button"
                      onClick={() => {
                        setState((prev) => ({ ...prev, photo: "sample" }));
                        setShareUrl(null);
                      }}
                      className="text-[11px] font-semibold text-[#f0d894] hover:underline cursor-pointer shrink-0"
                    >
                      Use sample art
                    </button>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.heic,.heif"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    void handlePhotoFile(f);
                  }}
                />

                {state.photo && state.photo !== "sample" ? (
                  <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#0b1c14] border border-[#284a3a]">
                    <div className="relative h-14 w-14 rounded-xl overflow-hidden bg-[#173326] border border-[#2d5240] shrink-0">
                      <img
                        src={state.photo}
                        alt="Uploaded holiday memory"
                        className="w-full h-full object-cover"
                      />
                      {uploadingPhoto && (
                        <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
                          <Loader2 className="h-5 w-5 text-[#f0d894] animate-spin" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-[#f4efe6] truncate">
                        {uploadingPhoto
                          ? "Optimizing & uploading…"
                          : "Photo placed on card"}
                      </p>
                      <div className="grid grid-cols-2 gap-2 mt-2">
                        <button
                          type="button"
                          disabled={uploadingPhoto}
                          onClick={() => fileInputRef.current?.click()}
                          className="h-8 px-3 rounded-full bg-white/10 hover:bg-white/15 text-[11px] font-semibold text-[#f4efe6] transition-colors cursor-pointer disabled:opacity-50"
                        >
                          Change
                        </button>
                        <button
                          type="button"
                          disabled={uploadingPhoto}
                          onClick={() => {
                            setState((prev) => ({ ...prev, photo: null }));
                            setShareUrl(null);
                          }}
                          className="h-8 px-3 inline-flex items-center justify-center gap-1 rounded-full bg-red-500/15 hover:bg-red-500/25 text-[11px] font-semibold text-red-200 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="h-3 w-3 shrink-0" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadingPhoto}
                      className="w-full flex flex-col items-center justify-center gap-1.5 py-4 px-4 rounded-2xl border border-dashed border-[#345d4a] hover:border-[#d9b25e] bg-[#0b1c14]/70 hover:bg-[#0b1c14] transition-colors cursor-pointer"
                    >
                      <ImagePlus className="h-5 w-5 text-[#f0d894]" />
                      <span className="text-xs font-bold text-[#f0d894]">
                        Upload your photo (JPG, PNG, HEIC)
                      </span>
                      <span className="text-[11px] text-[#8ea597]">
                        {state.photo === "sample"
                          ? "Currently showing cozy sample snapshot"
                          : "No photo on card — tap to add one"}
                      </span>
                    </button>

                    {state.photo === "sample" && (
                      <button
                        type="button"
                        onClick={() => {
                          setState((prev) => ({ ...prev, photo: null }));
                          setShareUrl(null);
                        }}
                        className="text-[11px] font-medium text-[#9fb3a6] hover:text-white underline underline-offset-2 cursor-pointer"
                      >
                        Remove sample photo (text-only note)
                      </button>
                    )}
                  </div>
                )}

                {photoError && (
                  <p className="text-xs text-[#ff9b8f] font-medium">
                    {photoError}
                  </p>
                )}
              </section>

              {/* Step 3: Optional Background Song */}
              <section className="space-y-3 pt-4 border-t border-[#224132]">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#d9b25e] flex items-center gap-1.5">
                    <Music className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      3. Background Song{" "}
                      <span className="font-normal normal-case text-[#8ea597]">
                        (optional)
                      </span>
                    </span>
                  </h3>
                  {state.song && (
                    <button
                      type="button"
                      onClick={handleRemoveSong}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9fb3a6] hover:text-red-300 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>

                {state.song ? (
                  <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#0b1c14] border border-[#284a3a]">
                    <button
                      type="button"
                      onClick={toggleSongPlayback}
                      aria-label={isPlayingSong ? "Pause song" : "Play song"}
                      className="relative h-11 w-11 rounded-full bg-gradient-to-b from-[#f0d894] to-[#cfa04b] text-[#1b130d] flex items-center justify-center shrink-0 shadow-sm cursor-pointer overflow-hidden active:scale-95 transition-transform"
                    >
                      {state.song.albumArt ? (
                        <>
                          <img
                            src={state.song.albumArt}
                            alt=""
                            className="absolute inset-0 w-full h-full object-cover opacity-35"
                          />
                          <span className="relative z-10 h-7 w-7 rounded-full bg-[#11271d]/85 text-[#f0d894] flex items-center justify-center">
                            {isPlayingSong ? (
                              <Pause className="h-3.5 w-3.5 fill-current" />
                            ) : (
                              <Play className="h-3.5 w-3.5 fill-current translate-x-[0.5px]" />
                            )}
                          </span>
                        </>
                      ) : isPlayingSong ? (
                        <Pause className="h-4 w-4 fill-current" />
                      ) : (
                        <Play className="h-4 w-4 fill-current translate-x-[0.5px]" />
                      )}
                    </button>

                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-[#f4efe6] truncate">
                        {state.song.title}
                      </p>
                      <p className="text-[11px] text-[#8ea597] mt-0.5 truncate">
                        {isPlayingSong
                          ? "Playing — stays on as you interact"
                          : "Plays when your friend opens the card"}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsSongPickerOpen(true)}
                      className="h-8 px-3 rounded-full bg-white/10 hover:bg-white/15 text-[11px] font-semibold text-[#f4efe6] shrink-0 transition-colors cursor-pointer"
                    >
                      Change
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsSongPickerOpen(true)}
                    className="w-full flex flex-col items-center justify-center gap-1.5 py-4 px-4 rounded-2xl border border-dashed border-[#345d4a] hover:border-[#d9b25e] bg-[#0b1c14]/70 hover:bg-[#0b1c14] transition-colors cursor-pointer"
                  >
                    <Music className="h-5 w-5 text-[#f0d894]" />
                    <span className="text-xs font-bold text-[#f0d894]">
                      Add a Song or Upload MP3
                    </span>
                    <span className="text-[11px] text-[#8ea597]">
                      Plays automatically when they open your 3D card
                    </span>
                  </button>
                )}
              </section>
            </div>

            {/* Sticky Bottom Save & Share Action Bar */}
            <div className="sticky bottom-0 z-20 px-4 sm:px-6 pt-3 pb-[max(0.9rem,env(safe-area-inset-bottom))] bg-[#11271d]/96 backdrop-blur-md border-t border-[#254636] space-y-2">
              <button
                type="button"
                onClick={handleSaveAndShare}
                disabled={saving || uploadingPhoto}
                className="w-full h-12 px-5 rounded-full bg-gradient-to-b from-[#f0d894] to-[#cfa04b] hover:brightness-105 text-[#1b130d] font-bold text-sm shadow-[0_8px_24px_rgba(0,0,0,0.35)] flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-60 cursor-pointer"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Creating Share Link…</span>
                  </>
                ) : (
                  <>
                    <Share2 className="h-4 w-4" />
                    <span>Save &amp; Get Share Link</span>
                  </>
                )}
              </button>
              <p className="text-[11px] text-[#8ea597] text-center">
                Crafted on{" "}
                <span className="font-bold text-[#d5dfd8]">
                  lovepage<span className="text-[#cf493e]">.</span>
                </span>{" "}
                · Free to save &amp; share
              </p>
            </div>
          </aside>
        )}
      </div>

      {/* ── Share Link Ready Modal ───────────────────────────── */}
      {shareUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/72 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShareUrl(null)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#11271d] border-t sm:border border-[#2d5240] p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl text-[#f4efe6]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[11px] font-bold mb-2">
                  <Check className="h-3 w-3" />
                  <span>Saved to Your Account</span>
                </span>
                <h3 className="text-xl font-extrabold text-[#f7f2e8]">
                  Your 3D Holiday Card is Ready!
                </h3>
                <p className="text-xs text-[#a8bdb0] mt-1">
                  Send this link to {state.to.trim() || "your friend"}. They can open the 3D card{state.song ? " with your song" : ""} right away — no login required.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShareUrl(null)}
                aria-label="Close"
                className="p-1.5 rounded-xl text-[#a8bdb0] hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 p-2 rounded-2xl bg-[#0b1c14] border border-[#284a3a] mb-4">
              <input
                type="text"
                readOnly
                value={shareUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="flex-1 bg-transparent px-2 text-xs font-mono text-[#f0d894] focus:outline-none min-w-0"
              />
              <button
                type="button"
                onClick={handleCopyShareUrl}
                className="h-9 inline-flex items-center justify-center gap-1.5 px-3.5 rounded-xl bg-[#f0d894] hover:bg-[#f6e3ad] text-[#1b130d] text-xs font-bold shrink-0 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <a
                href={shareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-11 inline-flex items-center justify-center gap-1.5 px-4 rounded-full bg-white/10 hover:bg-white/15 border border-[#2d5240] text-xs font-bold text-[#f4efe6] transition-colors"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Open Friend View</span>
              </a>
              {typeof navigator !== "undefined" &&
                typeof navigator.share === "function" && (
                  <button
                    type="button"
                    onClick={handleNativeShare}
                    className="h-11 inline-flex items-center justify-center gap-1.5 px-4 rounded-full bg-gradient-to-b from-[#f0d894] to-[#cfa04b] text-[#1b130d] text-xs font-bold cursor-pointer"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>Share Link</span>
                  </button>
                )}
            </div>
          </div>
        </div>
      )}

      {/* Song Search & MP3 Upload Studio */}
      <SongSearchPicker
        isOpen={isSongPickerOpen}
        onClose={() => setIsSongPickerOpen(false)}
        onSelect={handleSongSelect}
        currentSongSrc={state.song?.src}
      />

      {state.song?.src && (
        <audio
          ref={audioRef}
          src={state.song.src}
          loop
          preload="metadata"
          onPlay={() => setIsPlayingSong(true)}
          onPause={() => setIsPlayingSong(false)}
          onEnded={() => setIsPlayingSong(false)}
        />
      )}
    </div>
  );
}
