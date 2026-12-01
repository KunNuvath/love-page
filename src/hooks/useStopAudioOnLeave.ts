"use client";

import { useEffect, useRef, type RefObject } from "react";

/**
 * Immediately pauses an <audio> element whenever the user leaves the website:
 * - swipes Home / switches apps / locks phone / switches tabs (visibilitychange, blur, freeze, pagehide)
 * - navigates to another route (component unmount)
 */
export function useStopAudioOnLeave(
  audioRef: RefObject<HTMLAudioElement | null>,
  onStop?: () => void
) {
  const onStopRef = useRef(onStop);
  onStopRef.current = onStop;

  useEffect(() => {
    const stopAudio = () => {
      const el = audioRef.current;
      if (el && !el.paused) {
        el.pause();
      }
      if (typeof navigator !== "undefined" && "mediaSession" in navigator) {
        try {
          navigator.mediaSession.playbackState = "none";
        } catch {}
      }
      onStopRef.current?.();
    };

    const handleVisibilityChange = () => {
      if (document.hidden || document.visibilityState === "hidden") {
        stopAudio();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    document.addEventListener("freeze", stopAudio);
    window.addEventListener("blur", stopAudio);
    window.addEventListener("pagehide", stopAudio);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      document.removeEventListener("freeze", stopAudio);
      window.removeEventListener("blur", stopAudio);
      window.removeEventListener("pagehide", stopAudio);
      const el = audioRef.current;
      if (el && !el.paused) {
        el.pause();
      }
    };
  }, [audioRef]);
}
