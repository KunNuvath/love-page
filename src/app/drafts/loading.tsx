export default function DraftsLoading() {
  return (
    <div className="min-h-screen bg-[#f7ebe6] text-[#362e2b] flex flex-col">
      {/* Persistent h-16 Navbar placeholder (zero layout shift) */}
      <div className="sticky top-0 z-40 w-full h-16 bg-[#faf4ea]/85 border-b border-[#e8dccb]/70" />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <div className="space-y-2 mb-8">
          <div className="h-4 w-24 rounded bg-[#e6d6c5]/70 animate-pulse" />
          <div className="h-9 w-52 rounded-xl bg-[#e6d6c5]/80 animate-pulse" />
          <div className="h-4 w-80 max-w-full rounded bg-[#efe3d6] animate-pulse" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="rounded-3xl bg-white border border-[#e6d6c5] overflow-hidden shadow-xs"
            >
              <div className="aspect-[16/10] w-full bg-[#e8d9cb] animate-pulse" />
              <div className="p-5 space-y-3">
                <div className="h-5 w-44 rounded-lg bg-[#e6d6c5]/80 animate-pulse" />
                <div className="h-4 w-32 rounded-lg bg-[#efe3d6] animate-pulse" />
                <div className="h-10 w-full rounded-full bg-[#e6d6c5]/70 animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
