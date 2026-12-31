import React from "react";

export default function DraftsLoading() {
  return (
    <div className="min-h-screen bg-[#faf6ef] flex flex-col">
      <div className="h-16 border-b border-[#e8dccb]/70 bg-[#faf4ea]/80" />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <div className="space-y-3 mb-8">
          <div className="h-5 w-36 rounded-full lp-shimmer" />
          <div className="h-9 w-64 rounded-xl lp-shimmer" />
          <div className="h-4 w-80 rounded-md lp-shimmer" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="rounded-2xl bg-[#fffdf9] border border-[#e5d7c4] overflow-hidden"
            >
              <div className="aspect-[16/10] lp-shimmer" />
              <div className="p-4 space-y-2.5">
                <div className="h-4 w-40 rounded-md lp-shimmer" />
                <div className="h-3 w-28 rounded-md lp-shimmer" />
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
