"use client";

import { useEffect, useRef, useState } from "react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Search,
  X,
  Play,
  Pause,
  Check,
  Music,
  Disc3,
  Loader2,
  AlertCircle,
  Upload,
  Link as LinkIcon,
  Sparkles,
} from "lucide-react";
import { uploadAudio } from "@/src/lib/supabase";
import { apiSearchMusicTracks, type SearchedSongTrack } from "@/src/lib/api";
import { useStopAudioOnLeave } from "@/src/hooks/useStopAudioOnLeave";

/* ── Types ─────────────────────────────────────────────────────── */
export type DeezerTrack = SearchedSongTrack;

interface SongSearchPickerProps {
  isOpen: boolean;
  onClose: () => void;
  /** Called when user selects a track */
  onSelect: (track: { src: string; title: string; albumArt?: string }) => void;
  /** Currently active song src, to show "selected" indicator */
  currentSongSrc?: string;
}

const QUICK_MOOD_PILLS = [
  { label: "Acoustic Love", query: "acoustic love song" },
  { label: "Ed Sheeran", query: "Ed Sheeran" },
  { label: "Lana Del Rey", query: "Lana Del Rey" },
  { label: "Taylor Swift", query: "Taylor Swift Lover" },
  { label: "Romantic Piano", query: "romantic piano" },
];

const DEFAULT_STARTER_QUERY = "romantic love song";

/* ── Helpers ───────────────────────────────────────────────────── */
function formatDuration(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

type TabType = "search" | "upload";

/* ── Component ─────────────────────────────────────────────────── */
export default function SongSearchPicker({
  isOpen,
  onClose,
  onSelect,
  currentSongSrc,
}: SongSearchPickerProps) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<TabType>("search");

  // Search tab state (debounced for smooth typing + instant cache hits)
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  // Uploaded track state
  const [uploadedTrack, setUploadedTrack] = useState<{
    src: string;
    title: string;
  } | null>(null);

  // Custom URL state
  const [customUrl, setCustomUrl] = useState("");
  const [customTitle, setCustomTitle] = useState("");

  // Preview state
  const [previewingSrc, setPreviewingSrc] = useState<string | null>(null);
  const [selectedSrc, setSelectedSrc] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useStopAudioOnLeave(audioRef, () => setPreviewingSrc(null));

  // Debounce typed query smoothly; if already cached in TanStack Query, apply immediately (0ms!)
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setDebouncedQuery("");
      return;
    }
    const normalized = trimmed.toLowerCase();
    const cached = queryClient.getQueryData<DeezerTrack[]>([
      "music-search",
      normalized,
    ]);
    if (cached) {
      setDebouncedQuery(trimmed);
      return;
    }
    const timer = setTimeout(() => setDebouncedQuery(trimmed), 300);
    return () => clearTimeout(timer);
  }, [query, queryClient]);

  // Active search term falls back to curated romantic songs when input is empty
  const effectiveQuery = (debouncedQuery || DEFAULT_STARTER_QUERY).toLowerCase();

  const {
    data: results = [],
    isFetching,
    isLoading,
    error: queryError,
  } = useQuery({
    queryKey: ["music-search", effectiveQuery],
    queryFn: ({ signal }) => apiSearchMusicTracks(effectiveQuery, signal),
    enabled: isOpen && activeTab === "search",
    staleTime: 15 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    placeholderData: keepPreviousData,
  });

  // Prefetch quick mood pills in idle time once modal opens so clicking any pill is 0ms instant
  useEffect(() => {
    if (!isOpen || activeTab !== "search") return;
    const id = window.setTimeout(() => {
      for (const pill of QUICK_MOOD_PILLS.slice(0, 2)) {
        const key = pill.query.toLowerCase();
        queryClient.prefetchQuery({
          queryKey: ["music-search", key],
          queryFn: ({ signal }) => apiSearchMusicTracks(key, signal),
          staleTime: 15 * 60 * 1000,
        });
      }
    }, 350);
    return () => window.clearTimeout(id);
  }, [isOpen, activeTab, queryClient]);

  // Auto-focus input when modal opens
  useEffect(() => {
    if (isOpen) {
      if (activeTab === "search") {
        setTimeout(() => inputRef.current?.focus(), 100);
      }
      setSelectedSrc(currentSongSrc || null);
    } else {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = "";
      }
      setPreviewingSrc(null);
    }
  }, [isOpen, activeTab, currentSongSrc]);

  // Preview audio toggle
  const togglePreview = (src: string) => {
    if (!audioRef.current) return;

    if (previewingSrc === src) {
      audioRef.current.pause();
      setPreviewingSrc(null);
    } else {
      audioRef.current.src = src;
      audioRef.current
        .play()
        .then(() => setPreviewingSrc(src))
        .catch(() => setPreviewingSrc(null));
    }
  };

  // Track selection — plays the full track cleanly without any trimmer modal
  const handleSelect = (track: {
    src: string;
    title: string;
    albumArt?: string;
  }) => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setPreviewingSrc(null);
    setSelectedSrc(track.src);

    onSelect(track);

    setTimeout(() => {
      onClose();
    }, 220);
  };

  // MP3 file upload powered by TanStack useMutation
  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const cleanTitle = file.name.replace(/\.[^/.]+$/, "");
      const publicUrl = await uploadAudio(file);
      return { src: publicUrl, title: cleanTitle };
    },
    onSuccess: (newTrack) => {
      setUploadedTrack(newTrack);
      toast.success(`Uploaded "${newTrack.title}"`);
      handleSelect(newTrack);
    },
    onError: () => {
      toast.error("Failed to upload audio file. Please try again.");
    },
  });

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    uploadMutation.mutate(file);
  };

  const handleMoodPillClick = (pillQuery: string) => {
    setQuery(pillQuery);
    setDebouncedQuery(pillQuery);
  };

  // Handle custom URL submit
  const handleCustomUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customUrl.trim()) return;

    const title = customTitle.trim() || "Custom Audio Track";
    handleSelect({
      src: customUrl.trim(),
      title,
    });
  };

  if (!isOpen) return null;

  const noResultsMessage =
    !isFetching && debouncedQuery && results.length === 0
      ? "No results found. Try a different artist or song title."
      : null;
  const errorBanner =
    queryError instanceof Error ? queryError.message : noResultsMessage;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm transition-opacity animate-in fade-in"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-[61] flex items-center justify-center p-2.5 xs:p-4 pointer-events-none">
        <div
          className="pointer-events-auto w-full max-w-lg bg-[#faf7ef] rounded-2xl shadow-2xl border border-[#dfd4c5] flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 fade-in duration-300 max-h-[90dvh]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="px-4 xs:px-5 pt-4 xs:pt-5 pb-3 border-b border-[#dfd4c5] bg-[#f4eee1]">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#cf493e] shadow-md shrink-0">
                  <Music className="h-4 w-4 text-white" />
                </div>
                <div>
                  <h3 className="font-typewriter text-xs font-bold tracking-wider text-[#3d332a] uppercase">
                    Audio Studio
                  </h3>
                  <p className="text-[10px] text-[#8a7b6c]">
                    Search songs or upload your own full MP3
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 rounded-full hover:bg-[#e8decb] text-[#5e5145] transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* 2 Clean Tabs: Search Songs & Upload MP3 */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#e8decb]/70">
              <button
                type="button"
                onClick={() => setActiveTab("search")}
                className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold tracking-wide transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === "search"
                    ? "bg-white text-[#cf493e] shadow-xs"
                    : "text-[#6e5e50] hover:text-[#3d332a]"
                }`}
              >
                <Search className="h-3.5 w-3.5 shrink-0" />
                <span>Search Songs</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("upload")}
                className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold tracking-wide transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === "upload"
                    ? "bg-white text-[#cf493e] shadow-xs"
                    : "text-[#6e5e50] hover:text-[#3d332a]"
                }`}
              >
                <Upload className="h-3.5 w-3.5 shrink-0" />
                <span>Upload MP3</span>
              </button>
            </div>
          </div>

          {/* Body Content by Tab */}
          <div className="flex-1 overflow-y-auto overscroll-contain">
            {/* ── TAB 1: SEARCH ─────────────────────────────────── */}
            {activeTab === "search" && (
              <div className="p-3.5 sm:p-4 space-y-3.5">
                {/* Search Bar */}
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#a99a8a]" />
                  <input
                    ref={inputRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search any song, artist, or album..."
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#d8ccb9] bg-white text-base sm:text-sm text-[#3d332a] placeholder:text-[#b8ab9a] focus:outline-none focus:ring-2 focus:ring-[#cf493e]/40 font-handwriting"
                  />
                  {isFetching ? (
                    <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#cf493e] animate-spin" />
                  ) : query ? (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery("");
                        setDebouncedQuery("");
                        inputRef.current?.focus();
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-[#f0e7d8] text-[#8a7b6c] cursor-pointer"
                      aria-label="Clear search"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>

                {/* Quick 1-Tap Mood Pills (Prefetched & Cached via TanStack Query) */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {QUICK_MOOD_PILLS.map((pill) => {
                    const active =
                      query.trim().toLowerCase() === pill.query.toLowerCase();
                    return (
                      <button
                        key={pill.label}
                        type="button"
                        onMouseEnter={() => {
                          const key = pill.query.toLowerCase();
                          queryClient.prefetchQuery({
                            queryKey: ["music-search", key],
                            queryFn: ({ signal }) =>
                              apiSearchMusicTracks(key, signal),
                            staleTime: 15 * 60 * 1000,
                          });
                        }}
                        onClick={() => handleMoodPillClick(pill.query)}
                        className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                          active
                            ? "bg-[#cf493e] text-white border-[#cf493e]"
                            : "bg-white/80 hover:bg-white text-[#6e5e50] border-[#dfd2be]"
                        }`}
                      >
                        {pill.label}
                      </button>
                    );
                  })}
                </div>

                {!debouncedQuery && results.length > 0 && (
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#8a7b6c]">
                      Popular Romantic Picks
                    </span>
                    <span className="text-[10px] text-[#a99a8a]">
                      Tap artwork to preview
                    </span>
                  </div>
                )}

                {/* Initial Loading Skeleton */}
                {isLoading && results.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-10 px-6 text-center">
                    <Disc3 className="h-12 w-12 text-[#cf493e]/60 animate-spin mb-3" />
                    <p className="font-typewriter text-xs font-bold uppercase tracking-wider text-[#7e6d5e]">
                      Loading Romantic Melodies…
                    </p>
                  </div>
                )}

                {/* Error / Empty Banner */}
                {errorBanner && !isFetching && (
                  <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm text-[#cf493e] bg-[#cf493e]/10">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span className="font-handwriting">{errorBanner}</span>
                  </div>
                )}

                {/* Track Results */}
                {results.length > 0 && (
                  <ul
                    className={`divide-y divide-[#e8decb] rounded-xl border border-[#e8decb] overflow-hidden bg-white/70 transition-opacity duration-150 ${
                      isFetching ? "opacity-80" : "opacity-100"
                    }`}
                  >
                    {results.map((track) => {
                      const isCurrent =
                        (selectedSrc || currentSongSrc) === track.previewUrl;
                      const isPreviewing = previewingSrc === track.previewUrl;

                      return (
                        <li
                          key={track.id}
                          className={`group relative flex items-center gap-3 px-3.5 py-3 transition-all hover:bg-[#f0e9dc] cursor-pointer ${
                            isCurrent
                              ? "bg-[#cf493e]/5 border-l-2 border-[#cf493e]"
                              : ""
                          }`}
                          onClick={() =>
                            handleSelect({
                              src: track.previewUrl,
                              title: `${track.artist} - ${track.title}`,
                              albumArt: track.albumArt,
                            })
                          }
                        >
                          {/* Album Art + Play overlay */}
                          <div className="relative shrink-0">
                            <img
                              src={track.albumArtSmall || track.albumArt}
                              alt={track.album}
                              className="h-12 w-12 rounded-lg object-cover shadow-xs border border-[#e4d6c4]"
                              loading="lazy"
                            />
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                togglePreview(track.previewUrl);
                              }}
                              className={`absolute inset-0 flex items-center justify-center rounded-lg transition-all ${
                                isPreviewing
                                  ? "bg-black/50"
                                  : "bg-black/0 group-hover:bg-black/35"
                              }`}
                              title={
                                isPreviewing ? "Stop preview" : "Preview 30s"
                              }
                            >
                              {isPreviewing ? (
                                <Pause className="h-5 w-5 text-white" />
                              ) : (
                                <Play className="h-5 w-5 text-white opacity-0 group-hover:opacity-100 translate-x-0.5" />
                              )}
                            </button>
                          </div>

                          {/* Info */}
                          <div className="flex-1 min-w-0">
                            <p className="font-typewriter text-xs font-bold text-[#3d332a] truncate uppercase">
                              {track.title}
                            </p>
                            <p className="font-handwriting text-sm text-[#7e6d5e] truncate">
                              {track.artist}
                            </p>
                            <p className="text-[10px] text-[#b8ab9a] truncate">
                              {track.album} · {formatDuration(track.duration)} ·
                              30s preview
                            </p>
                          </div>

                          {/* Selected Checkmark */}
                          {isCurrent && (
                            <div className="shrink-0 flex h-6 w-6 items-center justify-center rounded-full bg-[#cf493e] text-white shadow-xs">
                              <Check className="h-3.5 w-3.5" />
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}

            {/* ── TAB 2: UPLOAD FULL MP3 ────────────────────────── */}
            {activeTab === "upload" && (
              <div className="p-5 space-y-5">
                {/* Upload Box */}
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-[#cbbeaa] hover:border-[#cf493e] rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all bg-white/60 hover:bg-white group"
                >
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#cf493e]/10 group-hover:bg-[#cf493e] transition-colors mb-3">
                    <Upload className="h-6 w-6 text-[#cf493e] group-hover:text-white transition-colors" />
                  </div>

                  <p className="font-typewriter text-xs font-bold text-[#3d332a] uppercase tracking-wide mb-1">
                    Upload Your Own Song (Full MP3)
                  </p>
                  <p className="font-handwriting text-sm text-[#7e6d5e] mb-2">
                    Upload any full love song from your device (.mp3, .m4a, .wav)
                  </p>
                  <span className="text-[11px] text-[#a99a8a] bg-[#f4eee1] px-3 py-1 rounded-full border border-[#e4d6c4]">
                    Tap to browse files
                  </span>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="audio/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </div>

                {uploadMutation.isPending && (
                  <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-300 flex items-center justify-center gap-2 text-xs font-bold text-amber-900">
                    <Loader2 className="h-4 w-4 animate-spin text-amber-600" />
                    <span>Uploading audio to cloud…</span>
                  </div>
                )}

                {uploadMutation.isError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>
                      Failed to upload audio file. Please check your connection
                      and try again.
                    </span>
                  </div>
                )}

                {/* Uploaded track preview */}
                {uploadedTrack && (
                  <div className="p-3.5 rounded-xl border border-emerald-300 bg-emerald-50/70 flex items-center justify-between">
                    <div className="min-w-0 flex-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 block">
                        Uploaded Successfully
                      </span>
                      <p className="font-typewriter text-xs font-bold text-[#3d332a] truncate">
                        {uploadedTrack.title}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => togglePreview(uploadedTrack.src)}
                      className="p-2 rounded-full bg-emerald-600 text-white hover:bg-emerald-700 ml-2 shadow-xs"
                      title={
                        previewingSrc === uploadedTrack.src ? "Pause" : "Play"
                      }
                    >
                      {previewingSrc === uploadedTrack.src ? (
                        <Pause className="h-4 w-4" />
                      ) : (
                        <Play className="h-4 w-4 translate-x-0.5" />
                      )}
                    </button>
                  </div>
                )}

                <div className="p-3.5 rounded-xl bg-[#f4eee1] border border-[#dfd4c5] text-xs text-[#6e5e50] space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-[#3d332a]">
                    <Sparkles className="h-3.5 w-3.5 text-[#cf493e]" />
                    <span>Full Song Tip</span>
                  </div>
                  <p className="text-[11px] leading-relaxed">
                    Uploading your own MP3 or M4A plays the{" "}
                    <strong>entire full-length song</strong> from start to
                    finish on repeat!
                  </p>
                </div>

                {/* Custom Audio URL input */}
                <form
                  onSubmit={handleCustomUrlSubmit}
                  className="pt-3 border-t border-[#dfd4c5] space-y-2.5"
                >
                  <label className="block text-xs font-bold text-[#3d332a] flex items-center gap-1.5">
                    <LinkIcon className="h-3.5 w-3.5 text-[#cf493e]" />
                    <span>Or Paste Direct Audio URL</span>
                  </label>
                  <input
                    type="url"
                    value={customUrl}
                    onChange={(e) => setCustomUrl(e.target.value)}
                    placeholder="https://example.com/my-song.mp3"
                    className="w-full px-3 py-2 rounded-xl border border-[#d8ccb9] bg-white text-xs font-mono text-[#3d332a] focus:outline-none focus:ring-2 focus:ring-[#cf493e]/40"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customTitle}
                      onChange={(e) => setCustomTitle(e.target.value)}
                      placeholder="Song Title (optional)"
                      className="flex-1 px-3 py-1.5 rounded-xl border border-[#d8ccb9] bg-white text-xs text-[#3d332a] focus:outline-none focus:ring-2 focus:ring-[#cf493e]/40 font-typewriter"
                    />
                    <button
                      type="submit"
                      disabled={!customUrl.trim()}
                      className="px-4 py-1.5 rounded-xl bg-[#cf493e] hover:bg-[#b83b31] text-white text-xs font-bold disabled:opacity-50 transition-all cursor-pointer"
                    >
                      Use URL
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>

          {/* Clean Footer */}
          <div className="px-5 py-3 border-t border-[#dfd4c5] bg-[#f4eee1] flex items-center justify-between gap-2">
            <span className="text-[11px] text-[#7e6d5e]">
              Use <strong>Upload MP3</strong> for a complete full-length song on
              repeat
            </span>
          </div>
        </div>
      </div>

      {/* Hidden audio element for previews */}
      <audio
        ref={audioRef}
        onPause={() => setPreviewingSrc(null)}
        onEnded={() => setPreviewingSrc(null)}
        onError={() => setPreviewingSrc(null)}
      />
    </>
  );
}
