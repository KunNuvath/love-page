"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Heart,
  Sparkles,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ArrowLeft,
  Layers,
  Crown,
  Lock,
  Compass,
  Newspaper,
  Camera,
  Images,
  Gift,
  Clock,
  History,
} from "lucide-react";
import Navbar from "@/src/components/Navbar";
import ScrollReveal from "@/src/components/ScrollReveal";
import PhotoStripTemplate, { ScaledFrame } from "@/src/components/photo-booth/PhotoStripTemplate";
import { photoBoothFontVars } from "@/src/components/photo-booth/fonts";
import { PHOTO_BOOTH_TEMPLATES, getDefaultPhotoBoothState } from "@/src/lib/photo-booth";
import {
  HOLIDAY_CARD_TEMPLATES,
  LIVE_HOLIDAY_CARD_TEMPLATES,
} from "@/src/lib/holiday-card";
import {
  buildTemplateHref,
  recordBrowseOrigin,
  useLastVisitedTemplate,
} from "@/src/lib/navigation-memory";
import { useUnlockedTemplatesMap } from "@/src/hooks/useTemplateAccess";
import { ADVENTURE_TEMPLATE_ID } from "@/src/lib/adventure";
import { ALBUM_TEMPLATE_ID } from "@/src/lib/album";
import { FLIPBOOK_TEMPLATE_ID } from "@/src/lib/flipbook";
import { LOVE_STORY_TEMPLATE_ID } from "@/src/lib/love-story";
import { ANNIVERSARY_TEMPLATE_ID } from "@/src/lib/anniversary";
import { TEN_THINGS_TEMPLATE_ID } from "@/src/lib/ten-things";
import PremiumUnlockModal from "@/src/components/adventure/PremiumUnlockModal";

export default function TemplatesPage() {
  const lastVisited = useLastVisitedTemplate();
  const router = useRouter();
  const unlockedMap = useUnlockedTemplatesMap();
  const [activeCategory, setActiveCategory] = useState<
    "all" | "free" | "premium" | "photo-booth" | "holiday-cards"
  >("all");
  const [modalTemplate, setModalTemplate] = useState<string | null>(null);

  const currentOrigin =
    activeCategory === "all" ? "/templates" : `/templates?tier=${activeCategory}`;
  const tplHref = (path: string) => buildTemplateHref(path, currentOrigin);

  const selectCategory = (
    next: "all" | "free" | "premium" | "photo-booth" | "holiday-cards"
  ) => {
    setActiveCategory(next);
    const params = new URLSearchParams(
      typeof window !== "undefined" ? window.location.search : ""
    );
    if (next === "all") params.delete("tier");
    else params.set("tier", next);
    const qs = params.toString();
    const search = qs ? `?${qs}` : "";
    recordBrowseOrigin("/templates", search);
    router.replace(qs ? `/templates?${qs}` : "/templates", { scroll: false });
  };

  const isUnlocked = Boolean(unlockedMap[ADVENTURE_TEMPLATE_ID]);
  const isAlbumUnlocked = Boolean(unlockedMap[ALBUM_TEMPLATE_ID]);
  const isFlipbookUnlocked = Boolean(unlockedMap[FLIPBOOK_TEMPLATE_ID]);
  const isLoveStoryUnlocked = Boolean(unlockedMap[LOVE_STORY_TEMPLATE_ID]);
  const isAnniversaryUnlocked = Boolean(unlockedMap[ANNIVERSARY_TEMPLATE_ID]);
  const isTenThingsUnlocked = Boolean(unlockedMap[TEN_THINGS_TEMPLATE_ID]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const tier = new URLSearchParams(window.location.search).get("tier");
      if (
        tier === "free" ||
        tier === "premium" ||
        tier === "all" ||
        tier === "photo-booth" ||
        tier === "holiday-cards"
      ) {
        setActiveCategory(tier);
      }
    }
  }, []);

  return (
    <div className={`${photoBoothFontVars} min-h-screen w-full overflow-x-clip bg-[#f7ebe6] text-[#362e2b] selection:bg-[#cf493e]/20 font-sans flex flex-col`}>
      <Navbar />

      <main className="flex-1 w-full py-10 px-4 sm:px-6 flex flex-col items-center">
        {/* Header */}
        <div className="w-full text-center max-w-3xl mx-auto mb-8 sm:mb-10 px-1">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#cf493e]/10 text-[#cf493e] text-xs font-bold tracking-wider uppercase mb-3">
            <Layers className="h-3.5 w-3.5" />
            <span>Template Collection</span>
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-[#2d221e] tracking-tight mb-4">
            Choose Your Perfect Love Template
          </h1>
          <p className="text-[#68584f] text-xs sm:text-sm md:text-base leading-relaxed max-w-2xl mx-auto">
            Every love story is unique. Explore our classic scrapbooks, interactive 3D flipbooks, {PHOTO_BOOTH_TEMPLATES.length} vintage Photo Booth strips, and our new 3D Holiday Card collection — all 100% free.
          </p>

          {/* Category Filter Tabs (URL-synced) — balanced mobile grid (All full-width + 2x2 categories), single centered row on desktop */}
          <div className="mt-6 w-full max-w-md md:w-auto md:max-w-none mx-auto grid grid-cols-2 md:inline-flex md:flex-nowrap items-stretch md:items-center p-1.5 rounded-2xl bg-white/80 border border-[#e2d2c1] shadow-xs gap-1.5 md:gap-1">
            <button
              type="button"
              onClick={() => selectCategory("all")}
              className={`col-span-2 md:col-span-1 h-10 md:h-9 min-w-0 inline-flex items-center justify-center px-3 md:px-4 rounded-xl text-xs md:text-sm font-bold whitespace-nowrap text-center transition-all cursor-pointer ${
                activeCategory === "all"
                  ? "bg-[#2d221e] text-white shadow-xs"
                  : "text-[#68584f] hover:text-[#2d221e]"
              }`}
            >
              <span className="truncate">
                All ({8 + PHOTO_BOOTH_TEMPLATES.length + LIVE_HOLIDAY_CARD_TEMPLATES.length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => selectCategory("free")}
              className={`h-10 md:h-9 min-w-0 inline-flex items-center justify-center px-3 md:px-4 rounded-xl text-[11px] sm:text-xs md:text-sm font-bold whitespace-nowrap text-center transition-all cursor-pointer ${
                activeCategory === "free"
                  ? "bg-emerald-700 text-white shadow-xs"
                  : "text-[#68584f] hover:text-emerald-700"
              }`}
            >
              <span className="truncate">Classic (2)</span>
            </button>
            <button
              type="button"
              onClick={() => selectCategory("premium")}
              className={`h-10 md:h-9 min-w-0 inline-flex items-center justify-center gap-1.5 px-3 md:px-4 rounded-xl text-[11px] sm:text-xs md:text-sm font-bold whitespace-nowrap text-center transition-all cursor-pointer ${
                activeCategory === "premium"
                  ? "bg-[#1d2742] text-[#f7d56a] shadow-xs"
                  : "text-[#1d2742] hover:bg-[#f7d56a]/25"
              }`}
            >
              <Crown className="h-3.5 w-3.5 text-[#e5533d] fill-[#f7d56a] shrink-0" />
              <span className="truncate">3D Flipbooks (6)</span>
            </button>
            <button
              type="button"
              onClick={() => selectCategory("photo-booth")}
              className={`h-10 md:h-9 min-w-0 inline-flex items-center justify-center gap-1.5 px-3 md:px-4 rounded-xl text-[11px] sm:text-xs md:text-sm font-bold whitespace-nowrap text-center transition-all cursor-pointer ${
                activeCategory === "photo-booth"
                  ? "bg-[#cf493e] text-white shadow-xs"
                  : "text-[#cf493e] hover:bg-[#cf493e]/10"
              }`}
            >
              <Camera
                className={`h-3.5 w-3.5 shrink-0 ${
                  activeCategory === "photo-booth" ? "text-white" : "text-[#cf493e]"
                }`}
              />
              <span className="truncate">Photo Booth ({PHOTO_BOOTH_TEMPLATES.length})</span>
            </button>
            <button
              type="button"
              onClick={() => selectCategory("holiday-cards")}
              className={`h-10 md:h-9 min-w-0 inline-flex items-center justify-center gap-1.5 px-3 md:px-4 rounded-xl text-[11px] sm:text-xs md:text-sm font-bold whitespace-nowrap text-center transition-all cursor-pointer ${
                activeCategory === "holiday-cards"
                  ? "bg-[#4a0f17] text-[#f7efe0] shadow-xs"
                  : "text-[#4a0f17] hover:bg-[#4a0f17]/10"
              }`}
            >
              <Gift
                className={`h-3.5 w-3.5 shrink-0 ${
                  activeCategory === "holiday-cards" ? "text-[#e5c678]" : "text-[#8a5d19]"
                }`}
              />
              <span className="truncate">3D Holiday Card ({LIVE_HOLIDAY_CARD_TEMPLATES.length}/3)</span>
            </button>
          </div>
        </div>

      {/* ═══════════════════════════════════════════════════════════
          1. FREE COLLECTION (Vol. 01 & Vol. 02)
      ═══════════════════════════════════════════════════════════ */}
      {(activeCategory === "all" || activeCategory === "free") && (
        <div className="w-full max-w-5xl mb-12">
          <div className="flex items-center justify-between mb-4 px-1">
            <h2 className="text-lg sm:text-xl font-extrabold text-[#2d221e]">
              Free Keepsake Templates
            </h2>
            <span className="text-xs font-bold text-emerald-700 bg-emerald-600/10 px-3 py-1 rounded-full">
              100% Free
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* TEMPLATE 1: Retro Polaroid Scrapbook (Vol. 01) */}
            <div className="glass-panel rounded-3xl p-4.5 xs:p-6 sm:p-9 border border-[#e2d2c1] shadow-md flex flex-col justify-between group hover:shadow-xl transition-all">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-[#cf493e]/15 text-[#cf493e]">
                    Vol. 01 • Free • Classic Scrapbook
                  </span>
                  <Heart className="h-5 w-5 text-[#cf493e]" />
                </div>

                <h3 className="text-2xl sm:text-3xl font-extrabold text-[#2d221e] mb-2">
                  Retro Polaroid Scrapbook
                </h3>
                <p className="text-xs sm:text-sm text-[#68584f] mb-6 leading-relaxed">
                  A classic nostalgic craft paper aesthetic with 6 rotatable polaroid photo snaps, a custom romantic love note, and background couple song player.
                </p>

                <div className="aspect-[16/9] bg-[#faf6ee] rounded-2xl border border-dashed border-[#cbbeaa] p-4 mb-6 relative overflow-hidden flex flex-col justify-between group-hover:scale-[1.01] transition-transform shadow-inner">
                  <div className="w-24 h-5 washi-tape-green mx-auto -mt-5 -rotate-2" />
                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-white p-1.5 rounded shadow-xs text-center -rotate-2">
                      <div className="aspect-square bg-rose-100 rounded-xs mb-1" />
                      <span className="font-handwriting text-xs">First Date</span>
                    </div>
                    <div className="bg-white p-1.5 rounded shadow-xs text-center rotate-2">
                      <div className="aspect-square bg-pink-100 rounded-xs mb-1" />
                      <span className="font-handwriting text-xs">Sweet Us</span>
                    </div>
                    <div className="bg-white p-1.5 rounded shadow-xs text-center -rotate-1">
                      <div className="aspect-square bg-amber-100 rounded-xs mb-1" />
                      <span className="font-handwriting text-xs">Forever</span>
                    </div>
                  </div>
                  <div className="text-xs font-typewriter text-[#cf493e] font-bold text-center">
                    ♫ Miguel - Sure Thing
                  </div>
                </div>

                <div className="space-y-2.5 text-xs sm:text-sm text-[#5a4b41] mb-8">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span><strong>6 Polaroid Cards:</strong> Upload, tilt physics, and zoom lightbox</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span><strong>Melody Player:</strong> Plays your couple song on repeat</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span><strong>Cursive Love Letter:</strong> Editable topic &amp; love message</span>
                  </div>
                </div>
              </div>

              <Link
                href={tplHref("/scrapbook")}
                className="w-full py-4 rounded-2xl bg-[#cf493e] hover:bg-[#b83b31] text-white font-bold text-sm sm:text-base shadow-[0_6px_20px_rgba(207,73,62,0.35)] flex items-center justify-center gap-2 transition-all active:scale-98"
              >
                <Sparkles className="h-4 w-4" />
                <span>Launch Polaroid Scrapbook</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            {/* TEMPLATE 2: "Our Little Book" Spiral Journal (Vol. 02) */}
            <div className="glass-panel rounded-3xl p-4.5 xs:p-6 sm:p-9 border-2 border-emerald-600/40 shadow-md flex flex-col justify-between group hover:shadow-xl transition-all relative overflow-hidden">
              <div className="absolute top-0 right-0 bg-washi-cherry text-white text-[10px] font-bold uppercase tracking-widest px-6 py-1 rounded-bl-xl shadow-xs">
                18 Photos
              </div>

              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-emerald-600/15 text-emerald-700">
                    Vol. 02 • Free • Spiral Journal
                  </span>
                  <Sparkles className="h-5 w-5 text-emerald-600" />
                </div>

                <h3 className="text-2xl sm:text-3xl font-extrabold text-[#2d221e] mb-2">
                  Our Little Book (Spiral Journal)
                </h3>
                <p className="text-xs sm:text-sm text-[#68584f] mb-6 leading-relaxed">
                  A rich craft cutting-mat desk environment with two 4:5 pages, a 17-hole central spiral coil, and 4 interactive spread tabs (18 photo frames total).
                </p>

                <div className="aspect-[16/9] bg-[#2f6b58] rounded-2xl p-3 mb-6 relative overflow-hidden flex items-center justify-center group-hover:scale-[1.01] transition-transform shadow-inner">
                  <div className="flex items-center w-full h-full bg-[#fbfaf4] rounded-sm p-3 shadow-md relative">
                    <div className="flex-1 text-[10px] font-bagel text-washi-navy text-center border-r border-dashed border-neutral-300 pr-2">
                      <span className="bg-washi-mustard/40 px-1.5 py-0.5 rounded">Hello, You</span>
                      <div className="h-10 bg-amber-100 rounded-xs mt-1.5" />
                    </div>
                    <div className="flex-1 text-[10px] font-gaegu text-washi-cherry text-center pl-2">
                      <div className="h-10 bg-teal-100 rounded-xs mb-1.5" />
                      <span>Little Things</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 text-xs sm:text-sm text-[#5a4b41] mb-8">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span><strong>18 Photo Frames:</strong> 4 interactive tabs (Hello, Little Things, Memories, Love This)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span><strong>Custom Soundtrack:</strong> Upload or choose your favorite song on repeat</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span><strong>Authentic Washi Tapes:</strong> 6 custom patterns with zigzag cut edges</span>
                  </div>
                </div>
              </div>

              <Link
                href={tplHref("/book")}
                className="w-full py-4 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm sm:text-base shadow-[0_6px_20px_rgba(20,90,70,0.35)] flex items-center justify-center gap-2 transition-all active:scale-98"
              >
                <BookOpen className="h-4 w-4" />
                <span>Launch Spiral Little Book</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════
          2. PREMIUM CATEGORY (Vol. 03 — "Our Little Adventure")
      ═══════════════════════════════════════════════════════════ */}
      {(activeCategory === "all" || activeCategory === "premium") && (
        <div className="w-full max-w-5xl mb-16">
          <div className="flex items-center justify-between mb-4 px-1">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-[#1d2742] text-[#f7d56a] flex items-center justify-center shadow-xs">
                <Crown className="h-5 w-5 fill-[#f7d56a]" />
              </div>
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#e5533d] block">
                  Premium Category • Handmade Travel Collage
                </span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#2d221e]">
                  Artisanal Torn-Paper Keepsake
                </h2>
              </div>
            </div>
            <span className="px-3.5 py-1 rounded-full bg-[#1d2742] text-[#f7d56a] text-xs font-extrabold border border-[#1d2742]">
              {isUnlocked ? "FREE" : "$4.99 One-Time"}
            </span>
          </div>

          <div className="rounded-3xl p-5 xs:p-6 sm:p-9 bg-[#24395f] text-[#fbf6ea] border-2 border-[#1d2742] shadow-[0_22px_50px_rgba(20,29,51,0.35)] relative overflow-hidden">
            {/* Corner Badge */}
            <div className="absolute top-0 right-0 bg-[#f7d56a] text-[#1d2742] text-[10px] font-extrabold uppercase tracking-widest px-5 py-1.5 rounded-bl-2xl border-l-2 border-b-2 border-[#1d2742] flex items-center gap-1">
              <Crown className="h-3 w-3 text-[#e5533d] fill-[#e5533d]" />
              <span>{isUnlocked ? "VOL. 03 • FREE" : "VOL. 03 • PREMIUM"}</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
              {/* Left: Mini Visual Mockup of the Kraft Sheet & 6 Shapes */}
              <div className="lg:col-span-6 bg-[#d3b088] text-[#1d2742] p-4 sm:p-5 rounded-2xl border-2 border-[#1d2742] shadow-[5px_5px_0_#1d2742]">
                {/* Mini Ransom Header */}
                <div className="flex flex-wrap items-center justify-center gap-1 mb-3">
                  {["O", "U", "R", " ", "A", "D", "V", "E", "N", "T", "U", "R", "E"].map((ch, i) =>
                    ch === " " ? (
                      <span key={i} className="w-2" />
                    ) : (
                      <span
                        key={i}
                        style={{
                          backgroundColor: ["#fbf6ea", "#f7d56a", "#e5533d", "#a6d9c0", "#9cc9ee"][i % 5],
                          color: i % 5 === 2 ? "#fbf6ea" : "#1d2742",
                          transform: `rotate(${i % 2 === 0 ? -3 : 3}deg)`,
                        }}
                        className="px-1.5 py-0.5 text-xs font-extrabold border border-[#1d2742] shadow-[1.5px_1.5px_0_#1d2742]"
                      >
                        {ch}
                      </span>
                    )
                  )}
                </div>

                {/* 6 Custom Shape Previews + Daily Us Newspaper */}
                <div className="grid grid-cols-3 gap-2.5 text-[10px] font-bold text-center">
                  <div className="bg-[#fbf6ea] p-2 rounded border border-[#1d2742] -rotate-2">
                    <div className="aspect-[4/3] bg-[#e5533d]/25 rounded-xs mb-1" />
                    <span>1. Torn Paper</span>
                  </div>
                  <div className="bg-[#fbf6ea] p-2 rounded-full border-2 border-[#1d2742] aspect-square flex flex-col items-center justify-center rotate-2">
                    <span>2. Circle</span>
                  </div>
                  <div className="bg-[#f7d56a] p-2 rounded border border-[#1d2742] -rotate-1">
                    <div className="aspect-[4/3] bg-white/70 rounded-xs mb-1" />
                    <span>3. Ticket Stub</span>
                  </div>
                  <div className="bg-[#15161b] text-[#fbf6ea] p-2 rounded border border-[#1d2742] rotate-1">
                    <div className="aspect-[16/9] bg-[#9cc9ee]/35 rounded-xs mb-1" />
                    <span>4. Film Strip</span>
                  </div>
                  <div className="bg-[#9cc9ee] p-2 rounded-t-full border border-[#1d2742] -rotate-2">
                    <div className="aspect-[4/3] bg-white/70 rounded-t-full mb-1" />
                    <span>5. Sky Arch</span>
                  </div>
                  <div className="bg-[#e5533d] text-[#fbf6ea] p-2 rounded-xl border border-[#1d2742] rotate-2 flex flex-col items-center justify-center">
                    <Heart className="h-5 w-5 fill-[#fbf6ea] mb-0.5" />
                    <span>6. Heart Cutout</span>
                  </div>
                </div>

                <div className="mt-2.5 bg-[#f3ecda] border border-[#1d2742] px-3 py-1.5 text-[10px] font-mono flex items-center justify-between">
                  <span className="font-bold">📰 THE DAILY US — EXTRA, EXTRA!</span>
                  <span className="text-[#e5533d] font-bold">♥ Journey Path</span>
                </div>
              </div>

              {/* Right: Description & Unlock / Launch Buttons */}
              <div className="lg:col-span-6 flex flex-col justify-between">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f7d56a]/15 border border-[#f7d56a]/40 text-[#f7d56a] text-xs font-bold uppercase tracking-wider mb-3">
                    <Compass className="h-3.5 w-3.5" />
                    <span>Vol. 03 • Torn-Paper Travel Collage</span>
                  </div>

                  <h3 className="text-2xl sm:text-3xl font-extrabold text-[#fbf6ea] mb-2">
                    Our Little Adventure
                  </h3>
                  <p className="text-xs sm:text-sm text-[#fbf6ea]/80 mb-5 leading-relaxed">
                    A handmade travel-journal collage on a deep navy desk with a torn kraft-paper sheet, ransom-note cutout title letters, 6 uniquely shaped photo slots, a &ldquo;THE DAILY US&rdquo; newspaper clipping, doodle stickers, and a scroll-following red heart sticker.
                  </p>

                  <div className="space-y-2 text-xs sm:text-sm text-[#fbf6ea]/90 mb-6">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#a6d9c0] shrink-0" />
                      <span><strong>6 Shaped Photo Cutouts:</strong> Torn rectangle, Circle, Ticket stub, Film strip, Arch &amp; Heart</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#a6d9c0] shrink-0" />
                      <span><strong>Ransom-Note Header &amp; Newspaper:</strong> Editable paper-chip title + 2-column &ldquo;THE DAILY US&rdquo; story</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#a6d9c0] shrink-0" />
                      <span><strong>Scroll Journey Path:</strong> Wavy dotted route with a red heart sticker that travels as you scroll</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  {isUnlocked ? (
                    <Link
                      href={tplHref("/adventure")}
                      className="flex-1 py-4 px-6 rounded-2xl bg-[#e5533d] hover:bg-[#cc442f] text-[#fbf6ea] font-bold text-sm sm:text-base border-2 border-[#1d2742] shadow-[4px_4px_0_#1d2742] flex items-center justify-center gap-2 transition-all"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>Use Our Little Adventure</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setModalTemplate(ADVENTURE_TEMPLATE_ID)}
                        className="flex-1 py-4 px-6 rounded-2xl bg-[#f7d56a] hover:bg-[#efc74c] text-[#1d2742] font-extrabold text-sm sm:text-base border-2 border-[#1d2742] shadow-[4px_4px_0_#1d2742] flex items-center justify-center gap-2 transition-all cursor-pointer"
                      >
                        <Lock className="h-4 w-4 text-[#e5533d]" />
                        <span>Unlock Premium • $4.99</span>
                      </button>

                      <Link
                        href={tplHref("/adventure")}
                        className="py-4 px-5 rounded-2xl bg-white/10 hover:bg-white/20 text-[#fbf6ea] border border-white/25 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all"
                      >
                        <Newspaper className="h-4 w-4 text-[#f7d56a]" />
                        <span>Preview</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ── VOL. 04 PREMIUM: Scrapbook Album (9-Page Flip Photo Album) ── */}
          <div className="mt-8 rounded-3xl p-5 xs:p-6 sm:p-9 bg-[#faf6ef] text-[#4a3f38] border-2 border-[#8aa67c] shadow-[0_20px_50px_rgba(74,63,56,0.16)] relative overflow-hidden">
            <div className="absolute top-0 right-0 bg-[#8aa67c] text-white text-[10px] font-extrabold uppercase tracking-widest px-5 py-1.5 rounded-bl-2xl flex items-center gap-1">
              <Crown className="h-3 w-3 text-[#e9c46a] fill-[#e9c46a]" />
              <span>{isAlbumUnlocked ? "VOL. 04 • FREE" : "VOL. 04 • PREMIUM"}</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
              {/* Left: Mini 9-Page Flip Album Preview */}
              <div className="lg:col-span-6 bg-[#efe6d8] p-4 sm:p-5 rounded-2xl border border-[#4a3f38]/15 shadow-inner">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#4a3f38]/75 mb-3">
                  <span>9-PAGE 3D FLIP PHOTO ALBUM</span>
                  <span className="px-2 py-0.5 rounded-full bg-white text-[#8aa67c]">1 / 9 → 9 / 9</span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-[10px] font-bold text-center">
                  {[
                    { p: "1. Our Family", bg: "#faf6ef", badge: "3×2 Polaroids" },
                    { p: "2. Story Begins", bg: "#faf6ef", badge: "Sand Circle" },
                    { p: "3. Memories", bg: "#e9c46a", badge: "5 Photos + Tile" },
                    { p: "4. FAMILY", bg: "#faf6ef", badge: "Photo Letters" },
                    { p: "5. Clothesline", bg: "#faf6ef", badge: "5 Pegged Snaps" },
                    { p: "6. Just Us", bg: "#8aa67c", badge: "Sage Circles" },
                    { p: "7. Tall Center", bg: "#faf6ef", badge: "5-Photo Bento" },
                    { p: "8. Sticker Cut", bg: "#f5d0c8", badge: "Heart & Star" },
                    { p: "9. Forever", bg: "#faf6ef", badge: "Closing Note" },
                  ].map((item, idx) => (
                    <div
                      key={idx}
                      style={{ backgroundColor: item.bg }}
                      className="p-2 rounded-xl border border-[#4a3f38]/20 shadow-2xs flex flex-col justify-between"
                    >
                      <span className="text-[#4a3f38] truncate">{item.p}</span>
                      <span className="mt-1 text-[9px] font-normal text-[#4a3f38]/75 bg-white/70 rounded px-1 py-0.5 truncate">
                        {item.badge}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right: Description & Unlock / Launch CTA */}
              <div className="lg:col-span-6 flex flex-col justify-between">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#8aa67c]/15 text-[#4a3f38] text-xs font-bold uppercase tracking-wider mb-3">
                    <BookOpen className="h-3.5 w-3.5 text-[#8aa67c]" />
                    <span>Vol. 04 • 9-Page Flip Photo Album</span>
                  </div>

                  <h3 className="text-2xl sm:text-3xl font-extrabold text-[#4a3f38] mb-2">
                    Scrapbook Album (9-Page Flip Book)
                  </h3>
                  <p className="text-xs sm:text-sm text-[#4a3f38]/80 mb-5 leading-relaxed">
                    A soft, airy 9-page family &amp; couple collage album with 3D page-flip animation, scalloped paper borders, clothesline polaroids with pegs, photo-clipped &ldquo;FAMILY&rdquo; letters, a cut-paper heart &amp; star sticker page, and a secret owner edit token link.
                  </p>

                  <div className="space-y-2 text-xs sm:text-sm text-[#4a3f38]/90 mb-6">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#8aa67c] shrink-0" />
                      <span><strong>9 Unique Collage Pages:</strong> 3×2 polaroids, clothesline pegs, FAMILY photo-letters &amp; heart cutouts</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#8aa67c] shrink-0" />
                      <span><strong>3D Page-Flip &amp; Decorations:</strong> Scalloped borders, zigzag strips, corner washi &amp; floating emoji stickers</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#8aa67c] shrink-0" />
                      <span><strong>Public Share + Secret Edit Link:</strong> Read-only `/album/[slug]` + secret owner edit token URL</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  {isAlbumUnlocked ? (
                    <Link
                      href={tplHref("/album")}
                      className="flex-1 py-4 px-6 rounded-2xl bg-[#4a3f38] hover:bg-[#382f29] text-[#faf6ef] font-bold text-sm sm:text-base shadow-lg flex items-center justify-center gap-2 transition-all"
                    >
                      <Sparkles className="h-4 w-4 text-[#e9c46a]" />
                      <span>Use 9-Page Scrapbook Album</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setModalTemplate(ALBUM_TEMPLATE_ID)}
                        className="flex-1 py-4 px-6 rounded-2xl bg-[#e9c46a] hover:bg-[#dfb54e] text-[#4a3f38] font-extrabold text-sm sm:text-base border-2 border-[#4a3f38] shadow-[4px_4px_0_#4a3f38] flex items-center justify-center gap-2 transition-all cursor-pointer"
                      >
                        <Lock className="h-4 w-4 text-[#c94a3e]" />
                        <span>Unlock Album • $4.99</span>
                      </button>

                      <Link
                        href={tplHref("/album")}
                        className="py-4 px-5 rounded-2xl bg-white hover:bg-[#efe6d8] text-[#4a3f38] border border-[#4a3f38]/25 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all"
                      >
                        <BookOpen className="h-4 w-4 text-[#8aa67c]" />
                        <span>Preview</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ── VOL. 05 PREMIUM: Love Flipbook (16-Page Leather Scrapbook • $9.99) ── */}
          <div className="mt-8 rounded-3xl p-5 xs:p-6 sm:p-9 bg-[#2a1209] text-[#f4e9dc] border-2 border-[#e6c26a]/60 shadow-[0_24px_60px_rgba(42,18,9,0.45)] relative overflow-hidden">
            <div className="absolute top-0 right-0 bg-[#e6c26a] text-[#2a1209] text-[10px] font-extrabold uppercase tracking-widest px-5 py-1.5 rounded-bl-2xl flex items-center gap-1">
              <Crown className="h-3 w-3 text-[#2a1209] fill-[#2a1209]" />
              <span>{isFlipbookUnlocked ? "VOL. 05 • FREE" : "VOL. 05 • $9.99 DELUXE"}</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
              {/* Left: Mini 16-Page Leather Spread Preview */}
              <div className="lg:col-span-6 bg-[#1b0b06] p-4 sm:p-5 rounded-2xl border border-[#e6c26a]/30 shadow-inner">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#e6c26a] mb-3">
                  <span>16-PAGE 3D LEATHER SPREAD FLIPBOOK</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#e6c26a]/20 text-[#e6c26a]">
                    37 PHOTOS • 8 SPREADS
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-[10px] font-bold">
                  <div className="bg-[#2a1209] border border-dashed border-[#f4e9dc]/35 rounded-xl p-3 flex flex-col justify-between">
                    <span className="text-[#e6c26a] text-xs">Page 1 &amp; 2 • Lace &amp; Strip</span>
                    <span className="text-[#f4e9dc]/75 font-normal mt-1">
                      4-photo B&amp;W photobooth strip + vintage lace &amp; polka dots
                    </span>
                  </div>
                  <div className="bg-[#f2ebd9] text-[#2a1209] border border-[#2a1209]/30 rounded-xl p-3 flex flex-col justify-between">
                    <span className="text-[#2a1209] text-xs">Page 5 &amp; 6 • Meet Boy &amp; Girl</span>
                    <span className="text-[#2a1209]/75 font-normal mt-1">
                      Dual dotted heart photo cutouts + handwritten story notes
                    </span>
                  </div>
                  <div className="bg-[#3d2417] border border-[#e6c26a]/30 rounded-xl p-3 flex flex-col justify-between">
                    <span className="text-[#e6c26a] text-xs">Page 11 &amp; 12 • 9-Photo Wishlist</span>
                    <span className="text-[#f4e9dc]/75 font-normal mt-1">
                      &ldquo;Make a wish&rdquo; + 9 captioned polaroids (Roadtrip, Picnic...)
                    </span>
                  </div>
                  <div className="bg-[#e6dac3] text-[#2a1209] border border-[#2a1209]/30 rounded-xl p-3 flex flex-col justify-between">
                    <span className="text-[#2a1209] text-xs">Page 13–16 • Plaid &amp; Finale</span>
                    <span className="text-[#2a1209]/75 font-normal mt-1">
                      Plaid spreads, &ldquo;I love this man/girl&rdquo; &amp; &ldquo;Love actually is all around&rdquo;
                    </span>
                  </div>
                </div>
              </div>

              {/* Right: Description & Unlock / Launch CTA */}
              <div className="lg:col-span-6 flex flex-col justify-between">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#e6c26a]/15 border border-[#e6c26a]/40 text-[#e6c26a] text-xs font-bold uppercase tracking-wider mb-3">
                    <BookOpen className="h-3.5 w-3.5 text-[#e6c26a]" />
                    <span>
                      {isFlipbookUnlocked
                        ? "Vol. 05 • 16-Page Leather Book • Free"
                        : "Vol. 05 • 16-Page Leather Book • $9.99"}
                    </span>
                  </div>

                  <h3 className="text-2xl sm:text-3xl font-extrabold text-[#f4e9dc] mb-2">
                    Love Flipbook (16-Page Leather Scrapbook)
                  </h3>
                  <p className="text-xs sm:text-sm text-[#f4e9dc]/80 mb-5 leading-relaxed">
                    An heirloom 16-page open leather-bound scrapbook with realistic 3D dual-page turn physics, paper-rustle sound effect, scalloped lace borders, photobooth strips, heart photo cutouts, wood &amp; plaid textures, and a 9-polaroid couple wishlist.
                  </p>

                  <div className="space-y-2 text-xs sm:text-sm text-[#f4e9dc]/90 mb-6">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#e6c26a] shrink-0" />
                      <span>
                        <strong>16 Pages (8 Open Spreads) &amp; 37 Photos:</strong> Photobooth strip, heart cutouts, lace &amp; 9-polaroid Wishlist
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#e6c26a] shrink-0" />
                      <span>
                        <strong>Realistic 3D Leather Book &amp; Sound:</strong> Stitched cover, shadow sweep &amp; paper-flip audio
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#e6c26a] shrink-0" />
                      <span>
                        <strong>Batch Photo Upload + Share Links:</strong> Fill 37 photos in one click + public &amp; secret owner edit URL
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  {isFlipbookUnlocked ? (
                    <Link
                      href={tplHref("/flipbook")}
                      className="flex-1 py-4 px-6 rounded-2xl bg-[#e6c26a] hover:bg-[#d9b255] text-[#2a1209] font-extrabold text-sm sm:text-base shadow-lg flex items-center justify-center gap-2 transition-all"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>Use 16-Page Love Flipbook</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setModalTemplate(FLIPBOOK_TEMPLATE_ID)}
                        className="flex-1 py-4 px-6 rounded-2xl bg-[#e6c26a] hover:bg-[#d9b255] text-[#2a1209] font-extrabold text-sm sm:text-base border-2 border-[#1b0b06] shadow-[4px_4px_0_#1b0b06] flex items-center justify-center gap-2 transition-all cursor-pointer"
                      >
                        <Lock className="h-4 w-4 text-[#2a1209]" />
                        <span>Unlock Flipbook • $9.99</span>
                      </button>

                      <Link
                        href={tplHref("/flipbook")}
                        className="py-4 px-5 rounded-2xl bg-white/10 hover:bg-white/20 text-[#f4e9dc] border border-white/25 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all"
                      >
                        <BookOpen className="h-4 w-4 text-[#e6c26a]" />
                        <span>Preview</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ── VOL. 06 PREMIUM: Love Story (12-Page Vintage Scrapbook • $5.99) ── */}
          <div className="mt-8 rounded-3xl p-5 xs:p-6 sm:p-9 bg-[#3a0c13] text-[#f2e7d0] border-2 border-[#c9a24a]/65 shadow-[0_24px_60px_rgba(26,5,8,0.45)] relative overflow-hidden">
            <div className="absolute top-0 right-0 bg-[#c9a24a] text-[#2a070c] text-[10px] font-extrabold uppercase tracking-widest px-5 py-1.5 rounded-bl-2xl flex items-center gap-1">
              <Crown className="h-3 w-3 text-[#4a0f17] fill-[#4a0f17]" />
              <span>{isLoveStoryUnlocked ? "VOL. 06 • FREE" : "VOL. 06 • $5.99 PREMIUM"}</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
              {/* Left: Mini 12-Page Vintage Portrait Flipbook Preview */}
              <div className="lg:col-span-6 bg-[#1a0508] p-4 sm:p-5 rounded-2xl border border-[#c9a24a]/30 shadow-inner">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#c9a24a] mb-3">
                  <span>12-PAGE 9:16 VINTAGE FLIPBOOK</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#c9a24a]/20 text-[#c9a24a]">
                    18 PHOTOS • 12 PAGES
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-[10px] font-bold">
                  <div className="bg-[#4a0f17] border border-[#c9a24a]/35 rounded-xl p-3 flex flex-col justify-between">
                    <span className="text-[#c9a24a] text-xs">Pages 1–3 • Plaid &amp; Film</span>
                    <span className="text-[#f2e7d0]/75 font-normal mt-1">
                      Plaid cover, wine corduroy letter &amp; 3-frame vertical film strip
                    </span>
                  </div>
                  <div className="bg-[#ecdfc2] text-[#3b2a1d] border border-[#3b2a1d]/25 rounded-xl p-3 flex flex-col justify-between">
                    <span className="text-[#4a0f17] text-xs">Pages 4–6 • Ticket &amp; Notes</span>
                    <span className="text-[#3b2a1d]/75 font-normal mt-1">
                      Star-badged milestones, vintage ticket &amp; taped polaroid memories
                    </span>
                  </div>
                  <div className="bg-[#5b1119] border border-[#c9a24a]/30 rounded-xl p-3 flex flex-col justify-between">
                    <span className="text-[#c9a24a] text-xs">Pages 7–9 • Cassette &amp; Collage</span>
                    <span className="text-[#f2e7d0]/75 font-normal mt-1">
                      Moonlight quote, mixtape playlist &amp; 4-photo plaid collage
                    </span>
                  </div>
                  <div className="bg-[#e3d2ae] text-[#3b2a1d] border border-[#3b2a1d]/25 rounded-xl p-3 flex flex-col justify-between">
                    <span className="text-[#4a0f17] text-xs">Pages 10–12 • Promises &amp; Finale</span>
                    <span className="text-[#3b2a1d]/75 font-normal mt-1">
                      &ldquo;Things I love about you&rdquo;, our promises &amp; &ldquo;Forever &amp; always&rdquo;
                    </span>
                  </div>
                </div>
              </div>

              {/* Right: Description & Unlock / Launch CTA */}
              <div className="lg:col-span-6 flex flex-col justify-between">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#c9a24a]/15 border border-[#c9a24a]/40 text-[#c9a24a] text-xs font-bold uppercase tracking-wider mb-3">
                    <BookOpen className="h-3.5 w-3.5 text-[#c9a24a]" />
                    <span>
                      {isLoveStoryUnlocked
                        ? "Vol. 06 • 12-Page Vintage Scrapbook • Free"
                        : "Vol. 06 • 12-Page Vintage Scrapbook • $5.99"}
                    </span>
                  </div>

                  <h3 className="text-2xl sm:text-3xl font-extrabold text-[#f2e7d0] mb-2">
                    Love Story
                  </h3>
                  <p className="text-xs sm:text-sm text-[#f2e7d0]/80 mb-5 leading-relaxed">
                    A tactile 12-page 9:16 portrait 3D flipbook layered with burgundy plaid, wine corduroy, vintage film strip, and warm parchment pages — decorated with 18 antique stickers, cassette playlist, milestone stars, and taped polaroids.
                  </p>

                  <div className="space-y-2 text-xs sm:text-sm text-[#f2e7d0]/90 mb-6">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#c9a24a] shrink-0" />
                      <span>
                        <strong>12 Portrait 3D Pages &amp; 18 Photos:</strong> Film strip, taped polaroids, 2×2 plaid collage &amp; love letter card
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#c9a24a] shrink-0" />
                      <span>
                        <strong>18 Vintage Stickers Included:</strong> Cassette, ticket stub, moon, coffee, daisies, butterflies &amp; antique wax heart
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#c9a24a] shrink-0" />
                      <span>
                        <strong>Mobile-First Fit + Share Links:</strong> Batch photo upload, editable notes, permanent link &amp; owner edit URL
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  {isLoveStoryUnlocked ? (
                    <Link
                      href={tplHref("/love-story")}
                      className="flex-1 py-4 px-6 rounded-2xl bg-[#c9a24a] hover:bg-[#d8b35b] text-[#2a070c] font-extrabold text-sm sm:text-base shadow-lg flex items-center justify-center gap-2 transition-all"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>Use Love Story</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setModalTemplate(LOVE_STORY_TEMPLATE_ID)}
                        className="flex-1 py-4 px-6 rounded-2xl bg-[#c9a24a] hover:bg-[#d8b35b] text-[#2a070c] font-extrabold text-sm sm:text-base border-2 border-[#1a0508] shadow-[4px_4px_0_#1a0508] flex items-center justify-center gap-2 transition-all cursor-pointer"
                      >
                        <Lock className="h-4 w-4 text-[#4a0f17]" />
                        <span>Unlock Love Story • $5.99</span>
                      </button>

                      <Link
                        href={tplHref("/love-story")}
                        className="py-4 px-5 rounded-2xl bg-white/10 hover:bg-white/20 text-[#f2e7d0] border border-white/25 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all"
                      >
                        <BookOpen className="h-4 w-4 text-[#c9a24a]" />
                        <span>Preview</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ── VOL. 07 PREMIUM: 1 Year With You (Velvet Flipbook • $7.99) ── */}
          <div className="mt-8 rounded-3xl p-5 xs:p-6 sm:p-9 bg-[#54121b] text-[#f4ecdc] border-2 border-[#e5c678]/70 shadow-[0_24px_60px_rgba(32,6,10,0.45)] relative overflow-hidden">
            <div className="absolute top-0 right-0 bg-[#e5c678] text-[#2a0a0f] text-[10px] font-extrabold uppercase tracking-widest px-5 py-1.5 rounded-bl-2xl flex items-center gap-1">
              <Crown className="h-3 w-3 text-[#54121b] fill-[#54121b]" />
              <span>{isAnniversaryUnlocked ? "VOL. 07 • FREE" : "VOL. 07 • $7.99 VELVET"}</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
              <div className="lg:col-span-6 bg-[#9a9d90]/25 p-4 sm:p-5 rounded-2xl border border-[#e5c678]/35 shadow-inner">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#e5c678] mb-3">
                  <span>CLOSED COVER + 8 SPREADS (16 PAGES)</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#e5c678]/20 text-[#e5c678]">
                    38 PHOTOS • 3:2 BOOK
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-[10px] font-bold">
                  <div className="bg-[#36080f] border border-[#e5c678]/40 rounded-xl p-3">
                    <span className="text-[#e5c678] text-xs block">Cover &amp; About Us</span>
                    <span className="text-[#f4ecdc]/75 font-normal">
                      Wine velvet cover, B&amp;W photo, crumpled paper &amp; script drop-cap
                    </span>
                  </div>
                  <div className="bg-[#8f6e49] text-[#f4ecdc] border border-[#f4ecdc]/25 rounded-xl p-3">
                    <span className="text-[#f7e0a8] text-xs block">Start of Forever &amp; Letter</span>
                    <span className="text-[#f4ecdc]/85 font-normal">
                      Stacked 1/2/10, 2×3 grid, wine Letter &amp; navy oval portraits
                    </span>
                  </div>
                  <div className="bg-[#6b161f] border border-[#e5c678]/30 rounded-xl p-3">
                    <span className="text-[#e5c678] text-xs block">Corduroy &amp; Ring Binder</span>
                    <span className="text-[#f4ecdc]/80 font-normal">
                      Past + past = lace heart, typewriter poem &amp; 3 binder polaroids
                    </span>
                  </div>
                  <div className="bg-[#4a5438] text-[#f6f4eb] border border-[#e5c678]/30 rounded-xl p-3">
                    <span className="text-[#e5c678] text-xs block">Slate Collage &amp; Stars</span>
                    <span className="text-[#f6f4eb]/80 font-normal">
                      8-photo slate collage, olive star-map &amp; striped fabric finale
                    </span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 flex flex-col justify-between">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#e5c678]/15 border border-[#e5c678]/40 text-[#e5c678] text-xs font-bold uppercase tracking-wider mb-3">
                    <BookOpen className="h-3.5 w-3.5 text-[#e5c678]" />
                    <span>
                      {isAnniversaryUnlocked
                        ? "Vol. 07 • Wine-Velvet 3D Book • Free"
                        : "Vol. 07 • Wine-Velvet 3D Book • $7.99"}
                    </span>
                  </div>

                  <h3 className="text-2xl sm:text-3xl font-extrabold text-[#f4ecdc] mb-2">
                    1 Year With You (Velvet Flipbook)
                  </h3>
                  <p className="text-xs sm:text-sm text-[#f4ecdc]/80 mb-5 leading-relaxed">
                    A museum-grade 3D flipbook resting on a warm stone-plaster surface: opens from a centred wine-red velvet cover into 8 distinct handmade spreads — kraft paper, red corduroy, metal ring binder, slate collage, olive star-map &amp; striped fabric.
                  </p>

                  <div className="space-y-2 text-xs sm:text-sm text-[#f4ecdc]/90 mb-6">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#e5c678] shrink-0" />
                      <span><strong>Closed Cover → 8 Spreads → Back Cover:</strong> Realistic 3D page edges, gutter shadows &amp; gold page labels</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#e5c678] shrink-0" />
                      <span><strong>38 Photo Slots &amp; Tactile Details:</strong> Lace-edged heart, inline avatars, 8-photo slate grid &amp; constellation</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#e5c678] shrink-0" />
                      <span><strong>Batch Upload + Permanent Share Link:</strong> Editable notes, public link &amp; secret owner edit URL</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  {isAnniversaryUnlocked ? (
                    <Link
                      href={tplHref("/anniversary")}
                      className="flex-1 py-4 px-6 rounded-2xl bg-[#e5c678] hover:bg-[#edd38e] text-[#2a0a0f] font-extrabold text-sm sm:text-base shadow-lg flex items-center justify-center gap-2 transition-all"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>Use 1 Year With You</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setModalTemplate(ANNIVERSARY_TEMPLATE_ID)}
                        className="flex-1 py-4 px-6 rounded-2xl bg-[#e5c678] hover:bg-[#edd38e] text-[#2a0a0f] font-extrabold text-sm sm:text-base border-2 border-[#2a0a0f] shadow-[4px_4px_0_#2a0a0f] flex items-center justify-center gap-2 transition-all cursor-pointer"
                      >
                        <Lock className="h-4 w-4 text-[#54121b]" />
                        <span>Unlock Velvet Book • $7.99</span>
                      </button>

                      <Link
                        href={tplHref("/anniversary")}
                        className="py-4 px-5 rounded-2xl bg-white/10 hover:bg-white/20 text-[#f4ecdc] border border-white/25 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all"
                      >
                        <BookOpen className="h-4 w-4 text-[#e5c678]" />
                        <span>Preview</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ── VOL. 08 PREMIUM: 10 Things I Love About You ($6.00) ── */}
          <div className="mt-8 rounded-3xl p-5 xs:p-6 sm:p-9 bg-[#5a0d12] text-[#f7efe0] border-2 border-[#f6e9a6]/75 shadow-[0_24px_60px_rgba(48,8,12,0.42)] relative overflow-hidden">
            <div className="absolute top-0 right-0 bg-[#f6e9a6] text-[#4a0c10] text-[10px] font-extrabold uppercase tracking-widest px-5 py-1.5 rounded-bl-2xl flex items-center gap-1">
              <Crown className="h-3 w-3 text-[#5a0d12] fill-[#5a0d12]" />
              <span>{isTenThingsUnlocked ? "VOL. 08 • FREE" : "VOL. 08 • $6.00 ROMANTIC"}</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
              <div className="lg:col-span-6 bg-[#f3e29a]/18 p-4 sm:p-5 rounded-2xl border border-[#f6e9a6]/35 shadow-inner">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#f6e9a6] mb-3">
                  <span>COVER + 10 CHAPTERS + BACK COVER</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#f6e9a6]/20 text-[#f6e9a6]">
                    28 PHOTOS • 6 LEAVES
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-[10px] font-bold">
                  <div className="bg-[#3d0b0e] border border-[#f6e9a6]/40 rounded-xl p-3">
                    <span className="text-[#f6e9a6] text-xs block">Heart Locket &amp; #1–#3</span>
                    <span className="text-[#f7efe0]/80 font-normal">
                      Double-heart silver locket cover, oval smiles, 4-photo strip &amp; starbursts
                    </span>
                  </div>
                  <div className="bg-[#f2ecd6] text-[#4a0c10] border border-[#8b1218]/25 rounded-xl p-3">
                    <span className="text-[#8b1218] text-xs block">#4 Efforts &amp; #5 Voice</span>
                    <span className="text-[#4a0c10]/80 font-normal">
                      Red-framed 4-photo story &amp; maroon envelope with tilted B&amp;W polaroids
                    </span>
                  </div>
                  <div className="bg-[#650b10] border border-[#f6e9a6]/30 rounded-xl p-3">
                    <span className="text-[#f6e9a6] text-xs block">#6 Assurance &amp; #7 Listen</span>
                    <span className="text-[#f7efe0]/80 font-normal">
                      Tilted smartphone with 5 chat bubbles &amp; polka-dot retro telephone page
                    </span>
                  </div>
                  <div className="bg-[#f6e9a6] text-[#8b1218] border border-[#8b1218]/30 rounded-xl p-3">
                    <span className="text-[#5a0d12] text-xs block">#8–#10 Simply You</span>
                    <span className="text-[#5a0d12]/80 font-normal">
                      Scattered consistency collage, 2-frame film strip &amp; butter-yellow letter
                    </span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 flex flex-col justify-between">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f6e9a6]/15 border border-[#f6e9a6]/40 text-[#f6e9a6] text-xs font-bold uppercase tracking-wider mb-3">
                    <Heart className="h-3.5 w-3.5 text-[#f6e9a6] fill-[#f6e9a6]" />
                    <span>
                      {isTenThingsUnlocked
                        ? "Vol. 08 • 10-Chapter 3D Flipbook • Free"
                        : "Vol. 08 • 10-Chapter 3D Flipbook • $6.00"}
                    </span>
                  </div>

                  <h3 className="text-2xl sm:text-3xl font-extrabold text-[#f7efe0] mb-2">
                    10 Things I Love About You
                  </h3>
                  <p className="text-xs sm:text-sm text-[#f7efe0]/80 mb-5 leading-relaxed">
                    A deeply personal 3D flipbook opening from a maroon double-heart locket cover into 10 lovingly designed chapters — from Your Smile and Your Voice envelope polaroids to iMessage assurance bubbles, retro telephone frame, film strip, and a butter-yellow &ldquo;Simply You&rdquo; finale.
                  </p>

                  <div className="space-y-2 text-xs sm:text-sm text-[#f7efe0]/90 mb-6">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#f6e9a6] shrink-0" />
                      <span><strong>28 Photo Slots across 10 Chapters:</strong> Double-heart locket, 4-photo strip, envelope polaroids &amp; film strip</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#f6e9a6] shrink-0" />
                      <span><strong>Every Text Editable In-Place:</strong> Customize all 10 chapters, iMessage bubbles, captions &amp; closing letter</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#f6e9a6] shrink-0" />
                      <span><strong>Batch Upload + Permanent Share Link:</strong> Public read-only link + secret owner edit link</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  {isTenThingsUnlocked ? (
                    <Link
                      href={tplHref("/ten-things")}
                      className="flex-1 py-4 px-6 rounded-2xl bg-[#f6e9a6] hover:bg-[#faefba] text-[#4a0c10] font-extrabold text-sm sm:text-base shadow-lg flex items-center justify-center gap-2 transition-all"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>Use 10 Things I Love About You</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setModalTemplate(TEN_THINGS_TEMPLATE_ID)}
                        className="flex-1 py-4 px-6 rounded-2xl bg-[#f6e9a6] hover:bg-[#faefba] text-[#4a0c10] font-extrabold text-sm sm:text-base border-2 border-[#36080c] shadow-[4px_4px_0_#36080c] flex items-center justify-center gap-2 transition-all cursor-pointer"
                      >
                        <Lock className="h-4 w-4 text-[#5a0d12]" />
                        <span>Unlock 10 Things • $6.00</span>
                      </button>

                      <Link
                        href={tplHref("/ten-things")}
                        className="py-4 px-5 rounded-2xl bg-white/10 hover:bg-white/20 text-[#f7efe0] border border-white/25 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all"
                      >
                        <BookOpen className="h-4 w-4 text-[#f6e9a6]" />
                        <span>Preview</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════
          3. PHOTO BOOTH COLLECTION (Shown in both "All" and "Photo Booth" tabs)
      ═══════════════════════════════════════════════════════════ */}
      {(activeCategory === "all" || activeCategory === "photo-booth") && (
        <ScrollReveal className="w-full max-w-6xl mb-12">
          <div className="flex items-center justify-between gap-2 mb-5 px-1">
            <h2 className="text-lg sm:text-xl font-extrabold text-[#2d221e] flex items-center gap-2 min-w-0">
              <Camera className="h-5 w-5 text-[#cf493e] shrink-0" />
              <span className="truncate">Photo Booth Strips</span>
            </h2>
            <span className="text-[11px] sm:text-xs font-bold text-emerald-700 bg-emerald-600/10 px-3 py-1 rounded-full whitespace-nowrap shrink-0">
              {PHOTO_BOOTH_TEMPLATES.length} Strips • 100% Free
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {PHOTO_BOOTH_TEMPLATES.map((t) => {
              const templateKey = `/photo-booth/${t.id}`;
              const isLastViewed = lastVisited === templateKey;
              return (
              <Link
                key={t.id}
                href={tplHref(templateKey)}
                data-template-key={templateKey}
                className={`group flex flex-col rounded-3xl bg-white border overflow-hidden hover:-translate-y-1 transition-all duration-200 ${
                  isLastViewed
                    ? "border-[#4a0f17]/55 ring-2 ring-[#4a0f17]/20 shadow-[0_14px_34px_rgba(74,15,23,0.16)]"
                    : "border-[#e6d6c5] shadow-[0_10px_30px_rgba(80,40,30,0.08)] hover:shadow-[0_18px_40px_rgba(80,40,30,0.16)]"
                }`}
              >
                <div
                  className="relative flex items-center justify-center px-4 py-6 h-[340px]"
                  style={{ backgroundColor: t.cardBg }}
                >
                  <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5">
                    <span className="px-2.5 py-1 rounded-full bg-white/92 text-[10px] font-bold tracking-wider text-[#2d221e] shadow-xs">
                      VOL. {t.vol}
                    </span>
                    {isLastViewed && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#4a0f17] text-[#f7efe0] text-[10px] font-bold shadow-sm">
                        <History className="h-2.5 w-2.5 text-[#e5c678]" />
                        <span>Last viewed</span>
                      </span>
                    )}
                  </div>
                  <span className="absolute top-3 right-3 z-10 px-2.5 py-1 rounded-full bg-black/40 text-[10px] font-semibold text-white backdrop-blur-xs">
                    {t.ratio}
                  </span>
                  <div className="w-full pointer-events-none" aria-hidden="true">
                    <ScaledFrame
                      width={t.width}
                      height={t.height}
                      maxScale={0.56}
                      maxHeight={288}
                      lazyMount
                    >
                      <PhotoStripTemplate template={t} state={getDefaultPhotoBoothState(t)} />
                    </ScaledFrame>
                  </div>
                </div>
                <div className="flex flex-col flex-1 p-4 sm:p-5">
                  <h3 className="text-lg font-extrabold text-[#2d221e] mb-1">{t.name}</h3>
                  <p className="text-xs text-[#6e5d52] leading-relaxed mb-4 flex-1">{t.tagline}</p>
                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#f0e6d8]">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8c786a] whitespace-nowrap shrink-0">
                      <Images className="h-3.5 w-3.5 shrink-0" />
                      <span>{t.photoCount} photos</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#cf493e] group-hover:gap-2 transition-all whitespace-nowrap shrink-0">
                      <span>{isLastViewed ? "Open again" : "Use this strip"}</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                    </span>
                  </div>
                </div>
              </Link>
              );
            })}
          </div>
        </ScrollReveal>
      )}

      {/* ═══════════════════════════════════════════════════════════
          4. 3D HOLIDAY CARD COLLECTION (Dedicated Category · Vol. 01 of 3)
      ═══════════════════════════════════════════════════════════ */}
      {(activeCategory === "all" || activeCategory === "holiday-cards") && (
        <div className="w-full max-w-6xl mb-12">
          <div className="flex items-center justify-between gap-2 mb-5 px-1">
            <h2 className="text-lg sm:text-xl font-extrabold text-[#2d221e] flex items-center gap-2 min-w-0">
              <Gift className="h-5 w-5 text-[#cf493e] shrink-0" />
              <span className="truncate">3D Holiday Card</span>
            </h2>
            <span className="text-[11px] sm:text-xs font-bold text-[#4a0f17] bg-[#4a0f17]/10 px-3 py-1 rounded-full whitespace-nowrap shrink-0">
              {LIVE_HOLIDAY_CARD_TEMPLATES.length} of 3 Live • 100% Free
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
            {HOLIDAY_CARD_TEMPLATES.map((tpl) => {
              const templateKey = `/holiday-cards/${tpl.id}`;
              const isLastViewed = lastVisited === templateKey;
              return tpl.ready ? (
                <Link
                  key={tpl.id}
                  href={tplHref(templateKey)}
                  data-template-key={templateKey}
                  className={`group flex flex-col rounded-3xl bg-[#fffdf9] text-[#221712] border hover:-translate-y-1 transition-all duration-200 overflow-hidden ${
                    isLastViewed
                      ? "border-[#4a0f17]/55 ring-2 ring-[#4a0f17]/20 shadow-[0_14px_34px_rgba(74,15,23,0.16)]"
                      : "border-[#e5d7c4] hover:border-[#c9a24a] shadow-[0_12px_30px_rgba(43,31,26,0.08)] hover:shadow-[0_18px_36px_rgba(43,31,26,0.14)]"
                  }`}
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-[#ede1d2] bg-[#efe5d5]">
                    {tpl.previewImage && (
                      <img
                        src={tpl.previewImage}
                        alt={tpl.name}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                      />
                    )}
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <span className="px-2.5 py-1 rounded-full bg-[#fffdf9]/92 text-[#4a0f17] border border-[#e5d7c4] text-[10px] font-bold tracking-wider uppercase">
                        Vol. {tpl.vol} of {tpl.totalVols}
                      </span>
                      {isLastViewed && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#4a0f17] text-[#f7efe0] text-[10px] font-bold shadow-sm">
                          <History className="h-2.5 w-2.5 text-[#e5c678]" />
                          <span>Last viewed</span>
                        </span>
                      )}
                    </div>
                    <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#cf493e] text-white text-[10px] font-bold uppercase">
                      Free
                    </span>
                  </div>
                  <div className="flex flex-col flex-1 p-5">
                    <h3 className="text-lg font-extrabold text-[#221712] group-hover:text-[#4a0f17] transition-colors mb-1">
                      {tpl.name}
                    </h3>
                    <p className="text-xs text-[#6a584c] leading-relaxed mb-4 flex-1">
                      {tpl.tagline}
                    </p>
                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#f0e6d8]">
                      <span className="text-[11px] font-semibold text-[#8c786a]">
                        3D Pop-Up Scene
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#cf493e] group-hover:gap-2 transition-all">
                        <span>{isLastViewed ? "Open again" : "Customize 3D Card"}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              ) : (
                <div
                  key={tpl.id}
                  className="flex flex-col rounded-3xl bg-white/90 border border-dashed border-[#d9c7b3] overflow-hidden opacity-90"
                >
                  <div
                    className="relative aspect-[4/3] w-full overflow-hidden border-b border-[#ede1d2] flex flex-col items-center justify-center p-5 text-center"
                    style={{ backgroundColor: tpl.accentBg }}
                  >
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/45 text-[#f0d894] text-[10px] font-bold tracking-wider uppercase">
                      Vol. {tpl.vol} of {tpl.totalVols}
                    </span>
                    <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 text-[#f4efe6] text-[10px] font-semibold">
                      <Clock className="h-3 w-3" />
                      <span>Coming Soon</span>
                    </span>
                    <Sparkles className="h-6 w-6 text-[#f0d894] mb-2" />
                    <p className="text-sm font-bold text-[#f4efe6]">{tpl.name}</p>
                  </div>
                  <div className="flex flex-col flex-1 p-5">
                    <h3 className="text-lg font-extrabold text-[#2d221e] mb-1">
                      {tpl.name}
                    </h3>
                    <p className="text-xs text-[#6e5d52] leading-relaxed mb-4 flex-1">
                      {tpl.tagline}
                    </p>
                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#f0e6d8]">
                      <span className="text-[11px] font-semibold text-[#8c786a]">
                        Vol. {tpl.vol} · In Studio
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#efe6d8] text-[#6e5c50] text-[10px] font-bold">
                        Coming Soon
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Footer Legal Links */}
      <div className="w-full max-w-5xl mt-4 pt-6 border-t border-[#e2d0bf] flex flex-wrap items-center justify-center gap-5 text-xs font-medium text-[#7e6d60]">
        <Link href="/terms" className="hover:text-[#cf493e] transition-colors">
          Terms of Service
        </Link>
        <Link href="/privacy" className="hover:text-[#cf493e] transition-colors">
          Privacy Policy
        </Link>
        <Link href="/refund" className="hover:text-[#cf493e] transition-colors">
          14-Day Refund Policy
        </Link>
        <a href="mailto:support@lovepage.site" className="hover:text-[#cf493e] transition-colors">
          support@lovepage.site
        </a>
      </div>

      <PremiumUnlockModal
        isOpen={modalTemplate !== null}
        onClose={() => setModalTemplate(null)}
        price={
          modalTemplate === FLIPBOOK_TEMPLATE_ID
            ? "$9.99"
            : modalTemplate === ANNIVERSARY_TEMPLATE_ID
              ? "$7.99"
              : modalTemplate === TEN_THINGS_TEMPLATE_ID
                ? "$6.00"
                : modalTemplate === LOVE_STORY_TEMPLATE_ID
                  ? "$5.99"
                  : "$4.99"
        }
        templateId={modalTemplate || ADVENTURE_TEMPLATE_ID}
        templateTitle={
          modalTemplate === FLIPBOOK_TEMPLATE_ID
            ? "Love Flipbook (16-Page Leather Scrapbook)"
            : modalTemplate === ANNIVERSARY_TEMPLATE_ID
              ? "1 Year With You (Velvet Anniversary Flipbook)"
              : modalTemplate === TEN_THINGS_TEMPLATE_ID
                ? "10 Things I Love About You (3D Flipbook)"
                : modalTemplate === LOVE_STORY_TEMPLATE_ID
                  ? "Love Story (12-Page Vintage Scrapbook)"
                  : modalTemplate === ALBUM_TEMPLATE_ID
                    ? "Scrapbook Album (9-Page Flip Album)"
                    : "Our Little Adventure"
        }
        onUnlocked={() => {
          const target = modalTemplate;
          setModalTemplate(null);
          if (target === FLIPBOOK_TEMPLATE_ID) {
            router.replace(tplHref("/flipbook"));
          } else if (target === ANNIVERSARY_TEMPLATE_ID) {
            router.replace(tplHref("/anniversary"));
          } else if (target === TEN_THINGS_TEMPLATE_ID) {
            router.replace(tplHref("/ten-things"));
          } else if (target === LOVE_STORY_TEMPLATE_ID) {
            router.replace(tplHref("/love-story"));
          } else if (target === ALBUM_TEMPLATE_ID) {
            router.replace(tplHref("/album"));
          } else {
            router.replace(tplHref("/adventure"));
          }
        }}
      />
      </main>
    </div>
  );
}
