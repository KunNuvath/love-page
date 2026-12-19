import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Camera, Crown, Images } from "lucide-react";
import Navbar from "@/src/components/Navbar";
import PhotoStripTemplate, { ScaledFrame } from "@/src/components/photo-booth/PhotoStripTemplate";
import { photoBoothFontVars } from "@/src/components/photo-booth/fonts";
import { PHOTO_BOOTH_TEMPLATES, getDefaultPhotoBoothState } from "@/src/lib/photo-booth";

export const metadata: Metadata = {
  title: "Photo Booth Strips",
  description:
    "Pick a vintage photo booth strip template — Denim Lace, Burgundy Leather, Espresso Dots or Maroon 2×4 Birthday — and fill it with your own photos.",
  alternates: { canonical: "/photo-booth" },
};

export default function PhotoBoothGalleryPage() {
  return (
    <div
      className={`${photoBoothFontVars} min-h-screen bg-[#f7ebe6] text-[#362e2b] flex flex-col`}
    >
      <Navbar />

      <main className="flex-1 w-full py-10 px-4 sm:px-6 flex flex-col items-center">
        {/* Header */}
        <div className="w-full text-center max-w-3xl mx-auto mb-10 px-1">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#cf493e]/10 text-[#cf493e] text-xs font-bold tracking-wider uppercase mb-3">
            <Camera className="h-3.5 w-3.5" />
            <span>Photo Booth Collection</span>
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-[#2d221e] tracking-tight mb-4">
            Choose Your Photo Strip
          </h1>
          <p className="text-[#68584f] text-xs sm:text-sm md:text-base leading-relaxed max-w-2xl mx-auto">
            Ten hand-styled photo booth strips. Pick one, drop in your own photos, and edit the captions
            right on the strip.
          </p>

          {/* Identical Unified Collection Filter Bar — clean 2x2 grid on mobile, single centered row on desktop */}
          <div className="mt-6 w-full max-w-md md:w-auto md:max-w-none mx-auto grid grid-cols-2 md:inline-flex md:flex-nowrap items-stretch md:items-center p-1.5 rounded-2xl bg-white/80 border border-[#e2d2c1] shadow-xs gap-1.5 md:gap-1">
            <Link
              href="/templates"
              className="h-10 md:h-9 min-w-0 inline-flex items-center justify-center px-3 md:px-4 rounded-xl text-[11px] sm:text-xs md:text-sm font-bold whitespace-nowrap text-center text-[#68584f] hover:text-[#2d221e] transition-all"
            >
              <span className="truncate">All Templates (8)</span>
            </Link>
            <Link
              href="/templates?tier=free"
              className="h-10 md:h-9 min-w-0 inline-flex items-center justify-center px-3 md:px-4 rounded-xl text-[11px] sm:text-xs md:text-sm font-bold whitespace-nowrap text-center text-[#68584f] hover:text-emerald-700 transition-all"
            >
              <span className="truncate">Free Collection (2)</span>
            </Link>
            <Link
              href="/templates?tier=premium"
              className="h-10 md:h-9 min-w-0 inline-flex items-center justify-center gap-1.5 px-3 md:px-4 rounded-xl text-[11px] sm:text-xs md:text-sm font-bold whitespace-nowrap text-center text-[#1d2742] hover:bg-[#f7d56a]/25 transition-all"
            >
              <Crown className="h-3.5 w-3.5 text-[#e5533d] fill-[#f7d56a] shrink-0" />
              <span className="truncate">Premium (6)</span>
            </Link>
            <span
              aria-current="page"
              className="h-10 md:h-9 min-w-0 inline-flex items-center justify-center gap-1.5 px-3 md:px-4 rounded-xl text-[11px] sm:text-xs md:text-sm font-bold whitespace-nowrap text-center bg-[#cf493e] text-white shadow-xs"
            >
              <Camera className="h-3.5 w-3.5 text-white shrink-0" />
              <span className="truncate">Photo Booth (10)</span>
            </span>
          </div>
        </div>

      {/* Gallery grid */}
      <div className="w-full max-w-6xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6 mb-12">
        {PHOTO_BOOTH_TEMPLATES.map((t) => (
          <Link
            key={t.id}
            href={`/photo-booth/${t.id}`}
            className="group flex flex-col rounded-3xl bg-white border border-[#e6d6c5] shadow-[0_10px_30px_rgba(80,40,30,0.08)] overflow-hidden hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(80,40,30,0.16)] transition-all duration-200"
          >
            <div
              className="relative flex items-center justify-center px-4 py-6 h-[340px]"
              style={{ backgroundColor: t.cardBg }}
            >
              <span className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-full bg-white/90 text-[10px] font-bold tracking-wider text-[#2d221e]">
                VOL. {t.vol}
              </span>
              <span className="absolute top-3 right-3 z-10 px-2.5 py-1 rounded-full bg-black/35 text-[10px] font-semibold text-white">
                {t.ratio}
              </span>
              <div className="w-full pointer-events-none" aria-hidden="true">
                <ScaledFrame width={t.width} height={t.height} maxScale={0.6} maxHeight={292}>
                  <PhotoStripTemplate template={t} state={getDefaultPhotoBoothState(t)} />
                </ScaledFrame>
              </div>
            </div>

            <div className="flex flex-col flex-1 p-4 sm:p-5">
              <h2 className="text-lg font-extrabold text-[#2d221e] mb-1">{t.name}</h2>
              <p className="text-xs text-[#6e5d52] leading-relaxed mb-4 flex-1">{t.tagline}</p>
              <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#f0e6d8]">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8c786a] whitespace-nowrap shrink-0">
                  <Images className="h-3.5 w-3.5 shrink-0" />
                  <span>{t.photoCount} photos</span>
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#cf493e] group-hover:gap-2 transition-all whitespace-nowrap shrink-0">
                  <span>Use this strip</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
      </main>
    </div>
  );
}
