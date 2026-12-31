import React from "react";

export default function PhotoBoothLoading() {
  return (
    <div className="min-h-screen bg-[#f7ebe6] flex flex-col">
      {/* Navbar placeholder */}
      <div className="h-16 border-b border-[#e8dccb]/70 bg-[#faf4ea]/80" />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-10">
        {/* Header shimmer */}
        <div className="flex flex-col items-center max-w-2xl mx-auto mb-10 space-y-3">
          <div className="h-6 w-40 rounded-full lp-shimmer" />
          <div className="h-10 w-72 sm:w-96 rounded-2xl lp-shimmer" />
          <div className="h-4 w-64 sm:w-[440px] rounded-full lp-shimmer" />
          <div className="h-12 w-full max-w-xl rounded-2xl lp-shimmer mt-3" />
        </div>

        {/* Strip cards shimmer grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="rounded-3xl bg-white border border-[#e6d6c5] overflow-hidden shadow-[0_10px_30px_rgba(80,40,30,0.06)]"
            >
              <div className="h-[348px] bg-[#efe5d8] flex items-center justify-center p-6">
                <div className="w-36 h-[276px] rounded-md lp-shimmer" />
              </div>
              <div className="p-5 space-y-3">
                <div className="h-5 w-40 rounded-lg lp-shimmer" />
                <div className="h-3.5 w-full rounded-md lp-shimmer" />
                <div className="h-3.5 w-3/4 rounded-md lp-shimmer" />
                <div className="pt-3 border-t border-[#f0e6d8] flex items-center justify-between">
                  <div className="h-3.5 w-20 rounded-md lp-shimmer" />
                  <div className="h-3.5 w-24 rounded-md lp-shimmer" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
