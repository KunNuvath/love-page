import { NextResponse } from "next/server";
import { supabase } from "@/src/lib/supabase";
import { checkRateLimit, getClientIp } from "@/src/lib/security";
import { guestbookPostSchema } from "@/src/lib/validation";

export const dynamic = "force-dynamic";

export interface GuestbookEntry {
  id: string;
  page_slug: string;
  author_name: string;
  message: string;
  emoji: string;
  created_at: string;
}

const guestbookCache: Record<string, GuestbookEntry[]> = {};

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`guestbook:${ip}`, { limit: 10, windowMs: 60_000 });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "You're posting notes too quickly. Please wait a moment." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = guestbookPostSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid guestbook note." },
        { status: 400 }
      );
    }

    const { slug, author_name, message, emoji } = parsed.data;

    const newEntry: GuestbookEntry = {
      id: `gb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      page_slug: slug,
      author_name: author_name || "Secret Admirer",
      message,
      emoji: emoji || "💌",
      created_at: new Date().toISOString(),
    };

    if (!guestbookCache[slug]) {
      guestbookCache[slug] = [];
    }
    guestbookCache[slug].unshift(newEntry);
    if (guestbookCache[slug].length > 100) {
      guestbookCache[slug] = guestbookCache[slug].slice(0, 100);
    }

    try {
      const channel = supabase.channel(`love-page:${slug}`);
      channel
        .send({
          type: "broadcast",
          event: "new_guestbook_entry",
          payload: newEntry,
        })
        .catch(() => {});
    } catch {
      // Broadcast fallback
    }

    return NextResponse.json({
      success: true,
      entry: newEntry,
    });
  } catch (error: unknown) {
    console.error("API /api/guestbook POST error:", error);
    return NextResponse.json(
      { error: "Failed to add guestbook note" },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const slug = searchParams.get("slug")?.trim() || "";

    if (!slug || !/^[a-zA-Z0-9_-]{1,80}$/.test(slug)) {
      return NextResponse.json(
        { error: "Valid slug parameter is required" },
        { status: 400 }
      );
    }

    const entries = guestbookCache[slug] || [
      {
        id: "default_1",
        page_slug: slug,
        author_name: "LovePage Studio",
        message: "This keepsake is filled with pure warmth & lovely memories! ✨💖",
        emoji: "🌸",
        created_at: new Date(Date.now() - 3600000).toISOString(),
      },
    ];

    return NextResponse.json({ success: true, slug, entries });
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch guestbook notes" },
      { status: 500 }
    );
  }
}
