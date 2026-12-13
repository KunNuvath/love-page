export default function PhotoBoothLoading() {
  return (
    <div className="min-h-screen bg-[#f7ebe6] text-[#362e2b] flex flex-col">
      {/* Persistent h-16 Navbar placeholder */}
      <div className="sticky top-0 z-40 w-full h-16 bg-[#faf4ea]/85 border-b border-[#e8dccb]/70" />

      <main className="flex-1 w-full py-10 px-4 sm:px-6 flex flex-col items-center">
        <div className="text-center max-w-2xl w-full mx-auto mb-10 flex flex-col items-center gap-3">
          <div className="h-6 w-44 rounded-full bg-[#e6d6c5]/70 animate-pulse" />
          <div className="h-10 w-72 max-w-full rounded-xl bg-[#e6d6c5]/80 animate-pulse" />
        </div>

        <div className="w-full max-w-6xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="rounded-3xl bg-white border border-[#e6d6c5] overflow-hidden shadow-xs"
            >
              <div className="h-[340px] w-full bg-[#e8d9cb] animate-pulse" />
              <div className="p-5 space-y-3">
                <div className="h-5 w-40 rounded-lg bg-[#e6d6c5]/80 animate-pulse" />
                <div className="h-4 w-full rounded-lg bg-[#efe3d6] animate-pulse" />
                <div className="h-4 w-28 rounded-lg bg-[#e6d6c5]/70 animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
