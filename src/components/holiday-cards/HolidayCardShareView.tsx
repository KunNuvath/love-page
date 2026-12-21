"use client";

import React, { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { BookOpen, Music, Pause, Play, Sparkles } from "lucide-react";
import HolidayCardStageFrame, {
  type HolidayCardStageHandle,
} from "@/src/components/holiday-cards/HolidayCardStageFrame";
import type {
  HolidayCardTemplate,
  StoredHolidayCard,
} from "@/src/lib/holiday-card";
import { useStopAudioOnLeave } from "@/src/hooks/useStopAudioOnLeave";

interface HolidayCardShareViewProps {
  template: HolidayCardTemplate;
  data: StoredHolidayCard;
}

export default function HolidayCardShareView({
  template,
  data,
}: HolidayCardShareViewProps) {
  const stageRef = useRef<HolidayCardStageHandle | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);

  useStopAudioOnLeave(audioRef, () => setIsPlaying(false));

  const startMusic = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !data.song?.src) return;
    if (!audio.paused) return;
    audio
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => {
        // Mobile Safari may require a direct tap on the parent page's Music Pill
        setIsPlaying(false);
      });
  }, [data.song?.src]);

  const toggleMusic = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !data.song?.src) return;
    if (!audio.paused) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  }, [data.song?.src]);

  return (
    <main className="relative w-full h-[100dvh] bg-[#110c09] overflow-hidden select-none">
      <HolidayCardStageFrame
        stageTpl={template.stageTpl}
        mode="viewer"
        card={{
          to: data.to,
          from: data.from,
          msg: data.msg,
          photo: data.photo,
        }}
        stageRef={stageRef}
        onOpenStateChange={setIsOpen}
        onUserOpened={startMusic}
        title={
          data.to
            ? `${template.name} 3D Holiday Card for ${data.to}`
            : `${template.name} 3D Holiday Card`
        }
      />

      {/* Floating Bottom Stack: Song Pill (zero overlap with top header or card) + Action Controls */}
      <div className="fixed left-0 right-0 bottom-[max(16px,env(safe-area-inset-bottom))] z-20 flex flex-col items-center gap-2.5 px-4 pointer-events-none">
        {data.song?.src && (
          <button
            type="button"
            onClick={toggleMusic}
            aria-label={
              isPlaying
                ? `Pause ${data.song.title}`
                : `Play ${data.song.title}`
            }
            className="pointer-events-auto inline-flex items-center gap-2.5 max-w-[min(92vw,340px)] pl-1.5 pr-3.5 py-1.5 rounded-full bg-[#11271d]/88 hover:bg-[#173326] border border-[#d9b25e]/45 backdrop-blur-md text-xs font-semibold text-[#f4efe6] shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition-all active:scale-95 cursor-pointer"
          >
            <span className="relative h-7 w-7 rounded-full bg-gradient-to-b from-[#f0d894] to-[#cfa04b] text-[#1b130d] flex items-center justify-center shrink-0 overflow-hidden">
              {data.song.albumArt && (
                <img
                  src={data.song.albumArt}
                  alt=""
                  className="absolute inset-0 w-full h-full object-cover opacity-30"
                />
              )}
              <span className="relative z-10 flex items-center justify-center">
                {isPlaying ? (
                  <Pause className="h-3.5 w-3.5 fill-current" />
                ) : (
                  <Play className="h-3.5 w-3.5 fill-current translate-x-[0.5px]" />
                )}
              </span>
            </span>
            <span className="truncate text-left">{data.song.title}</span>
            <Music
              className={`h-3.5 w-3.5 text-[#f0d894] shrink-0 ${
                isPlaying ? "animate-pulse" : ""
              }`}
            />
          </button>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2">
          {!isOpen ? (
            <button
              type="button"
              onClick={() => {
                setIsOpen(true);
                stageRef.current?.setOpen(true, 2.2);
                startMusic();
              }}
              className="pointer-events-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-6 rounded-full bg-gradient-to-b from-[#f0d894] to-[#cfa04b] hover:brightness-105 text-[#1b130d] text-sm font-bold shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition-all active:scale-95 cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              <span>Open the card</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => stageRef.current?.openNote()}
                className="pointer-events-auto inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-full bg-[#11271d]/85 hover:bg-[#173326] text-[#f4efe6] border border-[#2d5240] backdrop-blur-md text-xs sm:text-sm font-semibold shadow-lg transition-all cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5 text-[#f0d894]" />
                <span>Read Note</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  stageRef.current?.setOpen(false, 1.6);
                }}
                className="pointer-events-auto inline-flex items-center justify-center min-h-[42px] px-4 rounded-full bg-[#11271d]/85 hover:bg-[#173326] text-[#f4efe6] border border-[#2d5240] backdrop-blur-md text-xs sm:text-sm font-semibold shadow-lg transition-all cursor-pointer"
              >
                Close
              </button>
            </>
          )}

          <Link
            href={`/holiday-cards/${template.id}`}
            className="pointer-events-auto inline-flex items-center justify-center min-h-[42px] px-4 rounded-full bg-[#11271d]/75 hover:bg-[#173326] text-[#f0d894] border border-[#d9b25e]/55 backdrop-blur-md text-xs sm:text-sm font-semibold shadow-lg transition-all"
          >
            Make your own
          </Link>
        </div>
      </div>

      {data.song?.src && (
        <audio
          ref={audioRef}
          src={data.song.src}
          loop
          preload="metadata"
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => setIsPlaying(false)}
          onError={() => setIsPlaying(false)}
        />
      )}
    </main>
  );
}
