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
        // If iOS blocks cross-frame play, user can tap the Music Pill right below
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
      {/* Top Brand Header Bar — Safe-area aligned, zero collision with 3D card header */}
      <header className="fixed inset-x-0 top-0 z-20 px-4 pt-[max(12px,env(safe-area-inset-top))] flex items-center justify-between gap-2 pointer-events-none">
        <Link
          href="/"
          aria-label="LovePage Home"
          className="pointer-events-auto h-9 px-3 rounded-full bg-[#11271d]/78 hover:bg-[#173326] border border-white/12 backdrop-blur-md inline-flex items-baseline justify-center shadow-md transition-colors"
        >
          <span className="text-[17px] sm:text-[18px] font-black tracking-[-0.045em] text-[#f7f2e8] leading-none">
            lovepage
          </span>
          <span className="text-[19px] sm:text-[20px] font-black text-[#cf493e] leading-none">
            .
          </span>
        </Link>

        <span className="h-8 px-3 rounded-full bg-[#11271d]/72 border border-[#d9b25e]/30 backdrop-blur-md inline-flex items-center text-[11px] font-semibold text-[#f0d894] tracking-wide shadow-md">
          3D Holiday Card · Vol. {template.vol}
        </span>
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

      {/* Centered Symmetric Bottom Action Stack — Equal heights & margins on every phone */}
      <div className="fixed inset-x-0 bottom-[max(14px,env(safe-area-inset-bottom))] z-20 px-4 pointer-events-none">
        <div className="w-full max-w-sm mx-auto flex flex-col items-center gap-2.5">
          {/* Music Pill (Always centered, clean truncation, never stops on card taps) */}
          {data.song?.src && (
            <button
              type="button"
              onClick={toggleMusic}
              aria-label={
                isPlaying
                  ? `Pause ${data.song.title}`
                  : `Play ${data.song.title}`
              }
              className="pointer-events-auto inline-flex items-center gap-2.5 w-full max-w-[310px] h-10 pl-1.5 pr-3.5 rounded-full bg-[#11271d]/90 hover:bg-[#173326] border border-[#d9b25e]/45 backdrop-blur-md text-xs font-semibold text-[#f4efe6] shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition-all active:scale-[0.98] cursor-pointer"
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
              <span className="truncate flex-1 text-left">
                {data.song.title}
              </span>
              <Music
                className={`h-3.5 w-3.5 text-[#f0d894] shrink-0 ${
                  isPlaying ? "animate-pulse" : ""
                }`}
              />
            </button>
          )}

          {/* Equal-Height Symmetric Button Grid */}
          {!isOpen ? (
            <div className="grid grid-cols-2 gap-2.5 w-full">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(true);
                  stageRef.current?.setOpen(true, 2.0);
                  startMusic();
                }}
                className="pointer-events-auto h-11 w-full px-3 rounded-full bg-gradient-to-b from-[#f0d894] to-[#cfa04b] hover:brightness-105 text-[#1b130d] text-xs sm:text-sm font-bold shadow-[0_8px_24px_rgba(0,0,0,0.45)] inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all active:scale-95 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>Open Card</span>
              </button>

              <Link
                href={`/holiday-cards/${template.id}`}
                className="pointer-events-auto h-11 w-full px-3 rounded-full bg-[#11271d]/86 hover:bg-[#173326] text-[#f0d894] border border-[#d9b25e]/55 backdrop-blur-md text-xs sm:text-sm font-semibold shadow-lg inline-flex items-center justify-center whitespace-nowrap transition-all active:scale-95"
              >
                Make Yours
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2 w-full">
              <button
                type="button"
                onClick={() => stageRef.current?.openNote()}
                className="pointer-events-auto h-11 w-full px-2 rounded-full bg-[#11271d]/88 hover:bg-[#173326] text-[#f4efe6] border border-[#2d5240] backdrop-blur-md text-[11px] sm:text-xs font-semibold shadow-lg inline-flex items-center justify-center gap-1 whitespace-nowrap transition-all active:scale-95 cursor-pointer"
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
                className="pointer-events-auto h-11 w-full px-2 rounded-full bg-[#11271d]/88 hover:bg-[#173326] text-[#f4efe6] border border-[#2d5240] backdrop-blur-md text-[11px] sm:text-xs font-semibold shadow-lg inline-flex items-center justify-center whitespace-nowrap transition-all active:scale-95 cursor-pointer"
              >
                Close
              </button>

              <Link
                href={`/holiday-cards/${template.id}`}
                className="pointer-events-auto h-11 w-full px-2 rounded-full bg-[#11271d]/84 hover:bg-[#173326] text-[#f0d894] border border-[#d9b25e]/55 backdrop-blur-md text-[11px] sm:text-xs font-semibold shadow-lg inline-flex items-center justify-center whitespace-nowrap transition-all active:scale-95"
              >
                Make Yours
              </Link>
            </div>
          )}

          {/* Subtle LovePage Credit */}
          <Link
            href="/"
            className="pointer-events-auto text-[11px] font-medium text-[#b5c6ba]/80 hover:text-[#f4efe6] transition-colors"
          >
            Made with{" "}
            <span className="font-black tracking-[-0.03em] text-[#f4efe6]">
              lovepage<span className="text-[#cf493e]">.</span>
            </span>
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
