import React from "react";

export default function TemplatesLoading() {
  return (
    <div className="min-h-screen bg-[#f7ebe6] flex flex-col">
      <div className="h-16 border-b border-[#e8dccb]/70 bg-[#faf4ea]/80" />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <div className="flex flex-col items-center max-w-2xl mx-auto mb-10 space-y-3">
          <div className="h-6 w-36 rounded-full lp-shimmer" />
          <div className="h-10 w-64 sm:w-96 rounded-2xl lp-shimmer" />
          <div className="h-4 w-72 sm:w-[460px] rounded-full lp-shimmer" />
          <div className="h-12 w-full max-w-xl rounded-2xl lp-shimmer mt-3" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="rounded-3xl bg-white border border-[#e6d6c5] overflow-hidden shadow-[0_10px_30px_rgba(80,40,30,0.06)]"
            >
              <div className="h-56 lp-shimmer" />
              <div className="p-6 space-y-3">
                <div className="h-6 w-48 rounded-lg lp-shimmer" />
                <div className="h-4 w-full rounded-md lp-shimmer" />
                <div className="h-4 w-4/5 rounded-md lp-shimmer" />
                <div className="h-11 w-full rounded-2xl lp-shimmer mt-4" />
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
