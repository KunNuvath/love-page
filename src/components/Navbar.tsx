"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Sparkles,
  Layers,
  Menu,
  X,
  ArrowRight,
  User as UserIcon,
  LogOut,
  ChevronDown,
  Crown,
  Camera,
  FolderHeart,
  Gift,
} from "lucide-react";
import { useAuth } from "@/src/context/AuthContext";
import { usePreferences } from "@/src/context/PreferencesContext";
import { PHOTO_BOOTH_TEMPLATES } from "@/src/lib/photo-booth";
import { LIVE_HOLIDAY_CARD_TEMPLATES } from "@/src/lib/holiday-card";

const PHOTO_BOOTH_COUNT = PHOTO_BOOTH_TEMPLATES.length;
const HOLIDAY_CARD_LIVE_COUNT = LIVE_HOLIDAY_CARD_TEMPLATES.length;

interface NavbarProps {
  onLaunchTemplate?: (tier?: "all" | "free" | "premium") => void;
}

export default function Navbar({ onLaunchTemplate }: NavbarProps) {
  const pathname = usePathname() || "/";
  const { user, profileDisplayName, openAuthModal, openProfileModal, signOut } = useAuth();
  const { preferences } = usePreferences();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const isTemplatesActive = pathname.startsWith("/templates");
  const isPhotoBoothActive = pathname.startsWith("/photo-booth");
  const isHolidayCardsActive = pathname.startsWith("/holiday-cards");
  const isDraftsActive = pathname.startsWith("/drafts");
  const displayLabel =
    profileDisplayName ||
    preferences.displayName.trim() ||
    user?.user_metadata?.name ||
    user?.email?.split("@")[0] ||
    "Member";
  const [isScrolled, setIsScrolled] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isCreateMenuOpen, setIsCreateMenuOpen] = useState(false);
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const createMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 12);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsMobileMenuOpen(false);
        setIsUserMenuOpen(false);
        setIsCreateMenuOpen(false);
        setConfirmingSignOut(false);
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false);
        setConfirmingSignOut(false);
      }
      if (createMenuRef.current && !createMenuRef.current.contains(e.target as Node)) {
        setIsCreateMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setIsMobileMenuOpen(false);
        setConfirmingSignOut(false);
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handleLaunchClick = (tier: "all" | "free" | "premium" = "all") => {
    setIsMobileMenuOpen(false);
    setIsCreateMenuOpen(false);
    onLaunchTemplate?.(tier);
  };

  return (
    <header
      className={`sticky top-0 z-40 w-full transition-all duration-200 ${
        isScrolled
          ? "bg-[#faf4ea]/92 backdrop-blur-xl border-b border-[#dfd0bc] shadow-[0_4px_20px_-8px_rgba(43,31,26,0.12)]"
          : "bg-[#faf4ea]/78 backdrop-blur-md border-b border-[#e8dccb]/70"
      }`}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* ── Left: Clean Text-Only Wordmark (Paddle-style) ───── */}
        <Link
          href="/"
          className="inline-flex items-baseline shrink-0 select-none group"
          aria-label="LovePage Home"
        >
          <span className="text-[22px] sm:text-2xl font-black tracking-[-0.045em] text-[#2b1f1a] leading-none group-hover:text-[#4a0f17] transition-colors">
            lovepage
          </span>
          <span className="text-[24px] sm:text-[26px] font-black text-[#cf493e] leading-none">
            .
          </span>
        </Link>

        {/* ── Center: Clean Editorial Navigation ───────────────── */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-0.5 lg:gap-1 px-1.5 py-1 rounded-full bg-white/60 border border-[#e5d7c4]/80"
        >
          <Link
            href="/templates"
            aria-current={isTemplatesActive ? "page" : undefined}
            className={`px-3 lg:px-3.5 py-1.5 rounded-full text-[13px] font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              isTemplatesActive
                ? "bg-white text-[#4a0f17] shadow-xs"
                : "text-[#3d2f27] hover:text-[#4a0f17] hover:bg-white"
            }`}
          >
            <span>Templates</span>
          </Link>

          <Link
            href="/photo-booth"
            aria-current={isPhotoBoothActive ? "page" : undefined}
            className={`px-3 lg:px-3.5 py-1.5 rounded-full text-[13px] font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              isPhotoBoothActive
                ? "bg-white text-[#cf493e] shadow-xs"
                : "text-[#3d2f27] hover:text-[#cf493e] hover:bg-white"
            }`}
          >
            <span>Photo Booth</span>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#cf493e]/10 text-[#cf493e] leading-none">
              {PHOTO_BOOTH_COUNT}
            </span>
          </Link>

          <Link
            href="/holiday-cards"
            aria-current={isHolidayCardsActive ? "page" : undefined}
            className={`px-3 lg:px-3.5 py-1.5 rounded-full text-[13px] font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              isHolidayCardsActive
                ? "bg-white text-[#4a0f17] shadow-xs"
                : "text-[#3d2f27] hover:text-[#4a0f17] hover:bg-white"
            }`}
          >
            <span>3D Holiday Card</span>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#c9a24a]/18 text-[#7a5216] leading-none">
              {HOLIDAY_CARD_LIVE_COUNT}/3
            </span>
          </Link>

          <Link
            href="/#collection"
            onClick={(e) => {
              if (pathname === "/") {
                e.preventDefault();
                document.getElementById("collection")?.scrollIntoView({ behavior: "smooth", block: "start" });
              }
            }}
            className="px-3 lg:px-3.5 py-1.5 rounded-full text-[13px] font-medium text-[#624f43] hover:text-[#2b1f1a] hover:bg-white transition-colors whitespace-nowrap hidden xl:inline-flex"
          >
            Collection
          </Link>

          <Link
            href="/#faq"
            onClick={(e) => {
              if (pathname === "/") {
                e.preventDefault();
                document.getElementById("faq")?.scrollIntoView({ behavior: "smooth", block: "start" });
              }
            }}
            className="px-3 lg:px-3.5 py-1.5 rounded-full text-[13px] font-medium text-[#624f43] hover:text-[#2b1f1a] hover:bg-white transition-colors whitespace-nowrap hidden lg:inline-flex"
          >
            FAQ
          </Link>

          <Link
            href="/drafts"
            aria-current={isDraftsActive ? "page" : undefined}
            className={`px-3 lg:px-3.5 py-1.5 rounded-full text-[13px] font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              isDraftsActive
                ? "bg-white text-[#4a0f17] font-semibold shadow-xs"
                : "text-[#624f43] hover:text-[#2b1f1a] hover:bg-white"
            }`}
          >
            <FolderHeart className="h-3.5 w-3.5 text-[#cf493e]" />
            <span>Drafts</span>
          </Link>
        </nav>

        {/* ── Right: Account + Single Primary CTA ──────────────── */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {user ? (
            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setIsUserMenuOpen((prev) => !prev);
                  setConfirmingSignOut(false);
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/85 hover:bg-white text-[#3d2f27] border border-[#dfd0bc] text-xs font-semibold transition-all cursor-pointer active:scale-95"
                aria-label="Account menu"
                aria-expanded={isUserMenuOpen}
              >
                <div className="h-5 w-5 rounded-full bg-[#4a0f17] text-[#f2e7d0] flex items-center justify-center text-[10px] font-bold shrink-0">
                  {displayLabel[0]?.toUpperCase() || "U"}
                </div>
                <span className="max-w-[90px] truncate hidden sm:inline">
                  {displayLabel}
                </span>
                <ChevronDown className="h-3 w-3 text-[#7d6a5d] shrink-0" />
              </button>

              {isUserMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-[#fbf8f3] border border-[#e3d4c0] shadow-xl p-2 z-50 text-left animate-fade-down">
                  <div className="px-3 py-2 border-b border-[#ede1d2] mb-1">
                    <p className="text-xs font-bold text-[#2b1f1a] truncate">
                      {displayLabel}
                    </p>
                    <p className="text-[11px] text-[#7d6a5d] font-mono truncate">
                      {user.email}
                    </p>
                  </div>
                  <Link
                    href="/drafts"
                    onClick={() => setIsUserMenuOpen(false)}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#3d2f27] hover:bg-white transition-colors mb-0.5"
                  >
                    <FolderHeart className="h-3.5 w-3.5 text-[#cf493e]" />
                    <span>My Saved Drafts</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      openProfileModal();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#3d2f27] hover:bg-white transition-colors mb-0.5 cursor-pointer"
                  >
                    <UserIcon className="h-3.5 w-3.5 text-[#8a5d19]" />
                    <span>Edit Username</span>
                  </button>
                  {confirmingSignOut ? (
                    <div className="px-3 py-2 rounded-xl bg-red-50 border border-red-100">
                      <p className="text-[11px] text-red-700 font-semibold mb-2">
                        Sign out of your account?
                      </p>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            setConfirmingSignOut(false);
                            setIsUserMenuOpen(false);
                            await signOut();
                          }}
                          className="flex-1 py-1 rounded-lg bg-red-600 text-white text-[11px] font-bold hover:bg-red-700 transition-colors cursor-pointer"
                        >
                          Sign out
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmingSignOut(false)}
                          className="flex-1 py-1 rounded-lg bg-white border border-[#e5d5c5] text-[#5c4a3e] text-[11px] font-semibold hover:bg-[#faf4ed] transition-colors cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmingSignOut(true)}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Sign Out</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal()}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13px] font-semibold text-[#5a483e] hover:text-[#2b1f1a] hover:bg-white/80 transition-colors cursor-pointer"
            >
              <UserIcon className="h-3.5 w-3.5 text-[#7d6a5d]" />
              <span>Sign In</span>
            </button>
          )}

          <div className="relative" ref={createMenuRef}>
            <button
              type="button"
              onClick={() => setIsCreateMenuOpen((prev) => !prev)}
              aria-expanded={isCreateMenuOpen}
              aria-haspopup="menu"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#4a0f17] hover:bg-[#5f1520] text-[#f4ecdc] text-xs sm:text-[13px] font-semibold tracking-wide border border-[#c9a24a]/45 shadow-sm transition-all active:scale-95 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#e5c678] shrink-0" />
              <span>Create Page</span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-[#e5c678] shrink-0 transition-transform duration-150 ${
                  isCreateMenuOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {isCreateMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-1.5rem)] rounded-2xl bg-[#fbf8f3] border border-[#e3d4c0] shadow-xl p-2 z-50 text-left animate-fade-down"
              >
                <div className="px-3 pt-1.5 pb-2 border-b border-[#ede1d2] mb-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-widest text-[#8c786a]">
                    Choose Template Type
                  </p>
                </div>

                {onLaunchTemplate ? (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleLaunchClick("free")}
                      className="w-full flex items-start justify-between gap-2.5 p-2.5 rounded-xl hover:bg-emerald-700/8 transition-colors text-left cursor-pointer group"
                    >
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-[#2b1f1a] group-hover:text-emerald-800">
                            Free Templates
                          </span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-700/12 text-emerald-800">
                            Free
                          </span>
                        </div>
                        <p className="text-[11px] text-[#7d6a5d] mt-0.5">
                          Polaroid Scrapbook &amp; Spiral Little Book
                        </p>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 text-[#9a8576] group-hover:text-emerald-700 group-hover:translate-x-0.5 transition-all shrink-0 mt-0.5" />
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleLaunchClick("premium")}
                      className="w-full flex items-start justify-between gap-2.5 p-2.5 rounded-xl hover:bg-[#4a0f17]/8 transition-colors text-left cursor-pointer group mt-0.5"
                    >
                      <div>
                        <div className="flex items-center gap-1.5">
                          <Crown className="h-3.5 w-3.5 text-[#c9a24a] fill-[#c9a24a]" />
                          <span className="text-xs font-bold text-[#2b1f1a] group-hover:text-[#4a0f17]">
                            3D Flipbooks &amp; Collages
                          </span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-700/12 text-emerald-800">
                            Free
                          </span>
                        </div>
                        <p className="text-[11px] text-[#7d6a5d] mt-0.5">
                          Artisanal 3D flipbooks &amp; travel collages
                        </p>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 text-[#9a8576] group-hover:text-[#4a0f17] group-hover:translate-x-0.5 transition-all shrink-0 mt-0.5" />
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      href="/templates?tier=free"
                      role="menuitem"
                      onClick={() => setIsCreateMenuOpen(false)}
                      className="w-full flex items-start justify-between gap-2.5 p-2.5 rounded-xl hover:bg-emerald-700/8 transition-colors text-left group"
                    >
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-[#2b1f1a] group-hover:text-emerald-800">
                            Free Templates
                          </span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-700/12 text-emerald-800">
                            Free
                          </span>
                        </div>
                        <p className="text-[11px] text-[#7d6a5d] mt-0.5">
                          Polaroid Scrapbook &amp; Spiral Little Book
                        </p>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 text-[#9a8576] group-hover:text-emerald-700 shrink-0 mt-0.5" />
                    </Link>

                    <Link
                      href="/templates?tier=premium"
                      role="menuitem"
                      onClick={() => setIsCreateMenuOpen(false)}
                      className="w-full flex items-start justify-between gap-2.5 p-2.5 rounded-xl hover:bg-[#4a0f17]/8 transition-colors text-left group mt-0.5"
                    >
                      <div>
                        <div className="flex items-center gap-1.5">
                          <Crown className="h-3.5 w-3.5 text-[#c9a24a] fill-[#c9a24a]" />
                          <span className="text-xs font-bold text-[#2b1f1a] group-hover:text-[#4a0f17]">
                            3D Flipbooks &amp; Collages
                          </span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-700/12 text-emerald-800">
                            Free
                          </span>
                        </div>
                        <p className="text-[11px] text-[#7d6a5d] mt-0.5">
                          Artisanal 3D flipbooks &amp; travel collages
                        </p>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 text-[#9a8576] group-hover:text-[#4a0f17] shrink-0 mt-0.5" />
                    </Link>
                  </>
                )}

                <Link
                  href="/photo-booth"
                  role="menuitem"
                  onClick={() => setIsCreateMenuOpen(false)}
                  className="w-full flex items-start justify-between gap-2.5 p-2.5 rounded-xl hover:bg-[#cf493e]/8 transition-colors text-left group mt-0.5"
                >
                  <div>
                    <div className="flex items-center gap-1.5">
                      <Camera className="h-3.5 w-3.5 text-[#cf493e]" />
                      <span className="text-xs font-bold text-[#2b1f1a] group-hover:text-[#cf493e]">
                        Photo Booth
                      </span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#cf493e]/10 text-[#cf493e]">
                        {PHOTO_BOOTH_COUNT} Strips
                      </span>
                    </div>
                    <p className="text-[11px] text-[#7d6a5d] mt-0.5">
                      {PHOTO_BOOTH_COUNT} vintage photostrip templates
                    </p>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-[#9a8576] group-hover:text-[#cf493e] group-hover:translate-x-0.5 transition-all shrink-0 mt-0.5" />
                </Link>

                <Link
                  href="/holiday-cards"
                  role="menuitem"
                  onClick={() => setIsCreateMenuOpen(false)}
                  className="w-full flex items-start justify-between gap-2.5 p-2.5 rounded-xl hover:bg-[#4a0f17]/8 transition-colors text-left group mt-0.5"
                >
                  <div>
                    <div className="flex items-center gap-1.5">
                      <Gift className="h-3.5 w-3.5 text-[#8a5d19]" />
                      <span className="text-xs font-bold text-[#2b1f1a] group-hover:text-[#4a0f17]">
                        3D Holiday Card
                      </span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#c9a24a]/18 text-[#7a5216]">
                        {HOLIDAY_CARD_LIVE_COUNT} of 3 Live
                      </span>
                    </div>
                    <p className="text-[11px] text-[#7d6a5d] mt-0.5">
                      Interactive 3D pop-up holiday cards with music
                    </p>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-[#9a8576] group-hover:text-[#4a0f17] group-hover:translate-x-0.5 transition-all shrink-0 mt-0.5" />
                </Link>

                <div className="mt-1.5 pt-1.5 border-t border-[#ede1d2] px-2">
                  <Link
                    href="/templates"
                    onClick={() => setIsCreateMenuOpen(false)}
                    className="flex items-center justify-between py-1 text-[11px] font-semibold text-[#6e5c50] hover:text-[#4a0f17] transition-colors"
                  >
                    <span>Browse all templates</span>
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
            aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={isMobileMenuOpen}
            className="md:hidden p-2 rounded-full text-[#3d2f27] hover:bg-black/5 active:bg-black/10 transition-colors cursor-pointer"
          >
            {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* ── Clean, Zero-Clutter Mobile Navigation Drawer ──────── */}
      {isMobileMenuOpen && (
        <>
        <button
          type="button"
          aria-label="Close menu"
          tabIndex={-1}
          onClick={() => setIsMobileMenuOpen(false)}
          className="md:hidden absolute inset-x-0 top-full h-[100dvh] z-[-1] bg-[#2b1f1a]/25 backdrop-blur-[1px] cursor-default"
        />
        <div className="md:hidden absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain rounded-b-3xl border-t border-[#e4d5c0] bg-[#faf4ea] px-4 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_24px_48px_-12px_rgba(43,31,26,0.35)] animate-fade-down">
          {/* 3 Clear Primary Destinations (Thumb-friendly, zero scrolling) */}
          <div className="space-y-2 mb-3.5">
            <Link
              href="/templates"
              onClick={() => setIsMobileMenuOpen(false)}
              aria-current={isTemplatesActive ? "page" : undefined}
              className={`flex items-center justify-between px-3.5 py-3 rounded-2xl border transition-all active:scale-[0.99] ${
                isTemplatesActive
                  ? "bg-white border-[#4a0f17]/25 shadow-xs"
                  : "bg-white/75 border-[#e6d7c3] hover:bg-white"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="h-9 w-9 rounded-xl bg-[#4a0f17]/10 text-[#4a0f17] flex items-center justify-center shrink-0">
                  <Layers className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#2b1f1a] leading-tight">Templates</p>
                  <p className="text-[11px] text-[#7d6a5d] leading-tight mt-0.5">
                    Scrapbooks &amp; 3D flipbooks
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[#9a8576] shrink-0" />
            </Link>

            <Link
              href="/photo-booth"
              onClick={() => setIsMobileMenuOpen(false)}
              aria-current={isPhotoBoothActive ? "page" : undefined}
              className={`flex items-center justify-between px-3.5 py-3 rounded-2xl border transition-all active:scale-[0.99] ${
                isPhotoBoothActive
                  ? "bg-white border-[#cf493e]/30 shadow-xs"
                  : "bg-white/75 border-[#e6d7c3] hover:bg-white"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="h-9 w-9 rounded-xl bg-[#cf493e]/10 text-[#cf493e] flex items-center justify-center shrink-0">
                  <Camera className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#2b1f1a] leading-tight">Photo Booth</p>
                  <p className="text-[11px] text-[#7d6a5d] leading-tight mt-0.5">
                    {PHOTO_BOOTH_COUNT} free vintage photo strips
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[#9a8576] shrink-0" />
            </Link>

            <Link
              href="/holiday-cards"
              onClick={() => setIsMobileMenuOpen(false)}
              aria-current={isHolidayCardsActive ? "page" : undefined}
              className={`flex items-center justify-between px-3.5 py-3 rounded-2xl border transition-all active:scale-[0.99] ${
                isHolidayCardsActive
                  ? "bg-white border-[#4a0f17]/25 shadow-xs"
                  : "bg-white/75 border-[#e6d7c3] hover:bg-white"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="h-9 w-9 rounded-xl bg-[#c9a24a]/18 text-[#8a5d19] flex items-center justify-center shrink-0">
                  <Gift className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-bold text-[#2b1f1a] leading-tight">3D Holiday Card</p>
                    <span className="px-1.5 py-0.5 rounded-full bg-[#c9a24a]/18 text-[#7a5216] text-[10px] font-bold leading-none">
                      {HOLIDAY_CARD_LIVE_COUNT}/3 Live
                    </span>
                  </div>
                  <p className="text-[11px] text-[#7d6a5d] leading-tight mt-0.5">
                    3D pop-up village, skating pond &amp; music
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[#9a8576] shrink-0" />
            </Link>

            <Link
              href="/drafts"
              onClick={() => setIsMobileMenuOpen(false)}
              aria-current={isDraftsActive ? "page" : undefined}
              className={`flex items-center justify-between px-3.5 py-3 rounded-2xl border transition-all active:scale-[0.99] ${
                isDraftsActive
                  ? "bg-white border-[#4a0f17]/25 shadow-xs"
                  : "bg-white/75 border-[#e6d7c3] hover:bg-white"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="h-9 w-9 rounded-xl bg-[#f7d56a]/30 text-[#4a0f17] flex items-center justify-center shrink-0">
                  <FolderHeart className="h-4 w-4 text-[#cf493e]" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#2b1f1a] leading-tight">My Drafts</p>
                  <p className="text-[11px] text-[#7d6a5d] leading-tight mt-0.5">
                    Continue your saved previews
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[#9a8576] shrink-0" />
            </Link>
          </div>

          {/* Compact 3-Link Helper Bar */}
          <div className="grid grid-cols-3 gap-2 mb-3.5">
            <Link
              href="/#collection"
              onClick={() => setIsMobileMenuOpen(false)}
              className="py-2 rounded-xl bg-white/60 hover:bg-white border border-[#e6d7c3]/80 text-center text-xs font-semibold text-[#5a483e] transition-colors"
            >
              Pricing
            </Link>
            <Link
              href="/#faq"
              onClick={() => setIsMobileMenuOpen(false)}
              className="py-2 rounded-xl bg-white/60 hover:bg-white border border-[#e6d7c3]/80 text-center text-xs font-semibold text-[#5a483e] transition-colors"
            >
              FAQ
            </Link>
            <Link
              href="/#contact"
              onClick={() => setIsMobileMenuOpen(false)}
              className="py-2 rounded-xl bg-white/60 hover:bg-white border border-[#e6d7c3]/80 text-center text-xs font-semibold text-[#5a483e] transition-colors"
            >
              Contact
            </Link>
          </div>

          {/* Account Action */}
          <div className="pt-3 border-t border-[#e6d7c3]">
            {user ? (
              <div className="flex flex-col gap-3 p-3.5 rounded-2xl bg-white/90 border border-[#e6d7c3]">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-8 w-8 rounded-full bg-[#4a0f17] text-[#f2e7d0] flex items-center justify-center text-xs font-bold shrink-0">
                    {displayLabel[0]?.toUpperCase() || "U"}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#2b1f1a] truncate">
                      {displayLabel}
                    </p>
                    <p className="text-[11px] text-[#7d6a5d] truncate">
                      {user.email}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      openProfileModal();
                    }}
                    className="w-full py-2.5 rounded-xl text-xs font-bold text-[#3d2f27] bg-[#faf4ea] hover:bg-[#f2e8da] border border-[#e3d4c0] transition-colors cursor-pointer"
                  >
                    Edit Username
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setIsMobileMenuOpen(false);
                      await signOut();
                    }}
                    className="w-full py-2.5 rounded-xl text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 active:bg-red-100 transition-colors cursor-pointer"
                  >
                    Sign Out
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  openAuthModal();
                }}
                className="w-full py-3 px-4 rounded-2xl bg-[#4a0f17] hover:bg-[#380b11] text-[#f9f3e7] text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
              >
                <UserIcon className="h-4 w-4" />
                <span>Sign In / Create Account</span>
              </button>
            )}
          </div>
        </div>
        </>
      )}
    </header>
  );
}
