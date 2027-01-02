"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import TemplateChooserModal from "@/src/components/TemplateChooserModal";
import PaymentAcceptanceBadges from "@/src/components/PaymentAcceptanceBadges";
import Navbar from "@/src/components/Navbar";
import ContactFeedbackSection from "@/src/components/ContactFeedbackSection";
import ScrollReveal from "@/src/components/ScrollReveal";
import PhotoStripTemplate, { ScaledFrame } from "@/src/components/photo-booth/PhotoStripTemplate";
import { photoBoothFontVars } from "@/src/components/photo-booth/fonts";
import { useStopAudioOnLeave } from "@/src/hooks/useStopAudioOnLeave";
import { useUnlockedTemplatesMap } from "@/src/hooks/useTemplateAccess";
import {
  buildTemplateHref,
  readHomeState,
  recordBrowseOrigin,
  saveHomeState,
  useLastVisitedTemplate,
} from "@/src/lib/navigation-memory";
import {
  PHOTO_BOOTH_TEMPLATES,
  getDefaultPhotoBoothState,
} from "@/src/lib/photo-booth";
import {
  HOLIDAY_CARD_TEMPLATES,
  LIVE_HOLIDAY_CARD_TEMPLATES,
} from "@/src/lib/holiday-card";
import { PAYMENTS_ENABLED } from "@/src/lib/premium";
import {
  ArrowRight,
  Camera,
  Clock,
  Gift,
  History,
  Loader2,
  Music,
  Check,
  ChevronDown,
  Crown,
  Sparkles,
  Mail,
  ShieldCheck,
  Link2,
  SlidersHorizontal,
  BookOpen,
  Play,
  Pause,
} from "lucide-react";

interface HomeTemplateCard {
  id: string;
  vol: string;
  name: string;
  subtitle: string;
  href: string;
  tier: "free" | "premium";
  price: string;
  photos: string;
  pages: string;
  previewStyle:
    | "polaroid"
    | "spiral"
    | "adventure"
    | "album"
    | "flipbook"
    | "lovestory"
    | "anniversary"
    | "tenthings"
    | "photobooth"
    | "holidaycard";
}

const HOME_TEMPLATES: HomeTemplateCard[] = [
  {
    id: "anniversary-velvet",
    vol: "Vol. 07",
    name: "1 Year With You",
    subtitle:
      "Closed wine-velvet 3D flipbook on stone plaster with 8 bespoke spreads, lace heart, ring binder & star-map.",
    href: "/anniversary",
    tier: "premium",
    price: "$7.99",
    photos: "38 Photos",
    pages: "16 3D Pages",
    previewStyle: "anniversary",
  },
  {
    id: "ten-things",
    vol: "Vol. 08",
    name: "10 Things I Love About You",
    subtitle:
      "Maroon double-heart locket 3D flipbook with 10 chapters, envelope polaroids, chat bubbles & film strip.",
    href: "/ten-things",
    tier: "premium",
    price: "$6.00",
    photos: "28 Photos",
    pages: "10 Chapters",
    previewStyle: "tenthings",
  },
  {
    id: "love-flipbook",
    vol: "Vol. 05",
    name: "Love Flipbook",
    subtitle:
      "Heirloom 16-page open leather-bound scrapbook with 8 spreads, scalloped lace borders & 9-polaroid wishlist.",
    href: "/flipbook",
    tier: "premium",
    price: "$9.99",
    photos: "37 Photos",
    pages: "16 3D Pages",
    previewStyle: "flipbook",
  },
  {
    id: "love-story",
    vol: "Vol. 06",
    name: "Love Story",
    subtitle:
      "12-page 9:16 portrait vintage flipbook on burgundy plaid, wine corduroy, film strip & warm parchment.",
    href: "/love-story",
    tier: "premium",
    price: "$5.99",
    photos: "18 Photos",
    pages: "12 3D Pages",
    previewStyle: "lovestory",
  },
  {
    id: "family-album",
    vol: "Vol. 04",
    name: "Scrapbook Album",
    subtitle:
      "Soft 9-page 3D flip photo album with scalloped borders, clothesline pegs & photo-clipped letters.",
    href: "/album",
    tier: "premium",
    price: "$4.99",
    photos: "30+ Photos",
    pages: "9 3D Pages",
    previewStyle: "album",
  },
  {
    id: "adventure-scrapbook",
    vol: "Vol. 03",
    name: "Our Little Adventure",
    subtitle:
      "Torn kraft-paper travel collage on deep navy with cutout title letters & THE DAILY US newspaper clipping.",
    href: "/adventure",
    tier: "premium",
    price: "$4.99",
    photos: "6 Cutouts",
    pages: "Scroll Story",
    previewStyle: "adventure",
  },
  {
    id: "polaroid-scrapbook",
    vol: "Vol. 01",
    name: "Retro Polaroid Scrapbook",
    subtitle:
      "Classic craft paper with 6 rotatable polaroid photo frames, handwritten love letter & couple song player.",
    href: "/scrapbook",
    tier: "free",
    price: "Free",
    photos: "6 Photos",
    pages: "Single Sheet",
    previewStyle: "polaroid",
  },
  {
    id: "little-book",
    vol: "Vol. 02",
    name: "Our Little Book",
    subtitle:
      "Cutting-mat desk spiral journal with 17-hole metal coil, 4 tab spreads & 6 authentic washi tape patterns.",
    href: "/book",
    tier: "free",
    price: "Free",
    photos: "18 Photos",
    pages: "4 Spreads",
    previewStyle: "spiral",
  },
];

const HERO_SHOWCASE = [
  {
    id: "velvet",
    label: "1 Year With You",
    tag: "Vol. 07 • $7.99",
    href: "/anniversary",
    caption: "Wine-velvet cover → 8 bespoke spreads on stone plaster",
  },
  {
    id: "tenthings",
    label: "10 Things I Love",
    tag: "Vol. 08 • $6.00",
    href: "/ten-things",
    caption: "Silver double-heart locket → 10 chapters & 28 photo slots",
  },
  {
    id: "photobooth",
    label: "Photo Booth",
    tag: `${PHOTO_BOOTH_TEMPLATES.length} Strips • Free`,
    href: "/photo-booth",
    caption: `${PHOTO_BOOTH_TEMPLATES.length} vintage photostrip & collage templates → Download PNG or share with a song`,
  },
  {
    id: "holidaycard",
    label: "3D Holiday Card",
    tag: `${LIVE_HOLIDAY_CARD_TEMPLATES.length} of 3 Live • Free`,
    href: "/holiday-cards",
    caption: "Interactive 3D pop-up winter village & aurora skating pond with photo & song",
  },
] as const;

const OCCASIONS = [
  {
    id: "anniversary",
    label: "Anniversary",
    title: "To My Forever Partner",
    recipient: "Lina",
    sender: "Miguel",
    songTitle: "Miguel - Sure Thing",
    songSrc: "/music/miguel-sure-thing.mp3",
    message:
      "Every single day with you feels like a gift I didn't know I needed.\nThank you for your laugh, your patience, and the way you make\nordinary moments feel extraordinary. Happy Anniversary.",
  },
  {
    id: "valentine",
    label: "Valentine's Day",
    title: "You Have My Whole Heart",
    recipient: "Sophia",
    sender: "Ethan",
    songTitle: "Taylor Swift - Lover",
    songSrc: "/music/miguel-sure-thing.mp3",
    message:
      "Out of all the places in the world, beside you is my favorite.\nYou bring so much warmth, comfort, and quiet joy into my life.\nHappy Valentine's Day to my favorite person.",
  },
  {
    id: "long-distance",
    label: "Long Distance",
    title: "Miles Apart, Always Close",
    recipient: "Maya",
    sender: "Leo",
    songTitle: "Stephen Sanchez - Until I Found You",
    songSrc: "/music/miguel-sure-thing.mp3",
    message:
      "Distance means so little when someone means so much.\nCounting down every day until I get to hold your hand again.\nNever forget how deeply you are loved across every mile.",
  },
  {
    id: "birthday",
    label: "Birthday",
    title: "Happy Birthday, Sweetheart",
    recipient: "Elena",
    sender: "Carlos",
    songTitle: "Bruno Mars - Just The Way You Are",
    songSrc: "/music/miguel-sure-thing.mp3",
    message:
      "Wishing the happiest of birthdays to the kindest soul I know.\nMay this year bring you all the peace and happiness you give to others.\nI'm so lucky to celebrate you today and always.",
  },
];

const FAQ_ITEMS = [
  {
    q: "How does pricing work? Are there any subscriptions?",
    a: "Never. Every LovePage scrapbook, 3D flipbook, and Photo Booth strip is 100% free to customize, save, and share — just sign in with your account to keep your keepsakes saved forever.",
  },
  {
    q: "Can I preview a premium flipbook before unlocking?",
    a: "Yes. Every single template can be opened, flipped through, and inspected live before you pay. Unlocking enables photo uploads, in-place text editing, and publishing your permanent share link.",
  },
  {
    q: "How do I share the finished page with my partner?",
    a: "Click Publish & Share to generate a clean permanent URL (for example, lovepage.site/ten-things/your-slug) that you can send over iMessage, WhatsApp, or email — plus a private owner link so you can edit it anytime.",
  },
  {
    q: "Does it work smoothly on both mobile phones and desktops?",
    a: "Yes. Every 3D flipbook and scrapbook scales fluidly across iPhone, Android, tablets, and desktop screens with touch-swipe support, arrow-key navigation, and automatic image compression.",
  },
];

function TemplateStageThumb({ style }: { style: HomeTemplateCard["previewStyle"] }) {
  switch (style) {
    case "anniversary":
      return (
        <div className="relative w-full h-full bg-[#9a9d90] flex items-center justify-center p-4 overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_20%,rgba(255,255,255,0.18),transparent_55%),radial-gradient(ellipse_at_85%_85%,rgba(20,25,15,0.35),transparent_55%)]" />
          <div className="relative flex items-stretch w-[84%] max-w-[240px] aspect-[3/2] rounded-[4px] shadow-[0_14px_26px_rgba(20,16,12,0.45)] overflow-hidden">
            {/* Velvet Cover Left */}
            <div className="w-1/2 bg-gradient-to-br from-[#5c1420] via-[#4a0f18] to-[#2e070d] p-2.5 flex flex-col items-center justify-center text-center border-r border-black/35">
              <span className="font-handwriting text-[13px] text-[#f2e7d0] leading-none mb-1.5">
                1 year with you.
              </span>
              <div className="w-10 h-10 bg-[#d8d3c8] border border-white/80 shadow-xs mb-1.5" />
              <span className="text-[7px] tracking-[0.2em] text-[#e5c678]/85 font-mono">
                12/10/2026
              </span>
            </div>
            {/* Crumpled Paper Right */}
            <div className="w-1/2 bg-[#f5efe2] p-2.5 flex flex-col justify-between relative">
              <div className="bg-[#5c1420] text-[#f5efe2] text-[7px] font-bold tracking-widest px-1.5 py-0.5 text-center">
                ABOUT US
              </div>
              <div className="space-y-1 my-auto">
                <div className="h-1 bg-[#2b1f1a]/20 rounded-full w-full" />
                <div className="h-1 bg-[#2b1f1a]/20 rounded-full w-5/6" />
                <div className="h-1 bg-[#2b1f1a]/15 rounded-full w-4/6" />
              </div>
              <div className="h-6 bg-[#d6c9b4] border border-white shadow-2xs" />
            </div>
          </div>
        </div>
      );

    case "tenthings":
      return (
        <div className="relative w-full h-full bg-[#241916] flex items-center justify-center p-4 overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_40%,rgba(246,233,166,0.16),transparent_65%)]" />
          <div className="relative flex items-stretch w-[84%] max-w-[240px] aspect-[3/2] rounded-[4px] shadow-[0_14px_26px_rgba(0,0,0,0.55)] overflow-hidden">
            {/* Maroon Cover */}
            <div className="w-1/2 bg-gradient-to-br from-[#5e1015] to-[#3d0b0e] p-2.5 flex flex-col justify-between border-r border-black/40">
              <div className="flex items-baseline gap-1">
                <span className="text-lg font-extrabold text-[#f7efe0] leading-none">10</span>
                <span className="text-[7px] font-bold text-white/90 leading-tight">
                  Things I love
                </span>
              </div>
              <div className="flex items-center justify-center gap-1 my-1">
                <div className="w-6 h-6 rounded-full bg-[#d4d5dc] border border-white/60 -rotate-6" />
                <div className="w-6 h-6 rounded-full bg-[#c9cad2] border border-white/60 rotate-6 -ml-2" />
              </div>
              <div className="grid grid-cols-2 gap-0.5 text-[5.5px] text-[#f1e4d3]/80">
                <span>01. Your Smile</span>
                <span>06. Assurance</span>
                <span>02. Your Heart</span>
                <span>10. Simply You</span>
              </div>
            </div>
            {/* Butter Yellow Page */}
            <div className="w-1/2 bg-[#f6e9a6] p-2.5 flex flex-col justify-between text-[#8b1218]">
              <div className="flex justify-between items-center">
                <span className="text-[9px] font-extrabold">Simply You</span>
                <span className="text-[7px] font-bold opacity-75">#10</span>
              </div>
              <div className="space-y-1 my-auto">
                <div className="h-1 bg-[#8b1218]/25 rounded-full w-full" />
                <div className="h-1 bg-[#8b1218]/25 rounded-full w-11/12" />
                <div className="h-1 bg-[#8b1218]/20 rounded-full w-4/5" />
                <div className="h-1 bg-[#8b1218]/20 rounded-full w-3/4" />
              </div>
              <div className="text-[6.5px] font-semibold opacity-70">28 photo slots</div>
            </div>
          </div>
        </div>
      );

    case "flipbook":
      return (
        <div className="relative w-full h-full bg-[#f4efe7] flex items-center justify-center p-4 overflow-hidden">
          <div className="relative w-[86%] max-w-[244px] aspect-[3/2] rounded-[7px] bg-gradient-to-br from-[#6b3e2b] to-[#3f2014] p-2 shadow-[0_14px_26px_rgba(42,18,9,0.38)] flex">
            <div className="w-1/2 bg-[#2a1209] border-r border-black/40 p-2 flex flex-col justify-between rounded-l-[3px]">
              <span className="text-[7px] uppercase tracking-widest text-[#e6c26a] font-bold">
                Photobooth
              </span>
              <div className="grid grid-cols-2 gap-1 my-1">
                <div className="aspect-square bg-[#d7cbb8]/80 rounded-[1px]" />
                <div className="aspect-square bg-[#c5b69f]/80 rounded-[1px]" />
              </div>
              <span className="text-[6px] text-[#f4e9dc]/70">8 Open Spreads</span>
            </div>
            <div className="w-1/2 bg-[#f5eedc] p-2 flex flex-col justify-between rounded-r-[3px]">
              <span className="font-handwriting text-[11px] text-[#3a1f14] leading-none">
                Make a wish
              </span>
              <div className="grid grid-cols-3 gap-1">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="aspect-square bg-white p-0.5 shadow-2xs">
                    <div className="w-full h-full bg-[#e4d6c2]" />
                  </div>
                ))}
              </div>
              <span className="text-[6px] text-[#6a5446]">37 photo frames</span>
            </div>
          </div>
        </div>
      );

    case "lovestory":
      return (
        <div className="relative w-full h-full bg-[#24070b] flex items-center justify-center p-4 overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(201,162,74,0.18),transparent_60%)]" />
          <div className="relative flex items-center gap-2.5">
            <div className="w-[74px] h-[116px] rounded-[4px] bg-[#4a0f17] border border-[#c9a24a]/50 p-2 shadow-xl -rotate-3 flex flex-col justify-between">
              <span className="text-[6.5px] uppercase tracking-widest text-[#c9a24a] font-bold">
                Love Story
              </span>
              <div className="h-12 bg-[#f2e7d0]/90 p-1">
                <div className="w-full h-full bg-[#b99c7d]" />
              </div>
              <span className="text-[6px] text-[#f2e7d0]/75">Plaid &amp; Film</span>
            </div>
            <div className="w-[74px] h-[116px] rounded-[4px] bg-[#ecdfc2] border border-[#c9a24a]/40 p-2 shadow-xl rotate-3 flex flex-col justify-between text-[#3b2a1d]">
              <span className="font-handwriting text-[10px] text-[#4a0f17]">Our Mixtape</span>
              <div className="space-y-1">
                <div className="h-5 bg-[#2a1d17] rounded-[2px]" />
                <div className="h-1 bg-[#3b2a1d]/25 rounded-full" />
                <div className="h-1 bg-[#3b2a1d]/20 rounded-full w-3/4" />
              </div>
              <span className="text-[6px] opacity-70">12 Portrait Pages</span>
            </div>
          </div>
        </div>
      );

    case "album":
      return (
        <div className="relative w-full h-full bg-[#ece3d5] flex items-center justify-center p-4 overflow-hidden">
          <div className="w-[82%] max-w-[230px] aspect-[3/2] bg-[#faf6ef] rounded-[6px] border border-[#8aa67c]/50 shadow-[0_12px_22px_rgba(74,63,56,0.18)] p-2.5 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[7px] font-bold text-[#4a3f38]/75">
              <span>OUR FAMILY ALBUM</span>
              <span className="text-[#8aa67c]">9 PAGES</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 my-1">
              <div className="bg-white p-1 rounded-[2px] shadow-2xs -rotate-2">
                <div className="aspect-square bg-[#e9c46a]/45" />
              </div>
              <div className="bg-white p-1 rounded-[2px] shadow-2xs rotate-1">
                <div className="aspect-square bg-[#8aa67c]/40" />
              </div>
              <div className="bg-white p-1 rounded-[2px] shadow-2xs -rotate-1">
                <div className="aspect-square bg-[#f5d0c8]/65" />
              </div>
            </div>
            <div className="text-[7px] text-center font-semibold text-[#6b5d53]">
              Clothesline pegs &amp; scalloped borders
            </div>
          </div>
        </div>
      );

    case "adventure":
      return (
        <div className="relative w-full h-full bg-[#24395f] flex items-center justify-center p-4 overflow-hidden">
          <div className="w-[82%] max-w-[230px] aspect-[3/2] bg-[#d3b088] rounded-[4px] border-2 border-[#1d2742] shadow-[4px_4px_0_#1d2742] p-2.5 flex flex-col justify-between">
            <div className="flex items-center justify-center gap-0.5">
              {["O", "U", "R", " ", "T", "R", "I", "P"].map((ch, idx) =>
                ch === " " ? (
                  <span key={idx} className="w-1.5" />
                ) : (
                  <span
                    key={idx}
                    className="px-1 py-0.5 text-[7.5px] font-extrabold bg-[#fbf6ea] text-[#1d2742] border border-[#1d2742]"
                  >
                    {ch}
                  </span>
                )
              )}
            </div>
            <div className="grid grid-cols-3 gap-1.5 items-center">
              <div className="aspect-[4/3] bg-[#fbf6ea] border border-[#1d2742] -rotate-2" />
              <div className="aspect-square rounded-full bg-[#f7d56a] border border-[#1d2742]" />
              <div className="aspect-[4/3] bg-[#9cc9ee] rounded-t-full border border-[#1d2742] rotate-2" />
            </div>
            <div className="bg-[#f3ecda] border border-[#1d2742] px-1.5 py-0.5 text-[6.5px] font-mono font-bold text-[#1d2742] flex justify-between">
              <span>THE DAILY US</span>
              <span className="text-[#e5533d]">6 Shapes</span>
            </div>
          </div>
        </div>
      );

    case "spiral":
      return (
        <div className="relative w-full h-full bg-[#2f6b58] flex items-center justify-center p-4 overflow-hidden">
          <div className="w-[84%] max-w-[236px] aspect-[3/2] bg-[#fbfaf4] rounded-[4px] shadow-[0_12px_22px_rgba(12,38,30,0.35)] p-2.5 flex items-stretch relative">
            <div className="w-1/2 pr-2 border-r border-dashed border-[#c7bfb2] flex flex-col justify-between">
              <span className="text-[7px] font-bold text-[#2f6b58]">Hello, You</span>
              <div className="h-12 bg-[#efe4d0] rounded-[2px]" />
              <span className="text-[6px] text-[#7a6b60]">Washi tape desk</span>
            </div>
            <div className="w-1/2 pl-2 flex flex-col justify-between">
              <div className="h-12 bg-[#dceae4] rounded-[2px]" />
              <span className="text-[7px] font-bold text-[#cf493e]">18 Frames</span>
              <span className="text-[6px] text-[#7a6b60]">4 tab spreads</span>
            </div>
          </div>
        </div>
      );

    case "photobooth":
      return (
        <div className="relative w-full h-full bg-[#1a2436] flex items-center justify-center p-4 overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_40%,rgba(52,98,176,0.38),transparent_68%)]" />
          {/* Single Centered Denim Lace Photo Strip */}
          <div className="relative h-[86%] aspect-[9/16] rounded-[4px] bg-gradient-to-br from-[#2b5491] via-[#1f3f70] to-[#163059] border border-white/15 shadow-[0_16px_32px_rgba(0,0,0,0.48)] overflow-hidden flex items-center justify-center">
            <span className="absolute top-3 left-3 w-2 h-2 rounded-full bg-white/90" />
            <span className="absolute top-9 right-5 w-1.5 h-1.5 rounded-full bg-white/85" />
            <span className="absolute bottom-7 left-3.5 w-2 h-2 rounded-full bg-white/90" />
            <span className="absolute bottom-3 left-11 w-1.5 h-1.5 rounded-full bg-white/80" />
            <span className="absolute top-0 right-0 bottom-0 w-2.5 bg-white/95 border-l border-dashed border-[#214275]" />
            <div className="w-[46%] bg-gradient-to-b from-[#c6951e] to-[#a47610] p-1 flex flex-col gap-1 rotate-3 shadow-lg -ml-2">
              <div className="aspect-[4/5] bg-[#e8dccb]" />
              <div className="aspect-[4/5] bg-[#d8c4ad]" />
              <div className="aspect-[4/5] bg-[#e2d3bf]" />
              <div className="aspect-[4/5] bg-[#cbb59a]" />
            </div>
            <span className="absolute bottom-2.5 right-3.5 text-[6px] leading-tight text-white/90 font-serif text-left w-10">
              Cheers to memories.
            </span>
          </div>
        </div>
      );

    case "holidaycard":
      return (
        <div className="relative w-full h-full bg-[#efe5d5] flex items-center justify-center overflow-hidden">
          <ImageWithShimmer
            src="/holiday-cards/merry-christmas-preview.jpg"
            alt="Merry Christmas 3D Pop-Up Holiday Card"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent pointer-events-none" />
        </div>
      );

    case "polaroid":
    default:
      return (
        <div className="relative w-full h-full bg-[#efe5d5] flex items-center justify-center p-4 overflow-hidden">
          <div className="w-[84%] max-w-[236px] aspect-[3/2] bg-[#faf6ee] rounded-[4px] border border-[#d8c8b4] shadow-[0_12px_22px_rgba(80,52,36,0.16)] p-2.5 flex flex-col justify-between">
            <div className="grid grid-cols-3 gap-1.5">
              <div className="bg-white p-1 shadow-2xs -rotate-2">
                <div className="aspect-square bg-[#ebd8cd]" />
              </div>
              <div className="bg-white p-1 shadow-2xs rotate-2">
                <div className="aspect-square bg-[#e8dcc8]" />
              </div>
              <div className="bg-white p-1 shadow-2xs -rotate-1">
                <div className="aspect-square bg-[#dfcdc7]" />
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-dashed border-[#d8c8b4] pt-1.5 text-[7px] text-[#5c4a3e]">
              <span className="font-handwriting text-[10px] text-[#2b1f1a]">My Safe Place</span>
              <span className="font-mono text-[6.5px] text-[#cf493e]">6 Polaroids + Song</span>
            </div>
          </div>
        </div>
      );
  }
}

function ImageWithShimmer({
  src,
  alt,
  className = "",
  loading = "lazy",
}: {
  src: string;
  alt: string;
  className?: string;
  loading?: "lazy" | "eager";
}) {
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [src]);

  return (
    <div className="relative w-full h-full overflow-hidden">
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 lp-shimmer"
        />
      )}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading={loading}
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => setLoaded(true)}
        className={`${className} transition-opacity duration-300 ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}

export default function LandingPage() {
  const lastVisited = useLastVisitedTemplate();
  const router = useRouter();
  const unlockedMap = useUnlockedTemplatesMap();

  const [isChooserOpen, setIsChooserOpen] = useState(false);
  const [chooserInitialTab, setChooserInitialTab] = useState<"all" | "free" | "premium">("all");
  const [templateFilter, setTemplateFilter] = useState<"all" | "free" | "premium">("all");
  const [heroSlide, setHeroSlide] = useState<number>(0);
  const [navigatingHref, setNavigatingHref] = useState<string | null>(null);
  const [launchingStudio, setLaunchingStudio] = useState(false);

  // Restore saved Home filter & hero slide (URL ?filter= takes priority, then sessionStorage)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = readHomeState();
    const urlFilter = new URLSearchParams(window.location.search).get("filter");
    const resolvedFilter: "all" | "free" | "premium" =
      urlFilter === "free" || urlFilter === "premium" || urlFilter === "all"
        ? urlFilter
        : saved?.templateFilter ?? "all";

    if (resolvedFilter !== "all") {
      setTemplateFilter(resolvedFilter);
    }
    if (
      saved &&
      saved.heroSlide >= 0 &&
      saved.heroSlide < HERO_SHOWCASE.length
    ) {
      setHeroSlide(saved.heroSlide);
    }
  }, []);

  // Clear any card/CTA loading spinner when iOS Safari / Android Chrome restores via bfcache or gesture Back
  useEffect(() => {
    if (typeof window === "undefined") return;
    const clearLoading = () => {
      setNavigatingHref(null);
      setLaunchingStudio(false);
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") clearLoading();
    };
    window.addEventListener("pageshow", clearLoading);
    window.addEventListener("popstate", clearLoading);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pageshow", clearLoading);
      window.removeEventListener("popstate", clearLoading);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const currentHomeOrigin =
    templateFilter === "all" ? "/" : `/?filter=${templateFilter}`;

  const handleSelectFilter = useCallback(
    (next: "all" | "free" | "premium") => {
      setTemplateFilter(next);
      saveHomeState({ templateFilter: next });
      const search = next === "all" ? "" : `?filter=${next}`;
      recordBrowseOrigin("/", search, true);
      router.replace(search ? `/${search}` : "/", { scroll: false });
    },
    [router]
  );

  const handleSelectHeroSlide = useCallback((idx: number) => {
    setHeroSlide(idx);
    saveHomeState({ heroSlide: idx });
  }, []);

  // Smooth in-page section jump WITHOUT pushing #hash entries into browser history
  const scrollToSection = useCallback((sectionId: string) => {
    if (typeof window === "undefined") return;
    const el = document.getElementById(sectionId);
    if (!el) return;
    const reduced =
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      document.documentElement.getAttribute("data-reduce-motion") === "true";
    el.scrollIntoView({
      behavior: reduced ? "auto" : "smooth",
      block: "start",
    });
  }, []);

  // Quick Personalization Studio State
  const [partnerName, setPartnerName] = useState("Lina");
  const [yourName, setYourName] = useState("Miguel");
  const [selectedOccasion, setSelectedOccasion] = useState(OCCASIONS[0]);
  const [customTopic, setCustomTopic] = useState("To My Forever Partner");
  const [customMessage, setCustomMessage] = useState(OCCASIONS[0].message);
  const [selectedSong, setSelectedSong] = useState("Miguel - Sure Thing");
  const [isDemoPlaying, setIsDemoPlaying] = useState(false);
  const demoAudioRef = useRef<HTMLAudioElement>(null);

  useStopAudioOnLeave(demoAudioRef, () => setIsDemoPlaying(false));

  const toggleDemoAudio = async () => {
    const a = demoAudioRef.current;
    if (!a) return;
    if (isDemoPlaying) {
      a.pause();
      setIsDemoPlaying(false);
    } else {
      try {
        await a.play();
        setIsDemoPlaying(true);
      } catch {
        setIsDemoPlaying(false);
      }
    }
  };

  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const handleSelectOccasion = (occ: (typeof OCCASIONS)[0]) => {
    setSelectedOccasion(occ);
    setCustomTopic(occ.title);
    setCustomMessage(occ.message);
    setSelectedSong(occ.songTitle);
  };

  const handleLaunchCustomScrapbook = () => {
    setLaunchingStudio(true);
    const href = buildTemplateHref("/scrapbook", currentHomeOrigin, {
      to: partnerName.trim() || "Lina",
      from: yourName.trim() || "With Love",
      topic: customTopic.trim() || "To My Love",
      msg: customMessage.trim(),
      songTitle: selectedSong,
      songSrc: selectedOccasion.songSrc,
    });
    router.push(href);
  };

  const filteredTemplates = HOME_TEMPLATES.filter((t) =>
    templateFilter === "all" ? true : t.tier === templateFilter
  );

  const activeHero = HERO_SHOWCASE[heroSlide];
  const tplHref = (path: string) => buildTemplateHref(path, currentHomeOrigin);

  return (
    <div className="min-h-screen bg-[#faf6ef] text-[#2b1f1a] selection:bg-[#4a0f17]/15 selection:text-[#4a0f17] font-sans overflow-x-clip">
      {/* ─────────────────────────────────────────────────────────────
          1. NAVIGATION BAR
      ───────────────────────────────────────────────────────────── */}
      <Navbar
        onLaunchTemplate={(tier = "all") => {
          setChooserInitialTab(tier);
          setIsChooserOpen(true);
        }}
      />

      {/* ─────────────────────────────────────────────────────────────
          2. EDITORIAL SPLIT HERO
      ───────────────────────────────────────────────────────────── */}
      <section className="relative border-b border-[#e8dccb] bg-gradient-to-b from-[#faf6ef] via-[#f7f0e5] to-[#f3e9db]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 sm:pt-16 lg:pt-20 pb-12 sm:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-12 items-center">
            {/* Left Copy Column */}
            <div className="lg:col-span-6 text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/85 border border-[#e3d4c0] text-[11px] font-semibold tracking-wider uppercase text-[#5a483e] mb-4 sm:mb-6">
                <span className="h-1.5 w-1.5 rounded-full bg-[#cf493e] shrink-0" />
                <span className="sm:hidden">100% Free Digital Keepsakes</span>
                <span className="hidden sm:inline">100% Free · Books, Photo Booth &amp; 3D Holiday Cards</span>
              </div>

              <h1 className="text-[30px] xs:text-[34px] sm:text-5xl lg:text-[54px] font-extrabold tracking-[-0.03em] text-[#221712] leading-[1.09] mb-3.5 sm:mb-5">
                Turn your favorite memories into a timeless{" "}
                <span className="text-[#4a0f17]">digital keepsake.</span>
              </h1>

              <p className="text-[14px] sm:text-base lg:text-[17px] text-[#5e4d42] leading-relaxed max-w-xl mb-6 sm:mb-8">
                Create interactive 3D page-flipping photo books, vintage scrapbooks, and instant Photo Booth strips — completely free to customize, download, and share.
              </p>

              {/* ── MOBILE ONLY (< sm): Premium Thumb-Friendly Launcher (Zero hash pollution, tactile focus/active states) ── */}
              <div className="sm:hidden space-y-2.5 mb-6">
                <button
                  type="button"
                  onClick={() => scrollToSection("collection")}
                  className="group flex items-center justify-between gap-3.5 w-full p-4 rounded-2xl bg-[#4a0f17] hover:bg-[#5a141e] active:bg-[#3a0b11] text-[#f7efe0] border border-[#c9a24a]/40 shadow-[0_12px_28px_-10px_rgba(74,15,23,0.5)] transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a24a] focus-visible:ring-offset-2 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="h-11 w-11 rounded-xl bg-white/12 border border-white/15 flex items-center justify-center shrink-0">
                      <BookOpen className="h-5 w-5 text-[#e5c678]" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[15px] font-bold tracking-[-0.01em] text-[#fbf6ec] leading-tight">
                          Scrapbooks &amp; 3D Books
                        </span>
                        <span className="px-1.5 py-0.5 rounded-md bg-[#e5c678]/20 text-[#f3d999] text-[10px] font-bold leading-none">
                          8
                        </span>
                      </div>
                      <p className="text-[12px] text-[#e7d6c6]/85 leading-snug mt-0.5 truncate">
                        Interactive flipbooks &amp; love letters
                      </p>
                    </div>
                  </div>
                  <span className="h-8 w-8 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                    <ArrowRight className="h-4 w-4 text-[#e5c678]" />
                  </span>
                </button>

                <Link
                  href="/photo-booth"
                  className="group flex items-center justify-between gap-3.5 w-full p-4 rounded-2xl bg-[#fffdf9] active:bg-[#f7efe4] text-[#221712] border border-[#e3d2be] shadow-[0_8px_22px_-12px_rgba(43,31,26,0.22)] transition-all active:scale-[0.985]"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="h-11 w-11 rounded-xl bg-[#cf493e]/10 border border-[#cf493e]/15 flex items-center justify-center shrink-0">
                      <Camera className="h-5 w-5 text-[#cf493e]" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[15px] font-bold tracking-[-0.01em] text-[#221712] leading-tight">
                          Photo Booth Strips
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#cf493e]/12 text-[#cf493e] text-[10px] font-bold leading-none">
                          {PHOTO_BOOTH_TEMPLATES.length} Free
                        </span>
                      </div>
                      <p className="text-[12px] text-[#6d5a4e] leading-snug mt-0.5 truncate">
                        Vintage strips, collages &amp; PNG download
                      </p>
                    </div>
                  </div>
                  <span className="h-8 w-8 rounded-full bg-[#f4ece0] flex items-center justify-center shrink-0">
                    <ArrowRight className="h-4 w-4 text-[#4a0f17]" />
                  </span>
                </Link>

                <Link
                  href="/holiday-cards"
                  className="group flex items-center justify-between gap-3.5 w-full p-4 rounded-2xl bg-[#fffdf9] active:bg-[#f7efe4] text-[#221712] border border-[#e3d2be] shadow-[0_8px_22px_-12px_rgba(43,31,26,0.22)] transition-all active:scale-[0.985]"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="h-11 w-11 rounded-xl bg-[#c9a24a]/15 border border-[#c9a24a]/30 flex items-center justify-center shrink-0">
                      <Gift className="h-5 w-5 text-[#8a5d19]" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[15px] font-bold tracking-[-0.01em] text-[#221712] leading-tight">
                          3D Holiday Card
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#4a0f17]/10 text-[#4a0f17] text-[10px] font-bold leading-none">
                          {LIVE_HOLIDAY_CARD_TEMPLATES.length} of 3 Free
                        </span>
                      </div>
                      <p className="text-[12px] text-[#6d5a4e] leading-snug mt-0.5 truncate">
                        3D winter village, aurora pond &amp; music
                      </p>
                    </div>
                  </div>
                  <span className="h-8 w-8 rounded-full bg-[#f4ece0] flex items-center justify-center shrink-0">
                    <ArrowRight className="h-4 w-4 text-[#4a0f17]" />
                  </span>
                </Link>

                <div className="pt-1 flex items-center justify-between px-1">
                  <Link
                    href="/templates"
                    className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#5a483e] active:text-[#4a0f17] transition-colors"
                  >
                    <span>
                      Browse all {8 + PHOTO_BOOTH_TEMPLATES.length + LIVE_HOLIDAY_CARD_TEMPLATES.length} templates
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#cf493e]" />
                  </Link>
                  <span className="text-[11px] font-medium text-[#8a7668]">
                    Free · No credit card
                  </span>
                </div>
              </div>

              {/* ── DESKTOP / TABLET (>= sm): Clean Editorial Button Group ── */}
              <div className="hidden sm:flex flex-wrap flex-row items-center gap-2.5 mb-8">
                <button
                  type="button"
                  onClick={() => scrollToSection("collection")}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-full bg-[#4a0f17] hover:bg-[#5e1520] text-[#f7efe0] text-sm font-semibold border border-[#c9a24a]/45 shadow-[0_10px_24px_-8px_rgba(74,15,23,0.45)] transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a24a] focus-visible:ring-offset-2 cursor-pointer"
                >
                  <BookOpen className="h-4 w-4 text-[#e5c678] shrink-0" />
                  <span>Scrapbooks &amp; 3D Books</span>
                  <ArrowRight className="h-4 w-4 text-[#e5c678] shrink-0" />
                </button>

                <Link
                  href="/photo-booth"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-full bg-white hover:bg-[#fffdf9] text-[#2b1f1a] text-sm font-semibold border border-[#e3c8bc] hover:border-[#cf493e]/50 shadow-2xs transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#cf493e]/60 focus-visible:ring-offset-2"
                >
                  <Camera className="h-4 w-4 text-[#cf493e] shrink-0" />
                  <span>Photo Booth</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#cf493e]/12 text-[#cf493e] text-[11px] font-bold leading-none">
                    {PHOTO_BOOTH_TEMPLATES.length}
                  </span>
                </Link>

                <Link
                  href="/holiday-cards"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-full bg-white hover:bg-[#fffdf9] text-[#2b1f1a] text-sm font-semibold border border-[#e3d2be] hover:border-[#c9a24a] shadow-2xs transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a24a] focus-visible:ring-offset-2"
                >
                  <Gift className="h-4 w-4 text-[#8a5d19] shrink-0" />
                  <span>3D Holiday Card</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#4a0f17]/10 text-[#4a0f17] text-[11px] font-bold leading-none">
                    {LIVE_HOLIDAY_CARD_TEMPLATES.length}/3
                  </span>
                </Link>
              </div>

              {/* Quiet Trust Bar (Desktop/Tablet — mobile already has clean minimal footer line above) */}
              <div className="hidden sm:flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#6f5d51] font-medium pt-3 border-t border-[#e5d7c4]">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-emerald-700" />
                  100% free to create &amp; share
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-emerald-700" />
                  Zero subscriptions
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-emerald-700" />
                  Download PNG or share link
                </span>
              </div>
            </div>

            {/* Right Interactive Product Stage */}
            <div className="lg:col-span-6">
              <div className="rounded-3xl bg-[#fffdf9] border border-[#e3d4c0] shadow-[0_24px_60px_-24px_rgba(43,31,26,0.28)] overflow-hidden">
                {/* Stage Window */}
                <div className="relative aspect-[4/3] w-full overflow-hidden">
                  {activeHero.id === "velvet" && <TemplateStageThumb style="anniversary" />}
                  {activeHero.id === "tenthings" && <TemplateStageThumb style="tenthings" />}
                  {activeHero.id === "photobooth" && <TemplateStageThumb style="photobooth" />}
                  {activeHero.id === "holidaycard" && <TemplateStageThumb style="holidaycard" />}

                  {/* Floating Live Preview Pill */}
                  <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between pointer-events-none">
                    <span className="px-3 py-1 rounded-full bg-black/55 backdrop-blur-md text-[#f7efe0] text-[11px] font-semibold border border-white/15">
                      {activeHero.tag}
                    </span>
                    <Link
                      href={tplHref(activeHero.href)}
                      onClick={() => setNavigatingHref(activeHero.href)}
                      className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/92 hover:bg-white text-[#2b1f1a] text-[11px] font-bold shadow-sm transition-all active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a24a]"
                    >
                      {navigatingHref === activeHero.href ? (
                        <>
                          <Loader2 className="h-3 w-3 animate-spin text-[#4a0f17]" />
                          <span>Opening…</span>
                        </>
                      ) : (
                        <>
                          <span>Live Preview</span>
                          <ArrowRight className="h-3 w-3" />
                        </>
                      )}
                    </Link>
                  </div>
                </div>

                {/* Stage Switcher Bar */}
                <div className="p-4 bg-[#fffdf9] border-t border-[#ede1d2]">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <p className="text-xs text-[#6e5c50] font-medium truncate">
                      {activeHero.caption}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl bg-[#f4ece0] border border-[#e8dccb]">
                    {HERO_SHOWCASE.map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectHeroSlide(idx)}
                        className={`px-2.5 py-2 rounded-lg text-[11px] sm:text-xs font-semibold transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a24a] cursor-pointer truncate ${
                          heroSlide === idx
                            ? "bg-white text-[#2b1f1a] shadow-xs"
                            : "text-[#6e5c50] hover:text-[#2b1f1a]"
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          2B. QUICK-SCAN CATEGORY BAR (Smooth Jump — Zero #hash History Pollution)
      ───────────────────────────────────────────────────────────── */}
      <nav
        aria-label="Browse categories"
        className="bg-[#fffdf9]/90 border-b border-[#e8dccb] px-4 sm:px-6 py-2.5 sm:py-3"
      >
        <div
          className="max-w-6xl mx-auto flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden touch-pan-x"
          style={{ WebkitOverflowScrolling: "touch" }}
        >
          <span className="hidden sm:inline-block text-[11px] font-bold uppercase tracking-[0.14em] text-[#8a7668] mr-1 shrink-0">
            Jump to
          </span>
          <button
            type="button"
            onClick={() => scrollToSection("collection")}
            className="min-h-[40px] sm:min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#f5ede1] hover:bg-[#efe3d1] text-[#221712] text-xs font-semibold transition-all active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a24a] whitespace-nowrap shrink-0 touch-manipulation cursor-pointer"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#4a0f17]" />
            <span>Scrapbooks &amp; 3D Books</span>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white text-[#4a0f17]">
              8
            </span>
          </button>
          <button
            type="button"
            onClick={() => scrollToSection("photo-booth")}
            className="min-h-[40px] sm:min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#f5ede1] hover:bg-[#efe3d1] text-[#221712] text-xs font-semibold transition-all active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a24a] whitespace-nowrap shrink-0 touch-manipulation cursor-pointer"
          >
            <Camera className="h-3.5 w-3.5 text-[#cf493e]" />
            <span>Photo Booth Strips</span>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white text-[#cf493e]">
              {PHOTO_BOOTH_TEMPLATES.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => scrollToSection("holiday-cards")}
            className="min-h-[40px] sm:min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#f5ede1] hover:bg-[#efe3d1] text-[#221712] text-xs font-semibold transition-all active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a24a] whitespace-nowrap shrink-0 touch-manipulation cursor-pointer"
          >
            <Gift className="h-3.5 w-3.5 text-[#8a5d19]" />
            <span>3D Holiday Cards</span>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white text-[#4a0f17]">
              {LIVE_HOLIDAY_CARD_TEMPLATES.length}/3
            </span>
          </button>
          <button
            type="button"
            onClick={() => scrollToSection("studio")}
            className="min-h-[40px] sm:min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-transparent hover:bg-[#f5ede1] text-[#5a483e] hover:text-[#221712] text-xs font-semibold border border-[#e3d4c0] transition-all active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a24a] whitespace-nowrap shrink-0 touch-manipulation cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#8b4a3e]" />
            <span>Quick Love Note</span>
          </button>
        </div>
      </nav>

      {/* ─────────────────────────────────────────────────────────────
          3. UNIFIED TEMPLATE GALLERY & TRANSPARENT PRICING
      ───────────────────────────────────────────────────────────── */}
      <section id="collection" className="scroll-mt-20 sm:scroll-mt-24 py-16 sm:py-24 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto">
          {/* Header Row */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 sm:mb-12">
            <div className="max-w-xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8b4a3e] mb-2">
                Collection
              </p>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.025em] text-[#221712] mb-2.5">
                Scrapbooks &amp; 3D Flipbooks.
              </h2>
              <p className="text-sm sm:text-base text-[#624f43] leading-relaxed">
                Every format is 100% free — preview live, customize with your photos &amp; song, and share a permanent link.
              </p>
            </div>

            {/* Clean Segmented Filter (Persisted via sessionStorage + URL router.replace) */}
            <div className="w-full sm:w-auto grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 rounded-full bg-[#efe6d8] border border-[#e2d3be] self-start md:self-auto shrink-0">
              <button
                type="button"
                onClick={() => handleSelectFilter("all")}
                className={`py-2 sm:py-1.5 sm:px-3.5 rounded-full text-xs font-semibold text-center whitespace-nowrap transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a24a] cursor-pointer ${
                  templateFilter === "all"
                    ? "bg-[#221712] text-[#faf6ef] shadow-xs"
                    : "text-[#5e4d42] hover:text-[#221712]"
                }`}
              >
                All (8)
              </button>
              <button
                type="button"
                onClick={() => handleSelectFilter("free")}
                className={`py-2 sm:py-1.5 sm:px-3.5 rounded-full text-xs font-semibold text-center whitespace-nowrap transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a24a] cursor-pointer ${
                  templateFilter === "free"
                    ? "bg-emerald-800 text-white shadow-xs"
                    : "text-[#5e4d42] hover:text-emerald-800"
                }`}
              >
                Classic (2)
              </button>
              <button
                type="button"
                onClick={() => handleSelectFilter("premium")}
                className={`py-2 sm:py-1.5 sm:px-3.5 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a24a] cursor-pointer ${
                  templateFilter === "premium"
                    ? "bg-[#4a0f17] text-[#f7efe0] shadow-xs"
                    : "text-[#4a0f17] hover:bg-[#4a0f17]/10"
                }`}
              >
                <BookOpen className="h-3 w-3 text-[#c9a24a] shrink-0" />
                <span>3D Books (6)</span>
              </button>
              <button
                type="button"
                onClick={() => scrollToSection("photo-booth")}
                className="hidden sm:inline-flex px-3.5 py-1.5 rounded-full text-xs font-semibold items-center gap-1 text-[#cf493e] bg-white/80 hover:bg-white border border-[#cf493e]/20 transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#cf493e]/50 cursor-pointer"
              >
                <Camera className="h-3 w-3" />
                <span>Photo Booth ({PHOTO_BOOTH_TEMPLATES.length})</span>
              </button>
            </div>
          </div>

          {/* Mobile: Smooth Horizontal Snap Carousel (no messy vertical wall) | Tablet/Desktop: Editorial Grid */}
          <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 overflow-x-auto sm:overflow-visible snap-x snap-mandatory pb-3 sm:pb-0 -mx-4 px-4 sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {filteredTemplates.map((tpl) => {
              const isOwned =
                PAYMENTS_ENABLED && tpl.tier === "premium" && Boolean(unlockedMap[tpl.id]);
              const showFree = !PAYMENTS_ENABLED || tpl.tier === "free";
              const isLastViewed = lastVisited === tpl.href;
              const isOpening = navigatingHref === tpl.href;
              return (
              <Link
                key={tpl.id}
                href={tplHref(tpl.href)}
                onClick={() => setNavigatingHref(tpl.href)}
                data-template-key={tpl.href}
                className={`group w-[80vw] max-w-[300px] shrink-0 snap-center sm:w-auto sm:max-w-none sm:shrink rounded-2xl bg-[#fffdf9] border hover:-translate-y-0.5 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a24a] focus-visible:ring-offset-2 transition-all flex flex-col overflow-hidden ${
                  isLastViewed
                    ? "border-[#4a0f17]/55 ring-2 ring-[#4a0f17]/20 shadow-[0_14px_34px_-14px_rgba(74,15,23,0.3)]"
                    : "border-[#e5d7c4] hover:border-[#cbb699] shadow-[0_8px_24px_-16px_rgba(43,31,26,0.22)] hover:shadow-[0_18px_36px_-18px_rgba(43,31,26,0.32)]"
                }`}
              >
                {/* Authentic Material Stage Preview */}
                <div className="relative aspect-[16/11] w-full overflow-hidden border-b border-[#ede1d2]">
                  <TemplateStageThumb style={tpl.previewStyle} />
                  {isLastViewed && (
                    <span className="absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#4a0f17] text-[#f7efe0] text-[10px] font-bold shadow-sm">
                      <History className="h-2.5 w-2.5 text-[#e5c678]" />
                      <span>Last viewed</span>
                    </span>
                  )}
                </div>

                {/* Clean Uniform Card Body */}
                <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[11px] font-mono text-[#8a7668]">
                        {tpl.vol} · {tpl.pages}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${
                          showFree || isOwned
                            ? "bg-emerald-700/10 text-emerald-800"
                            : "bg-[#4a0f17]/8 text-[#4a0f17]"
                        }`}
                      >
                        {isOwned ? (
                          <>
                            <Check className="h-3 w-3" />
                            <span>Owned</span>
                          </>
                        ) : showFree ? (
                          "Free"
                        ) : (
                          tpl.price
                        )}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-[#221712] group-hover:text-[#4a0f17] transition-colors mb-1.5">
                      {tpl.name}
                    </h3>
                    <p className="text-xs text-[#6a584c] leading-relaxed line-clamp-3 mb-4">
                      {tpl.subtitle}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#f0e6d8] flex items-center justify-between text-xs font-semibold">
                    <span className="text-[#8a7668] font-normal">{tpl.photos}</span>
                    <span
                      className={`inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform ${
                        isOwned ? "text-emerald-700" : "text-[#4a0f17]"
                      }`}
                    >
                      {isOpening ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Opening…</span>
                        </>
                      ) : (
                        <>
                          <span>
                            {isOwned
                              ? "Use Template"
                              : showFree
                                ? "Create Free"
                                : "Preview"}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </>
                      )}
                    </span>
                  </div>
                </div>
              </Link>
              );
            })}
          </div>

          {/* Mobile Swipe Hint + Full Gallery Link */}
          <div className="mt-3 sm:hidden flex items-center justify-between text-[11px] font-semibold text-[#7d6a5d] px-1">
            <span>Swipe left or right to browse →</span>
            <Link href="/templates" className="text-[#4a0f17] underline underline-offset-2">
              View all ({filteredTemplates.length})
            </Link>
          </div>

          {/* Free Access Summary Bar */}
          {PAYMENTS_ENABLED ? (
          <div className="mt-8 px-5 py-4 rounded-2xl bg-[#fffdf9] border border-[#e5d7c4] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#5e4d42]">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1.5">
              <span className="font-bold text-[#221712] uppercase tracking-wider text-[11px]">
                One-Time Pricing
              </span>
              <span>Free: Vol. 01, 02 &amp; {PHOTO_BOOTH_TEMPLATES.length} Photo Booth Strips</span>
              <span className="text-[#cbb699]">•</span>
              <span>$4.99: Vol. 03 &amp; 04</span>
              <span className="text-[#cbb699]">•</span>
              <span>$5.99: Love Story</span>
              <span className="text-[#cbb699]">•</span>
              <span>$6.00: 10 Things</span>
              <span className="text-[#cbb699]">•</span>
              <span>$7.99: Velvet Book</span>
              <span className="text-[#cbb699]">•</span>
              <span>$9.99: Love Flipbook</span>
            </div>
            <Link
              href="/templates"
              className="font-semibold text-[#4a0f17] hover:text-[#cf493e] inline-flex items-center gap-1 shrink-0 transition-colors"
            >
              <span>Full comparison</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          ) : (
          <div className="mt-8 px-5 py-4 rounded-2xl bg-[#fffdf9] border border-[#e5d7c4] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#5e4d42]">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1">
              <span className="font-bold text-emerald-800 uppercase tracking-wider text-[11px]">
                100% Free
              </span>
              <span>
                All 8 scrapbooks, 3D flipbooks &amp; {PHOTO_BOOTH_TEMPLATES.length} Photo Booth strips are free to create, save, and share.
              </span>
            </div>
            <Link
              href="/templates"
              className="font-semibold text-[#4a0f17] hover:text-[#cf493e] inline-flex items-center gap-1 shrink-0 transition-colors"
            >
              <span>Explore all templates</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          )}
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          3B. PHOTO BOOTH COLLECTION (10 Free Vintage Strips & Collages)
      ───────────────────────────────────────────────────────────── */}
      <section
        id="photo-booth"
        className="scroll-mt-20 sm:scroll-mt-24 pb-16 sm:pb-24 px-4 sm:px-6"
      >
        <div className="max-w-6xl mx-auto">
          {/* Header Row */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-8 sm:mb-10">
            <div className="max-w-xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8b4a3e] mb-2 inline-flex items-center gap-1.5">
                <Camera className="h-3.5 w-3.5" />
                <span>Photo Booth Collection · {PHOTO_BOOTH_TEMPLATES.length} Strips</span>
              </p>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.025em] text-[#221712] mb-2.5">
                {PHOTO_BOOTH_TEMPLATES.length} vintage photostrips &amp; collages, 100% free.
              </h2>
              <p className="text-sm sm:text-base text-[#624f43] leading-relaxed">
                Drop in your photos, edit captions, add a song, and download a crisp PNG or share a keepsake link instantly.
              </p>
            </div>

            <Link
              href="/photo-booth"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#221712] hover:bg-[#3a281f] text-[#faf6ef] text-xs font-semibold shadow-sm transition-colors self-start md:self-auto shrink-0"
            >
              <span>Open Full Photo Booth</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {/* Mobile: Horizontal Snap Carousel | Desktop: 3-Column Editorial Grid */}
          <ScrollReveal>
          <div className={`${photoBoothFontVars} flex sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 overflow-x-auto sm:overflow-visible snap-x snap-mandatory pb-3 sm:pb-0 -mx-4 px-4 sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}>
            {PHOTO_BOOTH_TEMPLATES.map((tpl) => {
              const templateKey = `/photo-booth/${tpl.id}`;
              const isLastViewed = lastVisited === templateKey;
              const isOpening = navigatingHref === templateKey;
              return (
                <Link
                  key={tpl.id}
                  href={tplHref(templateKey)}
                  onClick={() => setNavigatingHref(templateKey)}
                  data-template-key={templateKey}
                  className={`group w-[78vw] max-w-[290px] shrink-0 snap-center sm:w-auto sm:max-w-none sm:shrink rounded-2xl bg-[#fffdf9] border hover:-translate-y-0.5 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a24a] focus-visible:ring-offset-2 transition-all flex flex-col overflow-hidden ${
                    isLastViewed
                      ? "border-[#4a0f17]/55 ring-2 ring-[#4a0f17]/20 shadow-[0_14px_34px_-14px_rgba(74,15,23,0.3)]"
                      : "border-[#e5d7c4] hover:border-[#cbb699] shadow-[0_8px_24px_-16px_rgba(43,31,26,0.22)] hover:shadow-[0_18px_36px_-18px_rgba(43,31,26,0.32)]"
                  }`}
                >
                  {/* Real Pixel-Accurate Photo Booth Strip Preview with Proportional Shimmer */}
                  <div
                    className="relative h-[288px] sm:h-[312px] w-full overflow-hidden border-b border-[#ede1d2] flex items-center justify-center px-4 py-5"
                    style={{ backgroundColor: tpl.cardBg }}
                  >
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        background:
                          "radial-gradient(circle at 30% 20%, rgba(255,255,255,0.12), transparent 60%), radial-gradient(circle at 80% 85%, rgba(0,0,0,0.22), transparent 65%)",
                      }}
                    />

                    <div
                      className="relative z-10 w-full pointer-events-none transition-transform duration-300 group-hover:scale-[1.02]"
                      aria-hidden="true"
                    >
                      <ScaledFrame
                        width={tpl.width}
                        height={tpl.height}
                        maxScale={0.54}
                        maxHeight={268}
                        lazyMount
                      >
                        <PhotoStripTemplate
                          template={tpl}
                          state={getDefaultPhotoBoothState(tpl)}
                        />
                      </ScaledFrame>
                    </div>

                    <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1.5">
                      <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-white/92 text-[#221712] shadow-xs">
                        Vol. {tpl.vol}
                      </span>
                      {isLastViewed && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#4a0f17] text-[#f7efe0] text-[10px] font-bold shadow-sm">
                          <History className="h-2.5 w-2.5 text-[#e5c678]" />
                          <span>Last viewed</span>
                        </span>
                      )}
                    </div>
                    <span className="absolute top-2.5 right-2.5 z-10 text-[10px] font-mono px-2 py-0.5 rounded-full bg-black/45 text-[#faf6ef] backdrop-blur-xs">
                      {tpl.ratio}
                    </span>
                  </div>

                  {/* Uniform Card Body */}
                  <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-[11px] font-mono text-[#8a7668]">
                          Photo Booth · Vol. {tpl.vol}
                        </span>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-700/10 text-emerald-800">
                          Free
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-[#221712] group-hover:text-[#4a0f17] transition-colors mb-1">
                        {tpl.name}
                      </h3>
                      <p className="text-xs text-[#6a584c] leading-relaxed line-clamp-2 mb-3.5">
                        {tpl.tagline}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[#f0e6d8] flex items-center justify-between text-xs font-semibold">
                      <span className="text-[#8a7668] font-normal">
                        {tpl.photoCount} Photos · PNG &amp; Link
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#4a0f17] group-hover:translate-x-0.5 transition-transform">
                        {isOpening ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Opening…</span>
                          </>
                        ) : (
                          <>
                            <span>{isLastViewed ? "Open again" : "Customize"}</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </>
                        )}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
          </ScrollReveal>

          {/* Mobile Swipe Hint */}
          <div className="mt-3 sm:hidden flex items-center justify-between text-[11px] font-semibold text-[#7d6a5d] px-1">
            <span>Swipe to browse all {PHOTO_BOOTH_TEMPLATES.length} strips →</span>
            <Link href="/photo-booth" className="text-[#4a0f17] underline underline-offset-2">
              Open Booth ({PHOTO_BOOTH_TEMPLATES.length})
            </Link>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          3C. 3D HOLIDAY CARD COLLECTION (Dedicated Category · Vol. 01 of 3)
      ───────────────────────────────────────────────────────────── */}
      <section id="holiday-cards" className="scroll-mt-20 sm:scroll-mt-24 pb-16 sm:pb-24 px-4 sm:px-6">
        <ScrollReveal className="max-w-6xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-8 sm:mb-10">
            <div className="max-w-xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#4a0f17] mb-2 inline-flex items-center gap-1.5">
                <Gift className="h-3.5 w-3.5 text-[#cf493e]" />
                <span>3D Holiday Card · {LIVE_HOLIDAY_CARD_TEMPLATES.length} of 3 Live</span>
              </p>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.025em] text-[#221712] mb-2.5">
                Interactive 3D pop-up holiday cards.
              </h2>
              <p className="text-sm sm:text-base text-[#624f43] leading-relaxed">
                A brand-new category of die-cut 3D cards resting on a cozy mantel at night — write your note, attach a Polaroid photo, and share a link that pops open in 3D.
              </p>
            </div>

            <Link
              href="/holiday-cards"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#4a0f17] hover:bg-[#5e1520] text-[#f7efe0] text-xs font-semibold border border-[#c9a24a]/45 shadow-sm transition-colors self-start md:self-auto shrink-0"
            >
              <span>Explore 3D Holiday Cards</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#e5c678]" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
            {HOLIDAY_CARD_TEMPLATES.map((tpl) => {
              const templateKey = `/holiday-cards/${tpl.id}`;
              const isLastViewed = lastVisited === templateKey;
              const isOpening = navigatingHref === templateKey;
              return tpl.ready ? (
                <Link
                  key={tpl.id}
                  href={tplHref(templateKey)}
                  onClick={() => setNavigatingHref(templateKey)}
                  data-template-key={templateKey}
                  className={`group rounded-2xl bg-[#fffdf9] text-[#221712] border hover:-translate-y-0.5 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a24a] focus-visible:ring-offset-2 transition-all flex flex-col overflow-hidden ${
                    isLastViewed
                      ? "border-[#4a0f17]/55 ring-2 ring-[#4a0f17]/20 shadow-[0_14px_34px_-14px_rgba(74,15,23,0.3)]"
                      : "border-[#e5d7c4] hover:border-[#c9a24a] shadow-[0_12px_30px_-18px_rgba(43,31,26,0.22)] hover:shadow-[0_18px_36px_-18px_rgba(43,31,26,0.3)]"
                  }`}
                >
                  <div className="relative aspect-[16/11] w-full overflow-hidden border-b border-[#ede1d2] bg-[#efe5d5]">
                    {tpl.previewImage && (
                      <ImageWithShimmer
                        src={tpl.previewImage}
                        alt={tpl.name}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                      />
                    )}
                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#fffdf9]/92 text-[#4a0f17] border border-[#e5d7c4] text-[10px] font-bold uppercase tracking-wider backdrop-blur-xs">
                        Vol. {tpl.vol} of {tpl.totalVols}
                      </span>
                      {isLastViewed && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#4a0f17] text-[#f7efe0] text-[10px] font-bold shadow-sm">
                          <History className="h-2.5 w-2.5 text-[#e5c678]" />
                          <span>Last viewed</span>
                        </span>
                      )}
                    </div>
                    <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-[#cf493e] text-white text-[10px] font-bold uppercase">
                      Free
                    </span>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="text-base font-bold text-[#221712] group-hover:text-[#4a0f17] transition-colors mb-1">
                        {tpl.name}
                      </h3>
                      <p className="text-xs text-[#6a584c] leading-relaxed line-clamp-2 mb-4">
                        {tpl.tagline}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-[#f0e6d8] flex items-center justify-between text-xs font-semibold">
                      <span className="text-[#8a7668] font-normal">3D WebGL · Photo, Note &amp; Song</span>
                      <span className="inline-flex items-center gap-1 text-[#cf493e] group-hover:translate-x-0.5 transition-transform">
                        {isOpening ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Opening…</span>
                          </>
                        ) : (
                          <>
                            <span>{isLastViewed ? "Open again" : "Customize"}</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </>
                        )}
                      </span>
                    </div>
                  </div>
                </Link>
              ) : (
                <div
                  key={tpl.id}
                  className="rounded-2xl bg-[#fffdf9] border border-dashed border-[#dac9b4] flex flex-col overflow-hidden opacity-90"
                >
                  <div
                    className="relative aspect-[16/11] w-full overflow-hidden border-b border-[#ede1d2] flex flex-col items-center justify-center p-5 text-center"
                    style={{ backgroundColor: tpl.accentBg }}
                  >
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-black/45 text-[#f0d894] text-[10px] font-bold uppercase tracking-wider">
                      Vol. {tpl.vol} of {tpl.totalVols}
                    </span>
                    <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 text-[#f4efe6] text-[10px] font-semibold">
                      <Clock className="h-3 w-3" />
                      <span>Coming Soon</span>
                    </span>
                    <Sparkles className="h-6 w-6 text-[#f0d894] mb-2" />
                    <p className="text-sm font-bold text-[#f4efe6]">{tpl.name}</p>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="text-base font-bold text-[#221712] mb-1">
                        {tpl.name}
                      </h3>
                      <p className="text-xs text-[#6a584c] leading-relaxed line-clamp-2 mb-4">
                        {tpl.tagline}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-[#f0e6d8] flex items-center justify-between text-xs font-semibold text-[#8a7668]">
                      <span>Vol. {tpl.vol} · In Studio</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#efe6d8] text-[#6e5c50] text-[10px]">
                        Coming Soon
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </ScrollReveal>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          4. HOW IT WORKS (Minimal 3-Step Editorial Strip)
      ───────────────────────────────────────────────────────────── */}
      <section
        id="how-it-works"
        className="py-16 sm:py-22 px-4 sm:px-6 bg-[#fffdf9] border-y border-[#e8dccb]"
      >
        <div className="max-w-6xl mx-auto">
          <div className="max-w-xl mb-10 sm:mb-12">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8b4a3e] mb-2">
              How It Works
            </p>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.025em] text-[#221712]">
              From camera roll to keepsake in three steps.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                num: "01",
                icon: BookOpen,
                title: "Choose your format",
                desc: "Pick from scrapbooks, 3D flipbooks, or Photo Booth strips — preview every template live before creating.",
              },
              {
                num: "02",
                icon: SlidersHorizontal,
                title: "Personalize every detail",
                desc: "Upload photos in one batch, edit captions and love letters directly on the page, and set your song.",
              },
              {
                num: "03",
                icon: Link2,
                title: "Publish & share forever",
                desc: "Receive a permanent share link for your partner plus a private edit link whenever you want to update it.",
              },
            ].map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className="p-6 sm:p-7 rounded-2xl bg-[#faf6ef] border border-[#e5d7c4] flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between mb-6">
                    <span className="font-mono text-xs font-bold text-[#8b4a3e] bg-[#4a0f17]/8 px-2.5 py-1 rounded-full">
                      {step.num}
                    </span>
                    <Icon className="h-4 w-4 text-[#7d6a5d]" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-[#221712] mb-2">{step.title}</h3>
                    <p className="text-xs sm:text-sm text-[#624f43] leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          5. QUICK PERSONALIZE STUDIO (Free Polaroid Starter)
      ───────────────────────────────────────────────────────────── */}
      <section id="studio" className="scroll-mt-20 sm:scroll-mt-24 py-16 sm:py-24 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto">
          <div className="max-w-xl mb-10 sm:mb-12">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8b4a3e] mb-2">
              Instant Free Starter
            </p>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.025em] text-[#221712] mb-2.5">
              Draft your love note right here.
            </h2>
            <p className="text-sm sm:text-base text-[#624f43] leading-relaxed">
              Pre-fill your names, occasion, and message — then launch directly into the free Polaroid Scrapbook editor.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Form */}
            <div className="lg:col-span-7 p-6 sm:p-8 rounded-2xl bg-[#fffdf9] border border-[#e5d7c4] shadow-2xs space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#5a483e] mb-1.5">
                    Recipient&apos;s Name
                  </label>
                  <input
                    type="text"
                    value={partnerName}
                    onChange={(e) => setPartnerName(e.target.value)}
                    placeholder="e.g. Lina"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#dfd0bc] bg-[#faf6ef]/60 text-[#221712] text-base sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#4a0f17]/20 focus:border-[#4a0f17]/40"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5a483e] mb-1.5">
                    Your Name
                  </label>
                  <input
                    type="text"
                    value={yourName}
                    onChange={(e) => setYourName(e.target.value)}
                    placeholder="e.g. Miguel"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#dfd0bc] bg-[#faf6ef]/60 text-[#221712] text-base sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#4a0f17]/20 focus:border-[#4a0f17]/40"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5a483e] mb-1.5">
                  Occasion Preset
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {OCCASIONS.map((occ) => {
                    const active = selectedOccasion.id === occ.id;
                    return (
                      <button
                        key={occ.id}
                        type="button"
                        onClick={() => handleSelectOccasion(occ)}
                        className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                          active
                            ? "bg-[#4a0f17] text-[#f7efe0] border-[#4a0f17]"
                            : "bg-[#faf6ef] text-[#5a483e] border-[#e2d3be] hover:border-[#cbb699]"
                        }`}
                      >
                        {occ.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5a483e] mb-1.5">
                  Letter Heading &amp; Message
                </label>
                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={customTopic}
                    onChange={(e) => setCustomTopic(e.target.value)}
                    placeholder="To My Forever Partner"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#dfd0bc] bg-[#faf6ef]/60 text-[#221712] text-base sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#4a0f17]/20 focus:border-[#4a0f17]/40"
                  />
                  <textarea
                    rows={4}
                    value={customMessage}
                    onChange={(e) => setCustomMessage(e.target.value)}
                    placeholder="Write your personal note..."
                    className="w-full px-3.5 py-3 rounded-xl border border-[#dfd0bc] bg-[#faf6ef]/60 text-[#2b1f1a] text-base sm:text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#4a0f17]/20 focus:border-[#4a0f17]/40 resize-y"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5a483e] mb-1.5">
                  Couple Song Title
                </label>
                <div className="relative">
                  <Music className="h-4 w-4 text-[#8a7668] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={selectedSong}
                    onChange={(e) => setSelectedSong(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#dfd0bc] bg-[#faf6ef]/60 text-[#221712] text-base sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#4a0f17]/20 focus:border-[#4a0f17]/40"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleLaunchCustomScrapbook}
                disabled={launchingStudio}
                className="w-full py-3.5 px-6 rounded-full bg-[#4a0f17] hover:bg-[#5e1520] disabled:opacity-75 text-[#f7efe0] text-sm font-semibold border border-[#c9a24a]/45 shadow-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a24a] focus-visible:ring-offset-2 cursor-pointer"
              >
                {launchingStudio ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-[#e5c678]" />
                    <span>Launching Scrapbook Editor…</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 text-[#e5c678]" />
                    <span>Open in Free Scrapbook Editor</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>

            {/* Right Live Keepsake Card Preview */}
            <div className="lg:col-span-5 lg:sticky lg:top-24">
              <div className="p-6 sm:p-7 rounded-2xl bg-[#fbf6ec] border border-[#dfd0bc] shadow-[0_18px_40px_-22px_rgba(43,31,26,0.28)]">
                <div className="flex items-center justify-between pb-3.5 mb-5 border-b border-[#e6d8c5]">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-widest text-[#8a7668] block">
                      Live Draft Preview
                    </span>
                    <span className="font-handwriting text-2xl text-[#221712]">
                      For {partnerName || "Lina"}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-full bg-[#4a0f17]/8 text-[#4a0f17]">
                    VOL. 01 • FREE
                  </span>
                </div>

                <div className="p-5 rounded-xl bg-white border border-[#eadfd0] mb-4">
                  <h4 className="font-handwriting text-xl text-[#221712] mb-2">
                    {customTopic || "To My Love"}, {partnerName || "Lina"}
                  </h4>
                  <p className="text-xs sm:text-[13px] text-[#5c4a3e] leading-relaxed whitespace-pre-line line-clamp-5">
                    {customMessage || "I love you with all my heart."}
                  </p>
                  <p className="font-handwriting text-base text-right text-[#4a0f17] mt-3">
                    — {yourName || "Miguel"}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white border border-[#eadfd0]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={toggleDemoAudio}
                      aria-label={isDemoPlaying ? "Pause preview" : "Play preview"}
                      className="h-8 w-8 rounded-full bg-[#4a0f17] text-[#f7efe0] flex items-center justify-center shrink-0 cursor-pointer hover:bg-[#5e1520] transition-colors"
                    >
                      {isDemoPlaying ? (
                        <Pause className="h-3.5 w-3.5" />
                      ) : (
                        <Play className="h-3.5 w-3.5 translate-x-0.5" />
                      )}
                    </button>
                    <audio
                      ref={demoAudioRef}
                      src={selectedOccasion.songSrc}
                      preload="metadata"
                      onPlay={() => setIsDemoPlaying(true)}
                      onPause={() => setIsDemoPlaying(false)}
                      onEnded={() => setIsDemoPlaying(false)}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#221712] truncate">
                        {selectedSong}
                      </p>
                      <p className="text-[11px] text-[#8a7668]">
                        {isDemoPlaying ? "Preview active" : "Background soundtrack"}
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono text-[#8a7668] shrink-0">Full song</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          6. FAQ SECTION
      ───────────────────────────────────────────────────────────── */}
      <section
        id="faq"
        className="scroll-mt-20 sm:scroll-mt-24 py-16 sm:py-22 px-4 sm:px-6 bg-[#fffdf9] border-t border-[#e8dccb]"
      >
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-10 sm:mb-12">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8b4a3e] mb-2">
              Questions &amp; Answers
            </p>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.025em] text-[#221712]">
              Frequently asked questions
            </h2>
          </div>

          <div className="divide-y divide-[#e8dccb] border-y border-[#e8dccb]">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={idx} className="py-4">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full text-left flex items-center justify-between gap-4 font-semibold text-sm sm:text-base text-[#221712] hover:text-[#4a0f17] transition-colors cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 text-[#8a7668] transition-transform duration-200 shrink-0 ${
                        isOpen ? "rotate-180 text-[#4a0f17]" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-3 text-xs sm:text-sm text-[#624f43] leading-relaxed pr-6">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          7. CONTACT & FEEDBACK
      ───────────────────────────────────────────────────────────── */}
      <ContactFeedbackSection />

      {/* ─────────────────────────────────────────────────────────────
          8. REFINED CLOSING CTA STRIP
      ───────────────────────────────────────────────────────────── */}
      <section className="py-16 sm:py-20 px-4 sm:px-6 bg-[#2b1417] text-[#f7efe0]">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/8 border border-[#e5c678]/30 text-[#e5c678] text-[11px] font-semibold uppercase tracking-widest mb-4">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Ready in minutes • Keep forever</span>
          </div>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-[-0.025em] mb-4">
            Create something they&apos;ll open again and again.
          </h2>
          <p className="text-sm sm:text-base text-[#f7efe0]/75 max-w-xl mx-auto leading-relaxed mb-8">
            Start with a free scrapbook or preview our 3D velvet, leather, and heart-locket flipbooks live.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setChooserInitialTab("all");
                setIsChooserOpen(true);
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#e5c678] hover:bg-[#edd38e] text-[#2b1417] font-bold text-sm transition-all active:scale-98 cursor-pointer"
            >
              <span>Choose a Template</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <Link
              href="/templates"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-white/10 hover:bg-white/16 text-[#f7efe0] font-semibold text-sm border border-white/20 transition-all"
            >
              <span>Browse All Templates</span>
            </Link>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          9. FOOTER (Clean Editorial Multi-Column, matching Navbar)
      ───────────────────────────────────────────────────────────── */}
      <footer className="relative z-10 border-t border-[#e5d7c4] bg-[#faf4ea] text-[#5a483e]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 sm:pt-16 pb-8">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-12 gap-8 lg:gap-10">
            {/* Brand Column */}
            <div className="col-span-2 sm:col-span-4 lg:col-span-4 space-y-3.5">
              <Link
                href="/"
                className="inline-flex items-baseline select-none group"
                aria-label="LovePage Home"
              >
                <span className="text-2xl font-black tracking-[-0.045em] text-[#2b1f1a] leading-none group-hover:text-[#4a0f17] transition-colors">
                  lovepage
                </span>
                <span className="text-[26px] font-black text-[#cf493e] leading-none">
                  .
                </span>
              </Link>
              <p className="text-xs sm:text-[13px] text-[#6e5c50] leading-relaxed max-w-xs">
                Handcrafted vintage digital scrapbooks &amp; 3D keepsake flipbooks made to celebrate your favorite person. One-time pricing, zero subscriptions.
              </p>
              <a
                href="mailto:support@lovepage.site"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4a0f17] hover:text-[#cf493e] transition-colors"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>support@lovepage.site</span>
              </a>
            </div>

            {/* Explore Column */}
            <div className="col-span-1 sm:col-span-1 lg:col-span-2">
              <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#2b1f1a] mb-3.5">
                Explore
              </h3>
              <ul className="space-y-2.5 text-xs sm:text-[13px] font-medium">
                <li>
                  <Link href="/templates" className="hover:text-[#4a0f17] transition-colors">
                    All Templates (8)
                  </Link>
                </li>
                <li>
                  <Link href="/photo-booth" className="hover:text-[#4a0f17] transition-colors">
                    Photo Booth ({PHOTO_BOOTH_TEMPLATES.length})
                  </Link>
                </li>
                <li>
                  <Link href="/holiday-cards" className="hover:text-[#4a0f17] transition-colors">
                    3D Holiday Card ({LIVE_HOLIDAY_CARD_TEMPLATES.length}/3 Live)
                  </Link>
                </li>
                <li>
                  <Link href="/drafts" className="hover:text-[#4a0f17] transition-colors">
                    My Saved Drafts
                  </Link>
                </li>
                <li>
                  <Link href="/#collection" className="hover:text-[#4a0f17] transition-colors">
                    Collection
                  </Link>
                </li>
                <li>
                  <Link href="/#how-it-works" className="hover:text-[#4a0f17] transition-colors">
                    How It Works
                  </Link>
                </li>
                <li>
                  <Link href="/#faq" className="hover:text-[#4a0f17] transition-colors">
                    FAQ
                  </Link>
                </li>
                <li>
                  <Link href="/#contact" className="hover:text-[#4a0f17] transition-colors">
                    Contact
                  </Link>
                </li>
              </ul>
            </div>

            {/* Scrapbooks Column */}
            <div className="col-span-1 sm:col-span-1 lg:col-span-3">
              <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#2b1f1a] mb-3.5">
                Scrapbooks
              </h3>
              <ul className="space-y-2.5 text-xs sm:text-[13px] font-medium">
                <li>
                  <Link
                    href="/scrapbook"
                    className="hover:text-[#4a0f17] transition-colors flex items-center justify-between gap-2 max-w-[210px]"
                  >
                    <span>Polaroid Scrapbook</span>
                    <span className="text-[10px] font-bold text-emerald-800 bg-emerald-700/10 px-1.5 py-0.5 rounded-full">
                      Free
                    </span>
                  </Link>
                </li>
                <li>
                  <Link
                    href="/book"
                    className="hover:text-[#4a0f17] transition-colors flex items-center justify-between gap-2 max-w-[210px]"
                  >
                    <span>Our Little Book</span>
                    <span className="text-[10px] font-bold text-emerald-800 bg-emerald-700/10 px-1.5 py-0.5 rounded-full">
                      Free
                    </span>
                  </Link>
                </li>
                <li>
                  <Link
                    href="/adventure"
                    className="hover:text-[#4a0f17] transition-colors flex items-center justify-between gap-2 max-w-[210px]"
                  >
                    <span>Our Little Adventure</span>
                    <span className="text-[10px] font-semibold text-[#7d6a5d]">$4.99</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href="/album"
                    className="hover:text-[#4a0f17] transition-colors flex items-center justify-between gap-2 max-w-[210px]"
                  >
                    <span>Scrapbook Album</span>
                    <span className="text-[10px] font-semibold text-[#7d6a5d]">$4.99</span>
                  </Link>
                </li>
              </ul>
            </div>

            {/* 3D Flipbooks Column */}
            <div className="col-span-2 sm:col-span-2 lg:col-span-3">
              <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#2b1f1a] mb-3.5">
                3D Flipbooks
              </h3>
              <ul className="space-y-2.5 text-xs sm:text-[13px] font-medium">
                <li>
                  <Link
                    href="/love-story"
                    className="hover:text-[#4a0f17] transition-colors flex items-center justify-between gap-2 max-w-[230px]"
                  >
                    <span>Love Story (12p)</span>
                    <span className="text-[10px] font-semibold text-[#7d6a5d]">$5.99</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href="/ten-things"
                    className="hover:text-[#4a0f17] transition-colors flex items-center justify-between gap-2 max-w-[230px]"
                  >
                    <span>10 Things I Love About You</span>
                    <span className="text-[10px] font-semibold text-[#7d6a5d]">$6.00</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href="/anniversary"
                    className="hover:text-[#4a0f17] transition-colors flex items-center justify-between gap-2 max-w-[230px]"
                  >
                    <span>1 Year With You (Velvet)</span>
                    <span className="text-[10px] font-semibold text-[#7d6a5d]">$7.99</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href="/flipbook"
                    className="hover:text-[#4a0f17] transition-colors flex items-center justify-between gap-2 max-w-[230px]"
                  >
                    <span>Love Flipbook (16p)</span>
                    <span className="text-[10px] font-semibold text-[#7d6a5d]">$9.99</span>
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          {/* ABA PayWay "We Accept" Payment Acceptance Bar (only when payments enabled) */}
          {PAYMENTS_ENABLED && (
          <div className="mt-10 pt-6 border-t border-[#e8dccb] flex flex-col sm:flex-row items-center justify-between gap-3">
            <PaymentAcceptanceBadges />
            <span className="text-[11px] font-semibold text-[#6e5c50]">
              Secured by <span className="font-bold text-[#005f87]">ABA PayWay</span>
            </span>
          </div>
          )}

          {/* Bottom Legal & Copyright Strip */}
          <div className="mt-5 pt-5 border-t border-[#e8dccb]/70 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#7e6d60]">
            <p className="text-center sm:text-left">
              © {new Date().getFullYear()} lovepage. Crafted with love by Vath.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 font-medium">
              <Link href="/terms" className="hover:text-[#2b1f1a] transition-colors">
                Terms of Service
              </Link>
              <Link href="/privacy" className="hover:text-[#2b1f1a] transition-colors">
                Privacy Policy
              </Link>
              <Link href="/refund" className="hover:text-[#2b1f1a] transition-colors">
                14-Day Refund Policy
              </Link>
              <a href="/#contact" className="hover:text-[#2b1f1a] transition-colors">
                Support
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* Template Chooser Modal Dialog */}
      <TemplateChooserModal
        isOpen={isChooserOpen}
        onClose={() => setIsChooserOpen(false)}
        initialTab={chooserInitialTab}
      />
    </div>
  );
}
