"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Camera,
  Check,
  Cloud,
  Copy,
  Crown,
  ExternalLink,
  FolderHeart,
  Gift,
  Image as ImageIcon,
  Receipt,
  Sparkles,
  Trash2,
} from "lucide-react";
import Navbar from "@/src/components/Navbar";
import { useAuth } from "@/src/context/AuthContext";
import { useScrollMemory } from "@/src/context/PreferencesContext";
import { getAuthHeaders, supabase } from "@/src/lib/supabase";
import { getDefaultPhotoBoothState, getPhotoBoothTemplate } from "@/src/lib/photo-booth";
import { getDefaultHolidayCardState, getHolidayCardTemplate } from "@/src/lib/holiday-card";
import { PAYMENTS_ENABLED } from "@/src/lib/premium";

interface UnlockedTemplateItem {
  id: string;
  name: string;
  href: string;
  price: string;
}

interface PaymentReceiptItem {
  transactionId: string;
  templateId: string;
  templateName: string;
  amount: number;
  currency: string;
  provider: string;
  status: string;
  apv: string | null;
  bankRef: string | null;
  paymentType: string | null;
  environment: "sandbox" | "production" | null;
  createdAt: string | null;
}

interface PaymentHistoryResponse {
  premiumAll: boolean;
  healed: boolean;
  unlockedTemplates: UnlockedTemplateItem[];
  payments: PaymentReceiptItem[];
}

interface CloudTemplateCard {
  id: string;
  slug: string;
  title: string;
  templateType: string;
  templateFolder: string;
  templateName: string;
  category: "Scrapbook" | "3D Flipbook" | "Photo Booth" | "3D Holiday Card";
  publicUrl: string;
  editorHref: string;
  previewImage: string | null;
  photoCount: number;
  accentBg: string;
  createdAt: string;
}

interface SavedDraftCard {
  id: string;
  templateName: string;
  category: "Scrapbook" | "3D Flipbook" | "Photo Booth" | "3D Holiday Card";
  customTitle: string;
  href: string;
  previewImage: string | null;
  photoCount: number;
  accentBg: string;
  storageKeys: string[];
}

function extractFirstImageUrl(obj: unknown): { first: string | null; count: number } {
  const urls: string[] = [];
  const visit = (val: unknown) => {
    if (!val) return;
    if (typeof val === "string") {
      if (
        (val.startsWith("http://") ||
          val.startsWith("https://") ||
          val.startsWith("data:image/") ||
          val.startsWith("/photos/")) &&
        !/\.(mp3|wav|m4a|ogg|aac)(\?|$)/i.test(val)
      ) {
        urls.push(val);
      }
      return;
    }
    if (Array.isArray(val)) {
      for (const item of val) visit(item);
      return;
    }
    if (typeof val === "object") {
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        if (k === "song" || k === "albumArt") continue;
        visit(v);
      }
    }
  };
  visit(obj);
  return { first: urls[0] || null, count: urls.length };
}

function scanSavedDrafts(): SavedDraftCard[] {
  if (typeof window === "undefined") return [];
  const drafts: SavedDraftCard[] = [];

  try {
    // 1. Vol. 01 · Retro Polaroid Scrapbook
    const polaroidRaw = localStorage.getItem("custom_love_page_config");
    const polaroidPhotoKeys: string[] = [];
    let polaroidFirstPhoto: string | null = null;
    for (let i = 1; i <= 6; i++) {
      const k = `polaroid_photo_${i}`;
      const v = localStorage.getItem(k);
      if (v) {
        polaroidPhotoKeys.push(k);
        if (!polaroidFirstPhoto) polaroidFirstPhoto = v;
      }
    }
    if (polaroidRaw || polaroidPhotoKeys.length > 0) {
      let parsed: Record<string, unknown> = {};
      try {
        if (polaroidRaw) parsed = JSON.parse(polaroidRaw);
      } catch {}
      const found = extractFirstImageUrl(parsed);
      drafts.push({
        id: "polaroid-scrapbook",
        templateName: "Retro Polaroid Scrapbook",
        category: "Scrapbook",
        customTitle:
          typeof parsed.title === "string" && parsed.title.trim()
            ? parsed.title.trim()
            : "Polaroid Scrapbook Draft",
        href: "/scrapbook",
        previewImage: polaroidFirstPhoto || found.first,
        photoCount: Math.max(polaroidPhotoKeys.length, found.count),
        accentBg: "#f5e6d8",
        storageKeys: ["custom_love_page_config", ...polaroidPhotoKeys],
      });
    }

    // 2. Vol. 02 · Our Little Book
    const bookKeys: string[] = [];
    let bookFirstPhoto: string | null = null;
    let bookPhotoCount = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith("little_book_")) {
        bookKeys.push(key);
        if (key.startsWith("little_book_photo_")) {
          const val = localStorage.getItem(key);
          if (val) {
            bookPhotoCount++;
            if (!bookFirstPhoto) bookFirstPhoto = val;
          }
        }
      }
    }
    if (bookKeys.length > 0) {
      const bookTitle = localStorage.getItem("little_book_title") || "Our Little Book Draft";
      drafts.push({
        id: "little-book",
        templateName: "Our Little Book",
        category: "3D Flipbook",
        customTitle: bookTitle,
        href: "/book",
        previewImage: bookFirstPhoto,
        photoCount: bookPhotoCount,
        accentBg: "#efe1d0",
        storageKeys: bookKeys,
      });
    }

    // 3. Premium 3D Templates
    const jsonDraftSpecs: {
      id: string;
      key: string;
      name: string;
      category: "Scrapbook" | "3D Flipbook";
      href: string;
      accentBg: string;
    }[] = [
      {
        id: "adventure-scrapbook",
        key: "lovepage_adventure_draft_v1",
        name: "Our Little Adventure",
        category: "Scrapbook",
        href: "/adventure",
        accentBg: "#e8dcc8",
      },
      {
        id: "family-album",
        key: "lovepage_album_draft_v1",
        name: "Scrapbook Album (9p)",
        category: "3D Flipbook",
        href: "/album",
        accentBg: "#e9d8cc",
      },
      {
        id: "love-flipbook",
        key: "lovepage_flipbook_draft_v1",
        name: "Love Flipbook (16p)",
        category: "3D Flipbook",
        href: "/flipbook",
        accentBg: "#4a1b1f",
      },
      {
        id: "love-story",
        key: "lovepage_love_story_draft_v1",
        name: "Love Story (12p)",
        category: "3D Flipbook",
        href: "/love-story",
        accentBg: "#eadfd2",
      },
      {
        id: "anniversary-velvet",
        key: "lovepage_anniversary_draft_v1",
        name: "1 Year With You (Velvet)",
        category: "3D Flipbook",
        href: "/anniversary",
        accentBg: "#521420",
      },
      {
        id: "ten-things",
        key: "lovepage_ten_things_draft_v1",
        name: "10 Things I Love About You",
        category: "3D Flipbook",
        href: "/ten-things",
        accentBg: "#f2e1d5",
      },
    ];

    for (const spec of jsonDraftSpecs) {
      const raw = localStorage.getItem(spec.key);
      if (!raw) continue;
      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(raw);
      } catch {}
      const found = extractFirstImageUrl(parsed);
      const titleCandidate =
        (typeof parsed.title === "string" && parsed.title.trim()) ||
        (typeof parsed.coverTitle === "string" && parsed.coverTitle.trim()) ||
        (typeof parsed.coupleName === "string" && parsed.coupleName.trim()) ||
        spec.name;
      drafts.push({
        id: spec.id,
        templateName: spec.name,
        category: spec.category,
        customTitle: titleCandidate,
        href: spec.href,
        previewImage: found.first,
        photoCount: found.count,
        accentBg: spec.accentBg,
        storageKeys: [spec.key],
      });
    }

    // 4. Photo Booth Strips (Vol. 01 – Vol. 08) — ONLY include if the user actually customized it
    const staleKeys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith("lovepage_photobooth_")) continue;
      const tplId = key.replace("lovepage_photobooth_", "");
      const tpl = getPhotoBoothTemplate(tplId);
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      let parsed: { photos?: string[]; texts?: Record<string, string>; song?: unknown } = {};
      try {
        parsed = JSON.parse(raw);
      } catch {
        continue;
      }

      const photos = Array.isArray(parsed.photos) ? parsed.photos.filter(Boolean) : [];
      if (tpl) {
        const defaults = getDefaultPhotoBoothState(tpl);
        const hasCustomPhoto = photos.some((p, idx) => p !== defaults.photos[idx]);
        const hasCustomText = tpl.textFields.some(
          (f) =>
            typeof parsed.texts?.[f.key] === "string" &&
            parsed.texts[f.key].trim() !== f.defaultValue.trim()
        );
        const hasSong = Boolean(parsed.song);
        if (!hasCustomPhoto && !hasCustomText && !hasSong) {
          staleKeys.push(key);
          continue;
        }
      }

      const firstText = parsed.texts
        ? Object.values(parsed.texts).find((v) => typeof v === "string" && v.trim())
        : null;
      const customPreview =
        (tpl && photos.find((p, idx) => p !== tpl.defaultPhotos[idx])) || photos[0] || null;
      drafts.push({
        id: key,
        templateName: tpl ? `Photo Booth · ${tpl.name}` : `Photo Booth · ${tplId}`,
        category: "Photo Booth",
        customTitle: firstText
          ? firstText.split("\n")[0].slice(0, 48)
          : tpl?.name || "Photo Strip Draft",
        href: `/photo-booth/${tplId}`,
        previewImage: customPreview,
        photoCount: photos.length,
        accentBg: tpl?.cardBg || "#2c2220",
        storageKeys: [key],
      });
    }
    for (const k of staleKeys) {
      localStorage.removeItem(k);
    }

    // 5. 3D Holiday Cards — include if customized
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith("lovepage_holiday_card_")) continue;
      const tplId = key.replace("lovepage_holiday_card_", "");
      const tpl = getHolidayCardTemplate(tplId);
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      let parsed: {
        to?: string;
        from?: string;
        msg?: string;
        photo?: string | null;
        song?: { src?: string; title?: string } | null;
      } = {};
      try {
        parsed = JSON.parse(raw);
      } catch {
        continue;
      }

      if (tpl) {
        const defaults = getDefaultHolidayCardState(tpl);
        const unchanged =
          (parsed.to ?? "") === defaults.to &&
          (parsed.from ?? "") === defaults.from &&
          (parsed.msg ?? "") === defaults.msg &&
          (parsed.photo ?? "sample") === defaults.photo &&
          !parsed.song?.src;
        if (unchanged) continue;
      }

      const customPhoto =
        typeof parsed.photo === "string" &&
        parsed.photo !== "sample" &&
        !parsed.photo.startsWith("blob:")
          ? parsed.photo
          : null;

      drafts.push({
        id: key,
        templateName: tpl ? `3D Holiday Card · ${tpl.name}` : "3D Holiday Card",
        category: "3D Holiday Card",
        customTitle: parsed.to?.trim()
          ? `${tpl?.name || "Holiday Card"} for ${parsed.to.trim()}`
          : tpl?.name || "3D Holiday Card Draft",
        href: tpl && tpl.ready ? `/holiday-cards/${tpl.id}` : "/holiday-cards",
        previewImage: customPhoto || tpl?.previewImage || null,
        photoCount: customPhoto ? 1 : 0,
        accentBg: tpl?.accentBg || "#12291f",
        storageKeys: [key],
      });
    }
  } catch {}

  return drafts;
}

function DraftThumbnail({
  src,
  alt,
  category,
}: {
  src: string | null;
  alt: string;
  category: SavedDraftCard["category"];
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="flex flex-col items-center gap-1.5 text-[#5a483e]/75">
        {category === "Photo Booth" ? (
          <Camera className="h-8 w-8" />
        ) : category === "3D Holiday Card" ? (
          <Gift className="h-8 w-8" />
        ) : (
          <BookOpen className="h-8 w-8" />
        )}
        <span className="text-[11px] font-semibold">Saved Template Preview</span>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={(e) => {
        const el = e.currentTarget;
        if (!el.dataset.retried && src.startsWith("http")) {
          el.dataset.retried = "1";
          const sep = src.includes("?") ? "&" : "?";
          el.src = `${src}${sep}r=${Date.now()}`;
          return;
        }
        setFailed(true);
      }}
      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
    />
  );
}

export default function DraftsView() {
  useScrollMemory("drafts");
  const { user } = useAuth();
  const [drafts, setDrafts] = useState<SavedDraftCard[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [copiedTxId, setCopiedTxId] = useState<string | null>(null);

  useEffect(() => {
    setDrafts(scanSavedDrafts());
    setLoaded(true);
  }, []);

  const { data: cloudData, isLoading: isCloudLoading } = useQuery<{
    email: string | null;
    templates: CloudTemplateCard[];
  }>({
    queryKey: ["user-templates", user?.id ?? "guest"],
    enabled: PAYMENTS_ENABLED && Boolean(user?.id),
    staleTime: 30_000,
    queryFn: async () => {
      const authHeaders = await getAuthHeaders();
      const res = await fetch("/api/user/templates", {
        headers: authHeaders,
        cache: "no-store",
      });
      if (!res.ok) return { email: user?.email ?? null, templates: [] };
      const json = await res.json();
      return {
        email: json.email ?? user?.email ?? null,
        templates: Array.isArray(json.templates) ? json.templates : [],
      };
    },
  });

  const cloudTemplates = cloudData?.templates ?? [];

  const { data: historyData } = useQuery<PaymentHistoryResponse>({
    queryKey: ["payment-history", user?.id ?? "guest"],
    enabled: PAYMENTS_ENABLED && Boolean(user?.id),
    staleTime: 30_000,
    queryFn: async () => {
      const authHeaders = await getAuthHeaders();
      const res = await fetch("/api/payments/history", {
        headers: authHeaders,
        cache: "no-store",
      });
      if (!res.ok) {
        return { premiumAll: false, healed: false, unlockedTemplates: [], payments: [] };
      }
      const json = (await res.json()) as PaymentHistoryResponse;
      if (json.healed) {
        supabase.auth.refreshSession().catch(() => {});
      }
      return {
        premiumAll: Boolean(json.premiumAll),
        healed: Boolean(json.healed),
        unlockedTemplates: Array.isArray(json.unlockedTemplates) ? json.unlockedTemplates : [],
        payments: Array.isArray(json.payments) ? json.payments : [],
      };
    },
  });

  const unlockedTemplates = historyData?.unlockedTemplates ?? [];
  const paymentReceipts = historyData?.payments ?? [];

  const handleCopyTxId = async (txId: string) => {
    try {
      await navigator.clipboard.writeText(txId);
      setCopiedTxId(txId);
      toast.success("Receipt ID copied!");
      setTimeout(() => setCopiedTxId((cur) => (cur === txId ? null : cur)), 2000);
    } catch {
      toast.error("Could not copy receipt ID.");
    }
  };

  const handleCopyShareLink = async (item: CloudTemplateCard) => {
    try {
      const fullUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}${item.publicUrl}`
          : item.publicUrl;
      await navigator.clipboard.writeText(fullUrl);
      setCopiedSlug(item.slug);
      toast.success("Share link copied!");
      setTimeout(() => setCopiedSlug((cur) => (cur === item.slug ? null : cur)), 2000);
    } catch {
      toast.error("Could not copy link.");
    }
  };

  const handleDeleteDraft = (item: SavedDraftCard) => {
    try {
      for (const key of item.storageKeys) {
        localStorage.removeItem(key);
      }
    } catch {}
    setDrafts((prev) => prev.filter((d) => d.id !== item.id));
    toast.success(`Removed draft for "${item.templateName}"`);
  };

  const hasAnyContent =
    drafts.length > 0 ||
    cloudTemplates.length > 0 ||
    unlockedTemplates.length > 0 ||
    paymentReceipts.length > 0;

  return (
    <div className="min-h-screen bg-[#f7ebe6] text-[#362e2b] selection:bg-[#cf493e]/20 font-sans flex flex-col">
      <Navbar />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6e5c50] hover:text-[#4a0f17] transition-colors mb-2"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Home</span>
            </Link>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-[#2b1f1a] tracking-tight flex items-center gap-2.5">
              <FolderHeart className="h-7 w-7 text-[#cf493e]" />
              <span>My Saved Drafts</span>
            </h1>
            <p className="text-xs sm:text-sm text-[#6e5c50] mt-1">
              Every template you customize is automatically saved here so you can preview and continue anytime.
            </p>
          </div>

          <Link
            href="/templates"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#4a0f17] hover:bg-[#380b11] text-[#f9f3e7] text-xs font-bold shadow-xs transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#f7d56a]" />
            <span>Browse All Templates</span>
          </Link>
        </div>

        {/* Purchased Templates & Receipts (only shown when payments are enabled) */}
        {PAYMENTS_ENABLED && user && (unlockedTemplates.length > 0 || paymentReceipts.length > 0) && (
          <section className="mb-10 rounded-3xl bg-white border border-[#e6d6c5] shadow-[0_10px_30px_rgba(80,40,30,0.06)] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-700 flex items-center justify-center shrink-0">
                  <Crown className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#2b1f1a] leading-tight">
                    Unlocked Templates &amp; Receipts
                  </h2>
                  <p className="text-[11px] sm:text-xs text-[#6e5c50]">
                    Every template you unlock belongs to your account forever with unlimited saves and edits.
                  </p>
                </div>
              </div>
              {historyData?.premiumAll && (
                <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800">
                  All-Access Account
                </span>
              )}
            </div>

            {unlockedTemplates.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {unlockedTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-[#faf4ea] border border-[#e6d6c5] px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#2b1f1a] truncate">
                        {tpl.name}
                      </p>
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 mt-0.5">
                        <Check className="h-3 w-3" />
                        <span>Owned · Unlimited Access</span>
                      </span>
                    </div>
                    <Link
                      href={tpl.href}
                      className="shrink-0 px-3 py-1.5 rounded-full bg-[#4a0f17] hover:bg-[#380b11] text-[#f9f3e7] text-[11px] font-bold transition-colors"
                    >
                      Open
                    </Link>
                  </div>
                ))}
              </div>
            )}

            {paymentReceipts.length > 0 && (
              <div className="pt-2 border-t border-[#efe4d6]">
                <div className="flex items-center gap-1.5 mb-2.5 text-xs font-bold text-[#5a483e]">
                  <Receipt className="h-3.5 w-3.5 text-[#cf493e]" />
                  <span>Payment History</span>
                </div>
                <div className="divide-y divide-[#efe4d6] rounded-2xl border border-[#e6d6c5] overflow-hidden">
                  {paymentReceipts.map((receipt) => {
                    const dateLabel = receipt.createdAt
                      ? new Date(receipt.createdAt).toLocaleDateString("en-US", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })
                      : "";
                    const providerLabel =
                      receipt.provider === "aba_payway"
                        ? receipt.paymentType
                          ? `ABA PayWay · ${receipt.paymentType}`
                          : "ABA PayWay"
                        : receipt.provider === "vip_code"
                          ? "VIP Code"
                          : receipt.provider;

                    return (
                      <div
                        key={receipt.transactionId}
                        className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-white text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-[#2b1f1a] truncate">
                              {receipt.templateName}
                            </span>
                            {receipt.environment === "sandbox" && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold uppercase">
                                Test
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#7d6a5d] mt-0.5">
                            {providerLabel}
                            {dateLabel ? ` · ${dateLabel}` : ""}
                            {receipt.apv ? ` · APV ${receipt.apv}` : ""}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-extrabold text-[#2b1f1a] tabular-nums">
                            {receipt.amount > 0
                              ? `$${receipt.amount.toFixed(2)} ${receipt.currency}`
                              : "Free"}
                          </span>
                          {receipt.transactionId && (
                            <button
                              type="button"
                              onClick={() => handleCopyTxId(receipt.transactionId)}
                              title={`Copy receipt ID: ${receipt.transactionId}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#e5d7c4] text-[10px] font-semibold text-[#5a483e] hover:text-[#4a0f17] hover:bg-[#faf4ea] transition-colors cursor-pointer"
                            >
                              {copiedTxId === receipt.transactionId ? (
                                <>
                                  <Check className="h-3 w-3 text-emerald-600" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  <span>ID</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Cloud-Saved Account Templates (Strictly Isolated Per Signed-In User) */}
        {user && (isCloudLoading || cloudTemplates.length > 0) && (
          <section className="mb-10">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <Cloud className="h-4 w-4 text-[#cf493e]" />
                <h2 className="text-base sm:text-lg font-extrabold text-[#2b1f1a]">
                  Saved to Your Account
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#e6d6c5] text-[11px] font-semibold text-[#6e5c50]">
                  {user.email}
                </span>
              </div>
              {cloudTemplates.length > 0 && (
                <span className="text-xs font-semibold text-[#7d6a5d]">
                  {cloudTemplates.length} {cloudTemplates.length === 1 ? "template" : "templates"}
                </span>
              )}
            </div>

            {isCloudLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
                {Array.from({ length: 2 }).map((_, i) => (
                  <div
                    key={i}
                    className="rounded-3xl bg-white border border-[#e6d6c5] overflow-hidden shadow-xs"
                  >
                    <div className="aspect-[16/10] w-full bg-[#e8d9cb] animate-pulse" />
                    <div className="p-5 space-y-3">
                      <div className="h-5 w-44 rounded-lg bg-[#e6d6c5]/80 animate-pulse" />
                      <div className="h-9 w-full rounded-full bg-[#e6d6c5]/70 animate-pulse" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
                {cloudTemplates.map((item) => (
                  <div
                    key={item.id}
                    className="group flex flex-col rounded-3xl bg-white border border-[#e6d6c5] shadow-[0_10px_30px_rgba(80,40,30,0.08)] overflow-hidden hover:-translate-y-0.5 hover:shadow-[0_16px_36px_rgba(80,40,30,0.14)] transition-all"
                  >
                    <Link
                      href={item.publicUrl}
                      className="relative aspect-[16/10] w-full overflow-hidden flex items-center justify-center"
                      style={{ backgroundColor: item.accentBg }}
                    >
                      <DraftThumbnail
                        src={item.previewImage}
                        alt={item.templateName}
                        category={item.category}
                      />

                      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-white/92 backdrop-blur-xs text-[10px] font-bold uppercase tracking-wider text-[#2b1f1a] shadow-xs">
                        {item.category}
                      </span>

                      {item.photoCount > 0 && (
                        <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/60 text-white text-[10px] font-semibold backdrop-blur-xs">
                          <ImageIcon className="h-3 w-3" />
                          {item.photoCount} {item.photoCount === 1 ? "photo" : "photos"}
                        </span>
                      )}
                    </Link>

                    <div className="p-5 flex flex-col flex-1 justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#cf493e] truncate">
                          {item.templateName}
                        </p>
                        <h3 className="text-base font-extrabold text-[#2b1f1a] truncate mt-0.5">
                          {item.title}
                        </h3>
                      </div>

                      <div className="flex items-center gap-2">
                        <Link
                          href={item.publicUrl}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full bg-[#4a0f17] hover:bg-[#380b11] text-[#f9f3e7] text-xs font-bold transition-colors"
                        >
                          <span>Open Link</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleCopyShareLink(item)}
                          aria-label={`Copy share link for ${item.title}`}
                          title="Copy share link"
                          className="p-2.5 rounded-full border border-[#e5d7c4] text-[#5a483e] hover:text-[#4a0f17] hover:border-[#4a0f17]/30 hover:bg-[#faf4ea] transition-colors cursor-pointer shrink-0"
                        >
                          {copiedSlug === item.slug ? (
                            <Check className="h-4 w-4 text-emerald-600" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Saved Draft Cards Grid */}
        {drafts.length > 0 && cloudTemplates.length > 0 && (
          <div className="flex items-center gap-2 mb-4">
            <FolderHeart className="h-4 w-4 text-[#7d6a5d]" />
            <h2 className="text-base sm:text-lg font-extrabold text-[#2b1f1a]">
              In-Progress Drafts (This Device)
            </h2>
          </div>
        )}

        {!loaded ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="rounded-3xl bg-white border border-[#e6d6c5] overflow-hidden shadow-xs"
              >
                <div className="aspect-[16/10] w-full bg-[#e8d9cb] animate-pulse" />
                <div className="p-5 space-y-3">
                  <div className="h-5 w-44 rounded-lg bg-[#e6d6c5]/80 animate-pulse" />
                  <div className="h-9 w-full rounded-full bg-[#e6d6c5]/70 animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        ) : drafts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {drafts.map((draft) => (
              <div
                key={draft.id}
                className="group flex flex-col rounded-3xl bg-white border border-[#e6d6c5] shadow-[0_10px_30px_rgba(80,40,30,0.08)] overflow-hidden hover:-translate-y-0.5 hover:shadow-[0_16px_36px_rgba(80,40,30,0.14)] transition-all"
              >
                {/* Preview Thumbnail */}
                <Link
                  href={draft.href}
                  className="relative aspect-[16/10] w-full overflow-hidden flex items-center justify-center"
                  style={{ backgroundColor: draft.accentBg }}
                >
                  <DraftThumbnail
                    src={draft.previewImage}
                    alt={draft.templateName}
                    category={draft.category}
                  />

                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-white/92 backdrop-blur-xs text-[10px] font-bold uppercase tracking-wider text-[#2b1f1a] shadow-xs">
                    {draft.category}
                  </span>

                  {draft.photoCount > 0 && (
                    <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/60 text-white text-[10px] font-semibold backdrop-blur-xs">
                      <ImageIcon className="h-3 w-3" />
                      {draft.photoCount} {draft.photoCount === 1 ? "photo" : "photos"}
                    </span>
                  )}
                </Link>

                {/* Details + Actions */}
                <div className="p-5 flex flex-col flex-1 justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#cf493e] truncate">
                      {draft.templateName}
                    </p>
                    <h2 className="text-base font-extrabold text-[#2b1f1a] truncate mt-0.5">
                      {draft.customTitle}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href={draft.href}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full bg-[#4a0f17] hover:bg-[#380b11] text-[#f9f3e7] text-xs font-bold transition-colors"
                    >
                      <span>Continue Editing</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDeleteDraft(draft)}
                      aria-label={`Delete draft for ${draft.templateName}`}
                      title="Delete saved draft"
                      className="p-2.5 rounded-full border border-[#e5d7c4] text-[#7d6a5d] hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : !hasAnyContent && !isCloudLoading ? (
          <div className="max-w-lg mx-auto rounded-3xl bg-[#faf4ea] border border-[#e5d7c4] p-8 sm:p-10 text-center space-y-3 shadow-xs">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-[#cf493e]/10 text-[#cf493e] flex items-center justify-center">
              <FolderHeart className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-extrabold text-[#2b1f1a]">No saved drafts yet</h2>
            <p className="text-xs sm:text-sm text-[#6e5c50] leading-relaxed">
              Open any Scrapbook, 3D Flipbook, or Photo Booth strip and add a photo or edit text — your preview draft will automatically appear here.
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
              <Link
                href="/templates"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#4a0f17] hover:bg-[#380b11] text-[#f9f3e7] text-xs font-bold transition-colors"
              >
                <span>Explore Templates</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/photo-booth"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-white hover:bg-[#faf4ea] text-[#cf493e] border border-[#e5d7c4] text-xs font-bold transition-colors"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>Photo Booth</span>
              </Link>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
