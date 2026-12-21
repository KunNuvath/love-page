"use client";

import { useEffect, useRef, type RefObject } from "react";

/**
 * Immediately pauses an <audio> element whenever the user truly leaves the website:
 * - swipes Home / switches apps / locks phone / switches tabs (visibilitychange, freeze, pagehide)
 * - navigates to another route (component unmount)
 *
 * IMPORTANT: Does NOT pause audio when focus moves into a same-page embedded <iframe>
 * (such as our interactive 3D Holiday Card stage), which fires window.blur while the user
 * is still actively interacting with the page.
 */
export function useStopAudioOnLeave(
  audioRef: RefObject<HTMLAudioElement | null>,
  onStop?: () => void
) {
  const onStopRef = useRef(onStop);
  onStopRef.current = onStop;

  useEffect(() => {
    let blurTimer: ReturnType<typeof setTimeout> | null = null;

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

    const handleWindowBlur = () => {
      // Never pause when interacting with a same-page embedded <iframe> (e.g. 3D Holiday Card).
      // On iOS Safari, tapping inside an iframe fires window.blur before activeElement updates;
      // visibilitychange, freeze, and pagehide already pause audio when leaving the tab/app.
      if (
        document.activeElement?.tagName === "IFRAME" ||
        document.querySelector('iframe[data-audio-safe="true"]')
      ) {
        return;
      }
      if (blurTimer) clearTimeout(blurTimer);
      blurTimer = setTimeout(() => {
        if (document.hidden || document.visibilityState === "hidden") {
          stopAudio();
          return;
        }
        if (
          document.activeElement?.tagName === "IFRAME" ||
          document.querySelector('iframe[data-audio-safe="true"]')
        ) {
          return;
        }
        if (document.hasFocus()) return;
        stopAudio();
      }, 120);
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    document.addEventListener("freeze", stopAudio);
    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("pagehide", stopAudio);

    return () => {
      if (blurTimer) clearTimeout(blurTimer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      document.removeEventListener("freeze", stopAudio);
      window.removeEventListener("blur", handleWindowBlur);
      window.removeEventListener("pagehide", stopAudio);
      const el = audioRef.current;
      if (el && !el.paused) {
        el.pause();
      }
    };
  }, [audioRef]);
}
