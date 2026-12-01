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
 * without needing to force-close the browser app.
 */
export default function AudioVisibilityGuard() {
  const pathname = usePathname();

  // Stop any playing audio whenever the route changes
  useEffect(() => {
    return () => {
      pauseAllPageAudio();
    };
  }, [pathname]);

  // Stop any playing audio whenever the browser/tab loses focus or goes to background
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden || document.visibilityState === "hidden") {
        pauseAllPageAudio();
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("freeze", pauseAllPageAudio);
    window.addEventListener("blur", pauseAllPageAudio);
    window.addEventListener("pagehide", pauseAllPageAudio);
    window.addEventListener("beforeunload", pauseAllPageAudio);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("freeze", pauseAllPageAudio);
      window.removeEventListener("blur", pauseAllPageAudio);
      window.removeEventListener("pagehide", pauseAllPageAudio);
      window.removeEventListener("beforeunload", pauseAllPageAudio);
    };
  }, []);

  return null;
}
