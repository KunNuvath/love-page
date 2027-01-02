"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Gift,
  History,
  Play,
  Sparkles,
  Trees,
} from "lucide-react";
import Navbar from "@/src/components/Navbar";
import ScrollReveal from "@/src/components/ScrollReveal";
import HolidayCardStageFrame from "@/src/components/holiday-cards/HolidayCardStageFrame";
import {
  HOLIDAY_CARD_TEMPLATES,
  LIVE_HOLIDAY_CARD_TEMPLATES,
  getDefaultHolidayCardState,
} from "@/src/lib/holiday-card";
import {
  buildTemplateHref,
  useLastVisitedTemplate,
} from "@/src/lib/navigation-memory";

export default function HolidayCardGallery() {
  const lastVisited = useLastVisitedTemplate();
  const [featuredId, setFeaturedId] = useState(
    LIVE_HOLIDAY_CARD_TEMPLATES[LIVE_HOLIDAY_CARD_TEMPLATES.length - 1]?.id ||
      HOLIDAY_CARD_TEMPLATES[0].id
  );
  const featured =
    LIVE_HOLIDAY_CARD_TEMPLATES.find((t) => t.id === featuredId) ||
    HOLIDAY_CARD_TEMPLATES[0];
  const [livePreview, setLivePreview] = useState(false);

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#faf6ef] text-[#2b1f1a] flex flex-col">
      <Navbar />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-20">
        {/* ── Editorial Header ───────────────────────────────── */}
        <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-12">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#4a0f17]/8 border border-[#4a0f17]/15 text-[#4a0f17] text-[11px] font-bold tracking-wider uppercase mb-3">
            <Gift className="h-3.5 w-3.5 text-[#cf493e]" />
            <span>3D Holiday Card · 3-Volume Collection</span>
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-[#221712] tracking-[-0.025em] leading-[1.1] mb-3.5">
            Send a 3D Pop-Up Holiday Card
          </h1>
          <p className="text-xs sm:text-sm md:text-base text-[#5e4d42] leading-relaxed">
            Die-cut paper pop-up cards resting on a warm wooden table at night. Write your note, add a Polaroid photo, and share a private link that opens cleanly on any phone or desktop — 100% free.
          </p>
        </div>

        {/* ── Featured Live Hero Showcase (Light Mode Warm Editorial Card) ── */}
        <section className="rounded-3xl bg-[#fffdf9] text-[#221712] border border-[#e5d7c4] shadow-[0_24px_60px_-24px_rgba(43,31,26,0.22)] overflow-hidden mb-10 sm:mb-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            {/* Left: Real 3D Render or Live Interactive 3D Stage */}
            <div className="lg:col-span-7 relative bg-[#1a1410] min-h-[320px] sm:min-h-[420px] lg:min-h-[480px] flex items-center justify-center overflow-hidden">
              {livePreview ? (
                <HolidayCardStageFrame
                  key={featured.id}
                  stageTpl={featured.stageTpl}
                  mode="preview"
                  card={getDefaultHolidayCardState(featured)}
                  className="w-full h-full min-h-[320px] sm:min-h-[420px] lg:min-h-[480px] border-0 block"
                  title={`Live 3D ${featured.name} Pop-Up Card Preview`}
                />
              ) : (
                <>
                  <img
                    src={
                      featured.previewImage ||
                      "/holiday-cards/merry-christmas-preview.jpg"
                    }
                    alt={`${featured.name} 3D Pop-Up Holiday Card`}
                    className="w-full h-full object-cover absolute inset-0"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
                  <button
                    type="button"
                    onClick={() => setLivePreview(true)}
                    className="relative z-10 inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#fffdf9] hover:bg-white text-[#221712] border border-[#e5d7c4] text-xs sm:text-sm font-bold shadow-[0_12px_30px_rgba(0,0,0,0.4)] transition-all active:scale-95 cursor-pointer"
                  >
                    <Play className="h-4 w-4 fill-[#4a0f17] text-[#4a0f17]" />
                    <span>Interact with 3D Card Live</span>
                  </button>
                </>
              )}

              <div className="absolute top-3.5 left-3.5 z-10 flex items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-[#fffdf9]/92 backdrop-blur-md border border-[#e5d7c4] text-[#4a0f17] text-[11px] font-bold tracking-wider uppercase shadow-sm">
                  Vol. {featured.vol} of {featured.totalVols} · Live Now
                </span>
                <span className="px-2.5 py-1 rounded-full bg-[#cf493e] text-white text-[10px] font-bold uppercase tracking-wider shadow-sm">
                  Free
                </span>
              </div>
            </div>

            {/* Right: Copy, Volume Switcher & Primary CTA */}
            <div className="lg:col-span-5 p-6 sm:p-8 lg:p-9 flex flex-col justify-between bg-[#fffdf9]">
              <div>
                {LIVE_HOLIDAY_CARD_TEMPLATES.length > 1 && (
                  <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-[#f5ede1] border border-[#e5d7c4] mb-4">
                    {LIVE_HOLIDAY_CARD_TEMPLATES.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setFeaturedId(item.id);
                          setLivePreview(false);
                        }}
                        className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                          featured.id === item.id
                            ? "bg-[#4a0f17] text-[#f7efe0] shadow-xs"
                            : "text-[#5a483e] hover:text-[#221712]"
                        }`}
                      >
                        Vol. {item.vol} · {item.name}
                      </button>
                    ))}
                  </div>
                )}

                <div className="inline-flex items-center gap-1.5 text-[#cf493e] text-[11px] font-bold uppercase tracking-[0.16em] mb-2.5">
                  <Trees className="h-3.5 w-3.5" />
                  <span>3D Holiday Card · Vol. {featured.vol}</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#221712] tracking-tight mb-3">
                  {featured.name}
                </h2>
                <p className="text-xs sm:text-sm text-[#5e4d42] leading-relaxed mb-6">
                  {featured.description}
                </p>

                <ul className="space-y-2.5 text-xs sm:text-sm text-[#3d2f27] mb-7">
                  {featured.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2 className="h-4 w-4 text-[#cf493e] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2.5">
                <Link
                  href={buildTemplateHref(`/holiday-cards/${featured.id}`, "/holiday-cards")}
                  className="w-full py-3.5 px-6 rounded-full bg-[#4a0f17] hover:bg-[#5e1520] text-[#f7efe0] border border-[#c9a24a]/45 font-bold text-sm shadow-[0_10px_24px_-8px_rgba(74,15,23,0.45)] flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                >
                  <Sparkles className="h-4 w-4 text-[#e5c678]" />
                  <span>Customize Vol. {featured.vol} Free</span>
                  <ArrowRight className="h-4 w-4 text-[#e5c678]" />
                </Link>
                <p className="text-[11px] text-[#7d6a5d] text-center">
                  Tap to open · Drag to orbit · Background song &amp; no login for friends
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ── All 3 Volumes Series Overview ─────────────────── */}
        <ScrollReveal>
        <section>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5 px-1">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8b4a3e] mb-1">
                The 3-Volume Series
              </p>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#221712]">
                3D Holiday Card Editions
              </h2>
            </div>
            <span className="text-xs font-semibold text-[#6e5c50]">
              {LIVE_HOLIDAY_CARD_TEMPLATES.length} of {HOLIDAY_CARD_TEMPLATES.length} editions live · Vol. 03 arriving soon
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
            {HOLIDAY_CARD_TEMPLATES.map((tpl) => {
              const templateKey = `/holiday-cards/${tpl.id}`;
              const isLastViewed = lastVisited === templateKey;
              return tpl.ready ? (
                <Link
                  key={tpl.id}
                  href={buildTemplateHref(templateKey, "/holiday-cards")}
                  data-template-key={templateKey}
                  className={`group rounded-3xl bg-[#fffdf9] border hover:-translate-y-0.5 transition-all overflow-hidden flex flex-col ${
                    isLastViewed
                      ? "border-[#4a0f17]/55 ring-2 ring-[#4a0f17]/20 shadow-[0_16px_38px_-16px_rgba(74,15,23,0.3)]"
                      : "border-[#e3d4c0] hover:border-[#c9a24a] shadow-[0_10px_28px_-16px_rgba(43,31,26,0.24)] hover:shadow-[0_18px_38px_-18px_rgba(43,31,26,0.34)]"
                  }`}
                >
                  <div
                    className="relative aspect-[4/3] w-full overflow-hidden border-b border-[#ede1d2]"
                    style={{ backgroundColor: tpl.accentBg }}
                  >
                    {tpl.previewImage && (
                      <img
                        src={tpl.previewImage}
                        alt={tpl.name}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                      />
                    )}
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <span className="px-2.5 py-1 rounded-full bg-[#fffdf9]/92 text-[#4a0f17] border border-[#e5d7c4] text-[10px] font-bold tracking-wider uppercase backdrop-blur-xs">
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

                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="text-lg font-extrabold text-[#221712] group-hover:text-[#4a0f17] transition-colors mb-1.5">
                        {tpl.name}
                      </h3>
                      <p className="text-xs text-[#6a584c] leading-relaxed mb-4">
                        {tpl.tagline}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-[#f0e6d8] flex items-center justify-between text-xs font-bold">
                      <span className="text-[#5a483e]">Interactive 3D Scene</span>
                      <span className="inline-flex items-center gap-1 text-[#cf493e] group-hover:translate-x-0.5 transition-transform">
                        <span>{isLastViewed ? "Open again" : "Customize"}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              ) : (
                <div
                  key={tpl.id}
                  className="rounded-3xl bg-[#fffdf9]/85 border border-dashed border-[#d9c8b3] overflow-hidden flex flex-col opacity-90"
                >
                  <div
                    className="relative aspect-[4/3] w-full overflow-hidden border-b border-[#ede1d2] flex flex-col items-center justify-center p-6 text-center"
                    style={{ backgroundColor: tpl.accentBg }}
                  >
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_25%,rgba(240,216,148,0.16),transparent_60%)]" />
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/45 text-[#f0d894] text-[10px] font-bold tracking-wider uppercase">
                      Vol. {tpl.vol} of {tpl.totalVols}
                    </span>
                    <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 text-[#f4efe6] text-[10px] font-semibold">
                      <Clock className="h-3 w-3" />
                      <span>Coming Soon</span>
                    </span>
                    <div className="relative z-10 h-12 w-12 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center mb-3 text-[#f0d894]">
                      <Sparkles className="h-5 w-5" />
                    </div>
                    <p className="relative z-10 text-sm font-bold text-[#f4efe6]">
                      {tpl.name}
                    </p>
                    <p className="relative z-10 text-[11px] text-[#c6d4ca] mt-1 max-w-[220px]">
                      Launching soon in our 3D Holiday Card collection
                    </p>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="text-lg font-extrabold text-[#221712] mb-1.5">
                        {tpl.name}
                      </h3>
                      <p className="text-xs text-[#6a584c] leading-relaxed mb-4">
                        {tpl.tagline}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-[#f0e6d8] flex items-center justify-between text-xs font-semibold text-[#8a7668]">
                      <span>Vol. {tpl.vol} · In Studio</span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#efe6d8] text-[#6e5c50] text-[11px]">
                        Coming Soon
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
        </ScrollReveal>
      </main>
    </div>
  );
}
