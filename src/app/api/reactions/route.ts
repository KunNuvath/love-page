import { NextResponse } from "next/server";
import { supabase } from "@/src/lib/supabase";
import { checkRateLimit, getClientIp } from "@/src/lib/security";
import { reactionPostSchema } from "@/src/lib/validation";

export const dynamic = "force-dynamic";

const reactionStore: Record<string, Record<string, number>> = {};

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`reactions:${ip}`, { limit: 60, windowMs: 60_000 });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many reactions. Slow down a tiny bit!" },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = reactionPostSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid reaction payload." },
        { status: 400 }
      );
    }

    const { slug, emoji, senderName } = parsed.data;

    if (!reactionStore[slug]) {
      reactionStore[slug] = {
        heart: 0,
        sparkle: 0,
        kiss: 0,
        fire: 0,
        cupcake: 0,
        star: 0,
      };
    }

    reactionStore[slug][emoji] = (reactionStore[slug][emoji] || 0) + 1;

    try {
      const channel = supabase.channel(`love-page:${slug}`);
      channel
        .send({
          type: "broadcast",
          event: "reaction",
          payload: {
            emoji,
            senderName: senderName || "Someone",
            timestamp: Date.now(),
            count: reactionStore[slug][emoji],
          },
        })
        .catch(() => {});
    } catch {
      // Broadcast fallback
    }

    return NextResponse.json({
      success: true,
      emoji,
      count: reactionStore[slug][emoji],
      allReactions: reactionStore[slug],
    });
  } catch (error: unknown) {
    console.error("API /api/reactions error:", error);
    return NextResponse.json(
      { error: "Failed to record reaction" },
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

    const reactions = reactionStore[slug] || {
      heart: 12,
      sparkle: 8,
      kiss: 5,
      fire: 4,
      cupcake: 3,
      star: 7,
    };

    return NextResponse.json({ success: true, slug, reactions });
  } catch {
    return NextResponse.json(
      { error: "Failed to get reactions" },
      { status: 500 }
    );
  }
}
