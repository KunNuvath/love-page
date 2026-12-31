"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Music,
  Pause,
  Play,
  Sparkles,
  X,
} from "lucide-react";
import PhotoStripTemplate, { ScaledFrame } from "./PhotoStripTemplate";
import { getPhotoBoothTemplate, type StoredPhotoBooth } from "@/src/lib/photo-booth";
import { downloadPhotoStripPng } from "@/src/lib/photo-booth-export";
import { useStopAudioOnLeave } from "@/src/hooks/useStopAudioOnLeave";

export default function PhotoBoothShareView({ data }: { data: StoredPhotoBooth }) {
  const template = getPhotoBoothTemplate(data.templateId)!;
  const photos = data.photos.slice(0, template.photoCount);
  const rootRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useStopAudioOnLeave(audioRef, () => setIsPlaying(false));

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxIndex(null);
      } else if (e.key === "ArrowRight") {
        setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % photos.length));
      } else if (e.key === "ArrowLeft") {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + photos.length) % photos.length
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxIndex, photos.length]);

  const toggleMusic = () => {
    const audio = audioRef.current;
    if (!audio || !data.song?.src) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  };

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      await downloadPhotoStripPng(
        template,
        { photos: data.photos, texts: data.texts, song: data.song },
        rootRef.current
      );
      toast.success("Photo saved as PNG!");
    } catch {
      toast.error("Could not export PNG. Please try again.");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div
      ref={rootRef}
      className="h-[100dvh] w-full overflow-hidden overscroll-none touch-manipulation bg-[#141416] bg-[radial-gradient(circle_at_50%_0%,#22222a_0%,#141416_65%)] text-[#f4f4f6] px-3 sm:px-6 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] flex flex-col items-center justify-between gap-2"
    >
      {/* Top Bar */}
      <div className="w-full max-w-2xl mx-auto flex items-center justify-between gap-2 shrink-0">
        <Link
          href="/"
          className="h-8 inline-flex items-center font-black tracking-[-0.045em] text-lg sm:text-xl leading-none text-white select-none whitespace-nowrap shrink-0"
        >
          lovepage<span className="text-[#cf493e]">.</span>
        </Link>

        {data.song?.src ? (
          <button
            type="button"
            onClick={toggleMusic}
            className="h-8 inline-flex items-center gap-2 min-w-0 max-w-[65%] px-3 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white whitespace-nowrap transition-colors cursor-pointer"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#cf493e] shrink-0">
              {isPlaying ? (
                <Pause className="h-2.5 w-2.5 fill-white" />
              ) : (
                <Play className="h-2.5 w-2.5 fill-white translate-x-[0.5px]" />
              )}
            </span>
            <Music className="h-3 w-3 text-[#f4a59d] shrink-0 hidden xs:inline" />
            <span className="truncate">{data.song.title}</span>
          </button>
        ) : (
          <span className="text-[11px] font-semibold text-[#9898a3] truncate max-w-[60%] text-right">
            {template.name}
          </span>
        )}
      </div>

      {/* Centered Full-Fit Photostrip (Zero Scroll — Tap any photo to view full picture) */}
      <div className="flex-1 min-h-0 w-full max-w-2xl mx-auto py-1 flex items-center justify-center">
        <ScaledFrame width={template.width} height={template.height} maxScale={1.15} fitHeight>
          <PhotoStripTemplate
            template={template}
            state={{ photos: data.photos, texts: data.texts, song: data.song }}
            onPhotoClick={(idx) => setLightboxIndex(idx)}
          />
        </ScaledFrame>
      </div>

      {/* Bottom Action Bar — equal-width centered row on every device */}
      <div className="w-full max-w-sm mx-auto grid grid-cols-2 gap-2.5 shrink-0 pt-1">
        <button
          type="button"
          onClick={handleDownload}
          disabled={isDownloading}
          className="w-full h-11 min-w-0 px-3 sm:px-4 rounded-full bg-white text-[#141416] hover:bg-neutral-200 font-bold text-xs sm:text-sm whitespace-nowrap inline-flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer disabled:opacity-60"
        >
          {isDownloading ? (
            <Loader2 className="h-4 w-4 animate-spin shrink-0" />
          ) : (
            <Download className="h-4 w-4 shrink-0" />
          )}
          <span className="truncate">{isDownloading ? "Saving…" : "Download PNG"}</span>
        </button>

        <Link
          href="/"
          className="w-full h-11 min-w-0 px-3 sm:px-4 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold text-xs sm:text-sm whitespace-nowrap inline-flex items-center justify-center gap-1.5 transition-all active:scale-95"
        >
          <Sparkles className="h-4 w-4 text-[#f7d56a] shrink-0" />
          <span className="truncate">Make Yours</span>
        </Link>
      </div>

      {/* Full-Screen Photo Lightbox */}
      {lightboxIndex !== null && photos[lightboxIndex] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Photo ${lightboxIndex + 1} of ${photos.length}`}
          className="fixed inset-0 z-50 bg-black/92 flex flex-col items-center justify-between p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]"
          onClick={() => setLightboxIndex(null)}
        >
          <div className="w-full max-w-3xl flex items-center justify-between">
            <span className="text-xs font-semibold text-white/75 px-3 py-1 rounded-full bg-white/10">
              {lightboxIndex + 1} / {photos.length}
            </span>
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label="Close photo"
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div
            className="flex-1 min-h-0 w-full flex items-center justify-center relative my-2"
            onClick={(e) => e.stopPropagation()}
          >
            {photos.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex((lightboxIndex - 1 + photos.length) % photos.length)
                }
                aria-label="Previous photo"
                className="absolute left-2 sm:left-4 z-10 h-10 w-10 inline-flex items-center justify-center rounded-full bg-white/92 hover:bg-white border border-white text-[#141416] shadow-xl transition-transform active:scale-95 cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" strokeWidth={2.5} />
              </button>
            )}

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photos[lightboxIndex]}
              alt={`Photo ${lightboxIndex + 1}`}
              className="max-w-[92vw] max-h-[78dvh] object-contain rounded-2xl shadow-2xl select-none"
            />

            {photos.length > 1 && (
              <button
                type="button"
                onClick={() => setLightboxIndex((lightboxIndex + 1) % photos.length)}
                aria-label="Next photo"
                className="absolute right-2 sm:right-4 z-10 h-10 w-10 inline-flex items-center justify-center rounded-full bg-white/92 hover:bg-white border border-white text-[#141416] shadow-xl transition-transform active:scale-95 cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" strokeWidth={2.5} />
              </button>
            )}
          </div>

          <p className="text-[11px] text-white/55">Tap outside to close</p>
        </div>
      )}

      {data.song?.src && (
        <audio
          ref={audioRef}
          src={data.song.src}
          loop
          onEnded={() => setIsPlaying(false)}
          onPause={() => setIsPlaying(false)}
          onPlay={() => setIsPlaying(true)}
        />
      )}
    </div>
  );
}
