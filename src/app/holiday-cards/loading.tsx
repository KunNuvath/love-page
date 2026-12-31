import React from "react";

export default function HolidayCardsLoading() {
  return (
    <div className="min-h-screen bg-[#faf6ef] flex flex-col">
      <div className="h-16 border-b border-[#e8dccb]/70 bg-[#faf4ea]/80" />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-10 pb-20">
        <div className="flex flex-col items-center max-w-2xl mx-auto mb-10 space-y-3">
          <div className="h-6 w-48 rounded-full lp-shimmer" />
          <div className="h-10 w-72 sm:w-[440px] rounded-2xl lp-shimmer" />
          <div className="h-4 w-64 sm:w-[480px] rounded-full lp-shimmer" />
        </div>

        {/* Hero card shimmer */}
        <div className="rounded-3xl bg-[#fffdf9] border border-[#e5d7c4] overflow-hidden mb-12 grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-7 min-h-[340px] lg:min-h-[460px] lp-shimmer" />
          <div className="lg:col-span-5 p-8 space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="h-8 w-56 rounded-full lp-shimmer" />
              <div className="h-8 w-48 rounded-xl lp-shimmer" />
              <div className="h-4 w-full rounded-md lp-shimmer" />
              <div className="h-4 w-5/6 rounded-md lp-shimmer" />
            </div>
            <div className="h-12 w-full rounded-full lp-shimmer" />
          </div>
        </div>

        {/* 3 volume cards shimmer */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="rounded-3xl bg-[#fffdf9] border border-[#e3d4c0] overflow-hidden"
            >
              <div className="aspect-[4/3] lp-shimmer" />
              <div className="p-5 space-y-2.5">
                <div className="h-5 w-40 rounded-lg lp-shimmer" />
                <div className="h-3.5 w-full rounded-md lp-shimmer" />
                <div className="h-3.5 w-2/3 rounded-md lp-shimmer" />
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
