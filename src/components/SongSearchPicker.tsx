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
  Loader2,
  AlertCircle,
  Upload,
  Link as LinkIcon,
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
  /** Optional template identifier so custom audio uploads land inside the user's active template folder */
  templateType?: string;
}

const QUICK_MOOD_PILLS = [
  { label: "Acoustic Love", query: "acoustic love song" },
  { label: "Ed Sheeran", query: "Ed Sheeran" },
  { label: "Lana Del Rey", query: "Lana Del Rey" },
  { label: "Taylor Swift", query: "Taylor Swift Lover" },
  { label: "Piano", query: "romantic piano" },
];

const DEFAULT_STARTER_QUERY = "romantic love song";

function formatDuration(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

type TabType = "search" | "upload";

export default function SongSearchPicker({
  isOpen,
  onClose,
  onSelect,
  currentSongSrc,
  templateType = "custom-music",
}: SongSearchPickerProps) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<TabType>("search");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [uploadedTrack, setUploadedTrack] = useState<{
    src: string;
    title: string;
  } | null>(null);
  const [customUrl, setCustomUrl] = useState("");
  const [customTitle, setCustomTitle] = useState("");
  const [previewingSrc, setPreviewingSrc] = useState<string | null>(null);
  const [selectedSrc, setSelectedSrc] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useStopAudioOnLeave(audioRef, () => setPreviewingSrc(null));

  // Debounce typed query smoothly; instant 0ms hit if cached in TanStack Query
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
    const timer = setTimeout(() => setDebouncedQuery(trimmed), 280);
    return () => clearTimeout(timer);
  }, [query, queryClient]);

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

  // Prefetch first two mood pills quietly so tapping them is 0ms instant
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

  useEffect(() => {
    if (isOpen) {
      if (activeTab === "search") {
        setTimeout(() => inputRef.current?.focus(), 80);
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
    setTimeout(() => onClose(), 180);
  };

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const cleanTitle = file.name.replace(/\.[^/.]+$/, "");
      const publicUrl = await uploadAudio(file, {
        templateType: templateType || "custom-music",
      });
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

  const handleCustomUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customUrl.trim()) return;
    handleSelect({
      src: customUrl.trim(),
      title: customTitle.trim() || "Custom Audio Track",
    });
  };

  if (!isOpen) return null;

  const noResultsMessage =
    !isFetching && debouncedQuery && results.length === 0
      ? "No songs found. Try another title or artist."
      : null;
  const errorBanner =
    queryError instanceof Error ? queryError.message : noResultsMessage;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-[60] bg-black/60 transition-opacity"
        onClick={onClose}
      />

      {/* Clean Modern Modal */}
      <div
        className="fixed inset-0 z-[61] flex items-end sm:items-center justify-center p-0 sm:p-4 pointer-events-none font-sans"
        style={{ paddingBottom: "var(--kb-offset, 0px)" }}
      >
        <div
          className="pointer-events-auto w-full max-w-md bg-white text-neutral-900 rounded-t-3xl sm:rounded-2xl shadow-2xl border border-neutral-200/80 flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)] sm:pb-0"
          style={{ maxHeight: "min(86dvh, calc(var(--vv-height, 100dvh) - 24px))" }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="px-5 pt-4 pb-3.5 border-b border-neutral-100">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-neutral-900 text-white shrink-0">
                  <Music className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-neutral-900 leading-tight">
                    Choose a Song
                  </h3>
                  <p className="text-xs text-neutral-500">
                    Search tracks or upload your own MP3
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="p-1.5 rounded-full text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Clean Segmented Control */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-neutral-100">
              <button
                type="button"
                onClick={() => setActiveTab("search")}
                className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === "search"
                    ? "bg-white text-neutral-900 shadow-xs"
                    : "text-neutral-500 hover:text-neutral-800"
                }`}
              >
                <Search className="h-3.5 w-3.5" />
                <span>Search</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("upload")}
                className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === "upload"
                    ? "bg-white text-neutral-900 shadow-xs"
                    : "text-neutral-500 hover:text-neutral-800"
                }`}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload MP3</span>
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto overscroll-contain">
            {activeTab === "search" && (
              <div className="p-4 space-y-3">
                {/* Search Input */}
                <div className="relative">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
                  <input
                    ref={inputRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search song or artist..."
                    className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-neutral-100/90 border border-transparent focus:border-neutral-300 focus:bg-white text-base sm:text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none transition-all"
                  />
                  {isFetching ? (
                    <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-500 animate-spin" />
                  ) : query ? (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery("");
                        setDebouncedQuery("");
                        inputRef.current?.focus();
                      }}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-neutral-200/80 text-neutral-500 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>

                {/* Minimal Quick Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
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
                        className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? "bg-neutral-900 text-white"
                            : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200/80 hover:text-neutral-900"
                        }`}
                      >
                        {pill.label}
                      </button>
                    );
                  })}
                </div>

                {/* Loading State */}
                {isLoading && results.length === 0 && (
                  <div className="flex items-center justify-center gap-2 py-12 text-xs text-neutral-500">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Loading songs…</span>
                  </div>
                )}

                {/* Error / Empty State */}
                {errorBanner && !isFetching && (
                  <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs text-rose-600 bg-rose-50">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{errorBanner}</span>
                  </div>
                )}

                {/* Clean Track List */}
                {results.length > 0 && (
                  <ul
                    className={`space-y-1 transition-opacity duration-150 ${
                      isFetching ? "opacity-65" : "opacity-100"
                    }`}
                  >
                    {results.map((track) => {
                      const isCurrent =
                        (selectedSrc || currentSongSrc) === track.previewUrl;
                      const isPreviewing = previewingSrc === track.previewUrl;

                      return (
                        <li
                          key={track.id}
                          onClick={() =>
                            handleSelect({
                              src: track.previewUrl,
                              title: `${track.artist} - ${track.title}`,
                              albumArt: track.albumArt,
                            })
                          }
                          className={`group flex items-center gap-3 p-2 rounded-xl transition-colors cursor-pointer ${
                            isCurrent
                              ? "bg-neutral-100"
                              : "hover:bg-neutral-50 active:bg-neutral-100"
                          }`}
                        >
                          {/* Artwork + Always-Accessible Play Button */}
                          <div className="relative h-11 w-11 shrink-0 rounded-lg overflow-hidden bg-neutral-200">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={track.albumArtSmall || track.albumArt}
                              alt={track.album}
                              className="h-full w-full object-cover"
                              loading="lazy"
                            />
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                togglePreview(track.previewUrl);
                              }}
                              aria-label={isPreviewing ? "Pause preview" : "Preview song"}
                              className={`absolute inset-0 flex items-center justify-center transition-colors cursor-pointer ${
                                isPreviewing
                                  ? "bg-black/55"
                                  : "bg-black/25 sm:bg-black/0 sm:group-hover:bg-black/40"
                              }`}
                            >
                              {isPreviewing ? (
                                <Pause className="h-4 w-4 text-white fill-white" />
                              ) : (
                                <Play className="h-4 w-4 text-white fill-white translate-x-[0.5px] sm:opacity-0 sm:group-hover:opacity-100 transition-opacity" />
                              )}
                            </button>
                          </div>

                          {/* Clean Sans-Serif Song Info */}
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-neutral-900 truncate leading-snug">
                              {track.title}
                            </p>
                            <p className="text-xs text-neutral-500 truncate">
                              {track.artist} · {formatDuration(track.duration)}
                            </p>
                          </div>

                          {/* Simple Pick / Selected Pill */}
                          <span
                            className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-semibold transition-colors ${
                              isCurrent
                                ? "bg-neutral-900 text-white inline-flex items-center gap-1"
                                : "bg-neutral-100 text-neutral-700 group-hover:bg-neutral-900 group-hover:text-white"
                            }`}
                          >
                            {isCurrent ? (
                              <>
                                <Check className="h-3 w-3" />
                                <span>Picked</span>
                              </>
                            ) : (
                              "Pick"
                            )}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}

            {activeTab === "upload" && (
              <div className="p-5 space-y-4">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full border border-dashed border-neutral-300 hover:border-neutral-900 rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-colors bg-neutral-50/70 hover:bg-neutral-50"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-neutral-900 text-white mb-3">
                    <Upload className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-semibold text-neutral-900 mb-0.5">
                    Upload your own MP3
                  </p>
                  <p className="text-xs text-neutral-500">
                    Plays the full song on repeat (.mp3, .m4a, .wav)
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="audio/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </button>

                {uploadMutation.isPending && (
                  <div className="p-3 rounded-xl bg-neutral-100 flex items-center justify-center gap-2 text-xs font-medium text-neutral-700">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Uploading audio…</span>
                  </div>
                )}

                {uploadMutation.isError && (
                  <div className="p-3 rounded-xl bg-rose-50 text-xs text-rose-600 flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>Upload failed. Please try again.</span>
                  </div>
                )}

                {uploadedTrack && (
                  <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <span className="text-[11px] font-semibold text-emerald-700 block">
                        Ready to use
                      </span>
                      <p className="text-xs font-medium text-neutral-900 truncate">
                        {uploadedTrack.title}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => togglePreview(uploadedTrack.src)}
                      className="p-2 rounded-full bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                      aria-label={previewingSrc === uploadedTrack.src ? "Pause" : "Play"}
                    >
                      {previewingSrc === uploadedTrack.src ? (
                        <Pause className="h-3.5 w-3.5 fill-white" />
                      ) : (
                        <Play className="h-3.5 w-3.5 fill-white translate-x-[0.5px]" />
                      )}
                    </button>
                  </div>
                )}

                {/* Direct Audio URL */}
                <form
                  onSubmit={handleCustomUrlSubmit}
                  className="pt-4 border-t border-neutral-100 space-y-2"
                >
                  <label className="text-xs font-semibold text-neutral-700 flex items-center gap-1.5">
                    <LinkIcon className="h-3.5 w-3.5 text-neutral-400" />
                    <span>Or paste direct audio URL</span>
                  </label>
                  <input
                    type="url"
                    value={customUrl}
                    onChange={(e) => setCustomUrl(e.target.value)}
                    placeholder="https://example.com/song.mp3"
                    className="w-full px-3 py-2 rounded-xl bg-neutral-100 border border-transparent focus:border-neutral-300 focus:bg-white text-base sm:text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customTitle}
                      onChange={(e) => setCustomTitle(e.target.value)}
                      placeholder="Song title (optional)"
                      className="flex-1 px-3 py-2 rounded-xl bg-neutral-100 border border-transparent focus:border-neutral-300 focus:bg-white text-base sm:text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!customUrl.trim()}
                      className="px-4 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      Use
                    </button>
                  </div>
                </form>
              </div>
            )}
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
