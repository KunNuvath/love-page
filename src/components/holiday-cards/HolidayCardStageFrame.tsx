"use client";

import React, { useEffect, useRef, useCallback, useState } from "react";
import type { HolidayCardStageTpl, HolidayCardState } from "@/src/lib/holiday-card";

export interface HolidayCardStageHandle {
  setOpen: (open: boolean, dur?: number) => void;
  setMode: (mode: "editor" | "viewer" | "preview") => void;
  openNote: () => void;
}

interface HolidayCardStageFrameProps {
  stageTpl: HolidayCardStageTpl;
  mode: "editor" | "viewer" | "preview";
  card: Pick<HolidayCardState, "to" | "from" | "msg" | "photo">;
  placeholder?: string;
  onOpenStateChange?: (open: boolean) => void;
  onUserOpened?: () => void;
  onReady?: () => void;
  stageRef?: React.MutableRefObject<HolidayCardStageHandle | null>;
  className?: string;
  title?: string;
}

export default function HolidayCardStageFrame({
  stageTpl,
  mode,
  card,
  placeholder = "",
  onOpenStateChange,
  onUserOpened,
  onReady,
  stageRef,
  className = "w-full h-full border-0 block",
  title = "Interactive 3D Holiday Card",
}: HolidayCardStageFrameProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const readyRef = useRef(false);
  const [stageReady, setStageReady] = useState(false);
  const initialModeRef = useRef(mode);
  const initialTplRef = useRef(stageTpl);
  const latestCardRef = useRef({ stageTpl, card, placeholder });
  latestCardRef.current = { stageTpl, card, placeholder };

  const postToStage = useCallback((payload: Record<string, unknown>) => {
    const win = iframeRef.current?.contentWindow;
    if (!win || typeof window === "undefined") return;
    try {
      win.postMessage(payload, window.location.origin);
    } catch {}
  }, []);

  const pushCardUpdate = useCallback(() => {
    if (!readyRef.current) return;
    const { stageTpl: tpl, card: c, placeholder: ph } = latestCardRef.current;
    postToStage({
      type: "HC_UPDATE",
      card: {
        tpl,
        to: c.to,
        from: c.from,
        msg: c.msg,
        photo: c.photo,
      },
      placeholder: ph,
    });
  }, [postToStage]);

  // Expose imperative controls to parent (open/close/mode/readNote)
  useEffect(() => {
    if (!stageRef) return;
    stageRef.current = {
      setOpen: (open: boolean, dur?: number) =>
        postToStage({ type: "HC_SET_OPEN", open, dur }),
      setMode: (nextMode: "editor" | "viewer" | "preview") =>
        postToStage({ type: "HC_SET_MODE", mode: nextMode }),
      openNote: () => postToStage({ type: "HC_OPEN_NOTE" }),
    };
    return () => {
      stageRef.current = null;
    };
  }, [stageRef, postToStage]);

  // Listen for HC_READY and HC_OPEN_STATE from our specific iframe
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.source !== iframeRef.current?.contentWindow) return;
      const data = event.data;
      if (!data || typeof data !== "object") return;

      if (data.type === "HC_READY") {
        readyRef.current = true;
        setStageReady(true);
        pushCardUpdate();
        onReady?.();
      } else if (data.type === "HC_OPEN_STATE") {
        onOpenStateChange?.(Boolean(data.open));
      } else if (data.type === "HC_USER_OPENED") {
        onUserOpened?.();
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [onOpenStateChange, onUserOpened, onReady, pushCardUpdate]);

  // Debounced live updates whenever the user types or swaps photo
  useEffect(() => {
    if (!readyRef.current) return;
    const timer = window.setTimeout(() => {
      pushCardUpdate();
    }, 110);
    return () => window.clearTimeout(timer);
  }, [stageTpl, card.to, card.from, card.msg, card.photo, placeholder, pushCardUpdate]);

  // Sync mode changes if mode prop changes dynamically
  useEffect(() => {
    if (!readyRef.current) return;
    postToStage({ type: "HC_SET_MODE", mode });
  }, [mode, postToStage]);

  const src = `/holiday-cards/stage.html?tpl=${encodeURIComponent(
    initialTplRef.current
  )}&mode=${encodeURIComponent(initialModeRef.current)}`;

  return (
    <div className="relative w-full h-full">
      {!stageReady && (
        <div
          aria-hidden="true"
          className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#15100d] pointer-events-none"
        >
          <div className="w-40 h-52 sm:w-48 sm:h-60 rounded-xl lp-shimmer-dark border border-white/10" />
          <span className="text-[11px] font-medium tracking-wide text-[#d9cfc2]/75">
            Preparing 3D stage…
          </span>
        </div>
      )}
      <iframe
        ref={iframeRef}
        src={src}
        title={title}
        data-audio-safe="true"
        className={className}
        allow="accelerometer; gyroscope"
        loading="eager"
      />
    </div>
  );
}
