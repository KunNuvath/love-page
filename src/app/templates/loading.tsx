export default function TemplatesLoading() {
  return (
    <div className="min-h-screen bg-[#f7ebe6] text-[#362e2b] flex flex-col">
      {/* Persistent h-16 Navbar placeholder (zero height shift) */}
      <div className="sticky top-0 z-40 w-full h-16 bg-[#faf4ea]/85 border-b border-[#e8dccb]/70" />

      <main className="flex-1 w-full py-10 px-4 sm:px-6 flex flex-col items-center">
        <div className="text-center max-w-2xl w-full mx-auto mb-10 flex flex-col items-center gap-3">
          <div className="h-6 w-40 rounded-full bg-[#e6d6c5]/70 animate-pulse" />
          <div className="h-10 w-80 max-w-full rounded-xl bg-[#e6d6c5]/80 animate-pulse" />
          <div className="h-12 w-full max-w-lg rounded-2xl bg-white/80 border border-[#e2d2c1] mt-3 animate-pulse" />
        </div>

        <div className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-2 gap-8">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="rounded-3xl p-6 sm:p-9 bg-white/75 border border-[#e2d2c1] shadow-md space-y-4"
            >
              <div className="h-5 w-44 rounded-full bg-[#e6d6c5]/70 animate-pulse" />
              <div className="h-8 w-64 rounded-lg bg-[#e6d6c5]/80 animate-pulse" />
              <div className="aspect-[16/9] w-full rounded-2xl bg-[#efe3d6] animate-pulse" />
              <div className="h-11 w-full rounded-2xl bg-[#e6d6c5]/70 animate-pulse" />
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
