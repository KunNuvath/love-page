"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

function pauseAllPageAudio() {
  if (typeof document === "undefined") return;
  const audios = document.querySelectorAll("audio");
  audios.forEach((audio) => {
    if (!audio.paused) {
      audio.pause();
    }
  });
  if (typeof navigator !== "undefined" && "mediaSession" in navigator) {
    try {
      navigator.mediaSession.playbackState = "none";
    } catch {}
  }
}

/**
 * Global safety net mounted in RootLayout:
 * Stops all <audio> playback the instant the user swipes out of the browser,
 * switches apps/tabs, locks their screen, or navigates to another route —
 * while keeping audio playing smoothly when interacting with same-page <iframe>
 * elements (such as our interactive 3D Holiday Card).
 */
export default function AudioVisibilityGuard() {
  const pathname = usePathname();

  // Stop any playing audio whenever the route changes
  useEffect(() => {
    return () => {
      pauseAllPageAudio();
    };
  }, [pathname]);

  // Stop any playing audio whenever the browser/tab goes to background
  useEffect(() => {
    let blurTimer: ReturnType<typeof setTimeout> | null = null;

    const onVisibility = () => {
      if (document.hidden || document.visibilityState === "hidden") {
        pauseAllPageAudio();
      }
    };

    const onBlur = () => {
      // Interacting with a same-page embedded <iframe> (like our 3D Holiday Card)
      // fires window.blur even on iOS Safari before activeElement updates — never kill music!
      // visibilitychange, freeze, and pagehide still immediately stop audio when leaving the app/tab.
      if (
        document.activeElement?.tagName === "IFRAME" ||
        document.querySelector('iframe[data-audio-safe="true"]')
      ) {
        return;
      }
      if (blurTimer) clearTimeout(blurTimer);
      blurTimer = setTimeout(() => {
        if (document.hidden || document.visibilityState === "hidden") {
          pauseAllPageAudio();
          return;
        }
        if (
          document.activeElement?.tagName === "IFRAME" ||
          document.querySelector('iframe[data-audio-safe="true"]')
        ) {
          return;
        }
        if (document.hasFocus()) return;
        pauseAllPageAudio();
      }, 120);
    };

    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("freeze", pauseAllPageAudio);
    window.addEventListener("blur", onBlur);
    window.addEventListener("pagehide", pauseAllPageAudio);
    window.addEventListener("beforeunload", pauseAllPageAudio);

    return () => {
      if (blurTimer) clearTimeout(blurTimer);
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("freeze", pauseAllPageAudio);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("pagehide", pauseAllPageAudio);
      window.removeEventListener("beforeunload", pauseAllPageAudio);
    };
  }, []);

  return null;
}
