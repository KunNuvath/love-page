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
      {/* Minimal Top Bar: Bare lovepage. brand left + compact Music pill right (never crowds or covers the 3D card) */}
      <header className="fixed inset-x-0 top-0 z-20 px-4 sm:px-6 pt-[max(12px,env(safe-area-inset-top))] flex items-center justify-between gap-3 pointer-events-none">
        <Link
          href="/"
          aria-label="LovePage Home"
          className="pointer-events-auto inline-flex items-baseline leading-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] transition-opacity hover:opacity-90 shrink-0"
        >
          <span className="text-[19px] sm:text-[21px] font-black tracking-[-0.045em] text-[#f7f2e8]">
            lovepage
          </span>
          <span className="text-[21px] sm:text-[23px] font-black text-[#cf493e]">
            .
          </span>
        </Link>

        {data.song?.src ? (
          <button
            type="button"
            onClick={toggleMusic}
            aria-label={
              isPlaying
                ? `Pause ${data.song.title}`
                : `Play ${data.song.title}`
            }
            className="pointer-events-auto inline-flex items-center gap-2 max-w-[min(56vw,240px)] h-9 pl-1.5 pr-3 rounded-full bg-[#11271d]/82 hover:bg-[#173326] border border-[#d9b25e]/45 backdrop-blur-md text-xs font-semibold text-[#f4efe6] shadow-[0_6px_20px_rgba(0,0,0,0.45)] transition-all active:scale-95 cursor-pointer"
          >
            <span className="relative h-6 w-6 rounded-full bg-gradient-to-b from-[#f0d894] to-[#cfa04b] text-[#1b130d] flex items-center justify-center shrink-0 overflow-hidden">
              {data.song.albumArt && (
                <img
                  src={data.song.albumArt}
                  alt=""
                  className="absolute inset-0 w-full h-full object-cover opacity-30"
                />
              )}
              <span className="relative z-10 flex items-center justify-center">
                {isPlaying ? (
                  <Pause className="h-3 w-3 fill-current" />
                ) : (
                  <Play className="h-3 w-3 fill-current translate-x-[0.5px]" />
                )}
              </span>
            </span>
            <span className="truncate flex-1 text-left">{data.song.title}</span>
            <Music
              className={`h-3 w-3 text-[#f0d894] shrink-0 ${
                isPlaying ? "animate-pulse" : ""
              }`}
            />
          </button>
        ) : (
          <span className="text-[11px] font-semibold text-[#d5dfd8]/75 tracking-wide drop-shadow-[0_2px_8px_rgba(0,0,0,0.7)]">
            {template.name}
          </span>
        )}
      </header>

      {/* Full-Viewport 3D Card Stage */}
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

      {/* Single Clean Floating Pill Row at Bottom (Zero clutter, equal heights, centered) */}
      <div className="fixed inset-x-0 bottom-[max(18px,env(safe-area-inset-bottom))] z-20 px-4 flex justify-center pointer-events-none">
        {!isOpen ? (
          <div className="inline-flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setIsOpen(true);
                stageRef.current?.setOpen(true, 2.2);
                startMusic();
              }}
              className="pointer-events-auto h-11 px-6 rounded-full bg-gradient-to-b from-[#f0d894] to-[#cfa04b] hover:brightness-105 text-[#1b130d] text-sm font-bold shadow-[0_8px_24px_rgba(0,0,0,0.45)] inline-flex items-center justify-center gap-2 whitespace-nowrap transition-all active:scale-95 cursor-pointer"
            >
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>Open the card</span>
            </button>

            <Link
              href={`/holiday-cards/${template.id}`}
              className="pointer-events-auto h-11 px-5 rounded-full bg-[#11271d]/80 hover:bg-[#173326] text-[#f0d894] border border-[#d9b25e]/55 backdrop-blur-md text-sm font-semibold shadow-lg inline-flex items-center justify-center whitespace-nowrap transition-all active:scale-95"
            >
              Make yours
            </Link>
          </div>
        ) : (
          <div className="inline-flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => stageRef.current?.openNote()}
              className="pointer-events-auto h-10 px-4 rounded-full bg-[#11271d]/85 hover:bg-[#173326] text-[#f4efe6] border border-[#2d5240] backdrop-blur-md text-xs sm:text-sm font-semibold shadow-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all active:scale-95 cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#f0d894] shrink-0" />
              <span>Read note</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                stageRef.current?.setOpen(false, 1.6);
              }}
              className="pointer-events-auto h-10 px-4 rounded-full bg-[#11271d]/85 hover:bg-[#173326] text-[#f4efe6] border border-[#2d5240] backdrop-blur-md text-xs sm:text-sm font-semibold shadow-lg inline-flex items-center justify-center whitespace-nowrap transition-all active:scale-95 cursor-pointer"
            >
              Close
            </button>

            <Link
              href={`/holiday-cards/${template.id}`}
              className="pointer-events-auto h-10 px-4 rounded-full bg-[#11271d]/80 hover:bg-[#173326] text-[#f0d894] border border-[#d9b25e]/55 backdrop-blur-md text-xs sm:text-sm font-semibold shadow-lg inline-flex items-center justify-center whitespace-nowrap transition-all active:scale-95"
            >
              Make yours
            </Link>
          </div>
        )}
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
