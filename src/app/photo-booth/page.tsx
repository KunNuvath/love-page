import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Camera, Images } from "lucide-react";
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
      className={`${photoBoothFontVars} min-h-screen bg-[#f7ebe6] text-[#362e2b] py-10 px-4 sm:px-6 flex flex-col items-center`}
    >
      {/* Top bar */}
      <div className="w-full max-w-6xl flex items-center justify-between gap-3 mb-8 sm:mb-10">
        <Link
          href="/templates"
          className="flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-full bg-white/80 hover:bg-white text-[#5a483e] hover:text-[#cf493e] border border-[#e4d6c4] shadow-xs text-xs sm:text-sm font-semibold transition-all group active:scale-95"
        >
          <ArrowLeft className="h-4 w-4 group-hover:-translate-x-0.5 transition-transform text-[#cf493e]" />
          <span>All Templates</span>
        </Link>
        <Link href="/" className="font-black tracking-[-0.045em] text-xl text-[#2b1f1a]">
          lovepage<span className="text-[#cf493e]">.</span>
        </Link>
      </div>

      {/* Header */}
      <div className="text-center max-w-2xl mx-auto mb-10 px-2">
        <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#cf493e]/10 text-[#cf493e] text-xs font-bold tracking-wider uppercase mb-3">
          <Camera className="h-3.5 w-3.5" />
          <span>Photo Booth Collection</span>
        </div>
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-[#2d221e] tracking-tight mb-4">
          Choose Your Photo Strip
        </h1>
        <p className="text-[#68584f] text-xs sm:text-sm md:text-base leading-relaxed">
          Seven hand-styled photo booth strips. Pick one, drop in your own photos, and edit the captions
          right on the strip.
        </p>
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
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8c786a]">
                  <Images className="h-3.5 w-3.5" />
                  {t.photoCount} photos
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#cf493e] group-hover:gap-2 transition-all">
                  Use this strip
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
