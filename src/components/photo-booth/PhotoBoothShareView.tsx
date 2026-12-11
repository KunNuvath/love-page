"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Download, Loader2, Music, Pause, Play, Sparkles } from "lucide-react";
import PhotoStripTemplate, { ScaledFrame } from "./PhotoStripTemplate";
import { getPhotoBoothTemplate, type StoredPhotoBooth } from "@/src/lib/photo-booth";
import { downloadPhotoStripPng } from "@/src/lib/photo-booth-export";
import { useStopAudioOnLeave } from "@/src/hooks/useStopAudioOnLeave";

export default function PhotoBoothShareView({ data }: { data: StoredPhotoBooth }) {
  const template = getPhotoBoothTemplate(data.templateId)!;
  const rootRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  useStopAudioOnLeave(audioRef, () => setIsPlaying(false));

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
      <div className="w-full max-w-2xl flex items-center justify-between gap-2 shrink-0">
        <Link
          href="/"
          className="font-black tracking-[-0.045em] text-lg text-white select-none"
        >
          lovepage<span className="text-[#cf493e]">.</span>
        </Link>

        {data.song?.src ? (
          <button
            type="button"
            onClick={toggleMusic}
            className="inline-flex items-center gap-2 max-w-[65%] px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white transition-colors cursor-pointer"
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
          <span className="text-[11px] font-semibold text-[#9898a3]">{template.name}</span>
        )}
      </div>

      {/* Centered Full-Fit Photostrip (Zero Scroll) */}
      <div className="flex-1 min-h-0 w-full max-w-2xl py-1 flex items-center justify-center">
        <ScaledFrame width={template.width} height={template.height} maxScale={1.15} fitHeight>
          <PhotoStripTemplate
            template={template}
            state={{ photos: data.photos, texts: data.texts, song: data.song }}
          />
        </ScaledFrame>
      </div>

      {/* Bottom Action Bar */}
      <div className="w-full max-w-sm flex items-center justify-center gap-2.5 shrink-0 pt-1">
        <button
          type="button"
          onClick={handleDownload}
          disabled={isDownloading}
          className="flex-1 py-2.5 px-4 rounded-full bg-white text-[#141416] hover:bg-neutral-200 font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer disabled:opacity-60"
        >
          {isDownloading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          <span>Download PNG</span>
        </button>

        <Link
          href={`/photo-booth/${template.id}`}
          className="flex-1 py-2.5 px-4 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-all active:scale-95"
        >
          <Sparkles className="h-4 w-4 text-[#f7d56a]" />
          <span>Make Yours</span>
        </Link>
      </div>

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
