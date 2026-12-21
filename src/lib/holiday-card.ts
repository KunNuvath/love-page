export type HolidayCardTemplateId =
  | "merry-christmas"
  | "happy-holidays"
  | "happy-new-year";

export type HolidayCardStageTpl = "christmas" | "holidays" | "newyear";

export interface HolidayCardTemplate {
  id: HolidayCardTemplateId;
  stageTpl: HolidayCardStageTpl;
  vol: "01" | "02" | "03";
  totalVols: 3;
  name: string;
  tagline: string;
  description: string;
  ready: boolean;
  accentBg: string;
  previewImage: string | null;
  highlights: string[];
  defaultTo: string;
  defaultFrom: string;
  defaultMsg: string;
}

export interface HolidayCardSong {
  src: string;
  title: string;
  albumArt?: string;
}

export interface HolidayCardState {
  to: string;
  from: string;
  msg: string;
  /** Optional photo URL (Supabase Storage URL, `"sample"`, or `null`). */
  photo: string | null;
  /** Optional background song (searched track or uploaded MP3). */
  song: HolidayCardSong | null;
}

export interface StoredHolidayCard extends HolidayCardState {
  type: "holiday-card";
  templateId: HolidayCardTemplateId;
}

export const HOLIDAY_CARD_TEMPLATES: HolidayCardTemplate[] = [
  {
    id: "merry-christmas",
    stageTpl: "christmas",
    vol: "01",
    totalVols: 3,
    name: "Merry Christmas",
    tagline:
      "Die-cut 3D pop-up winter village with a moving toy train, Santa's sleigh, glowing lights & personal photo.",
    description:
      "A warm 3D die-cut Christmas pop-up card resting on a wooden mantel at night. Open the gold-foiled cover to reveal a layered snowy village with a circling toy train, waving bear, glowing cottage windows, falling snow, your handwritten message, and an optional Polaroid snapshot.",
    ready: true,
    accentBg: "#12291f",
    previewImage: "/holiday-cards/merry-christmas-preview.jpg",
    highlights: [
      "Interactive 3D pop-up winter village & moving toy train",
      "Tap the sky for Santa's sleigh, or tap bear, fox, tree & snowman",
      "Custom note, Polaroid photo & background holiday song",
    ],
    defaultTo: "Ana",
    defaultFrom: "Sam",
    defaultMsg:
      "Wishing you a cozy Christmas full of good food, long naps and the people you love. Can't wait to see you in the new year!",
  },
  {
    id: "happy-holidays",
    stageTpl: "holidays",
    vol: "02",
    totalVols: 3,
    name: "Happy Holidays",
    tagline:
      "Die-cut 3D skating pond under shimmering northern lights with gliding skaters, swaying lanterns & snowy owl.",
    description:
      "A tranquil 3D die-cut winter twilight card resting on a wooden table at night. Open the silver-foiled snowflake cover to reveal a frozen skating pond beneath living northern lights, gliding penguin & spinning bunny skaters, warm hanging lanterns, a log cabin, a snowy owl, your handwritten message, Polaroid photo, and optional song.",
    ready: true,
    accentBg: "#132934",
    previewImage: "/holiday-cards/happy-holidays-preview.jpg",
    highlights: [
      "Interactive 3D skating pond with penguin & spinning bunny skaters",
      "Tap the aurora sky for shooting stars, or tap deer, owl & glowing lanterns",
      "Custom note, Polaroid photo & background holiday song",
    ],
    defaultTo: "Ana",
    defaultFrom: "Sam",
    defaultMsg:
      "Happy holidays! Wishing you warm drinks, slow mornings and a little snow on the windows. So glad we got to spend this year together.",
  },
  {
    id: "happy-new-year",
    stageTpl: "newyear",
    vol: "03",
    totalVols: 3,
    name: "Happy New Year",
    tagline: "3D rooftop midnight celebration with ferris wheel & fireworks.",
    description:
      "A midnight skyline pop-up rooftop party with a turning ferris wheel, countdown clock tower, and gold-foil fireworks.",
    ready: false,
    accentBg: "#1c1830",
    previewImage: null,
    highlights: [
      "Vol. 03 of 3 · Coming Soon",
      "Midnight countdown clock & fireworks",
      "Spinning ferris wheel & rooftop balloons",
    ],
    defaultTo: "Ana",
    defaultFrom: "Sam",
    defaultMsg:
      "Happy New Year! Here's to more late dinners, long walks and big plans ahead. Thank you for making this year so good.",
  },
];

export const LIVE_HOLIDAY_CARD_TEMPLATES = HOLIDAY_CARD_TEMPLATES.filter(
  (t) => t.ready
);

export function getHolidayCardTemplate(
  id: string
): HolidayCardTemplate | undefined {
  return HOLIDAY_CARD_TEMPLATES.find((t) => t.id === id);
}

export function getDefaultHolidayCardState(
  template: HolidayCardTemplate
): HolidayCardState {
  return {
    to: template.defaultTo,
    from: template.defaultFrom,
    msg: template.defaultMsg,
    photo: "sample",
    song: null,
  };
}

function sanitizeSafeHttpOrRelativeUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/")
  ) {
    return trimmed;
  }
  return null;
}

function sanitizeSong(raw: unknown): HolidayCardSong | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const src = sanitizeSafeHttpOrRelativeUrl(obj.src);
  if (!src) return null;
  const title =
    typeof obj.title === "string" && obj.title.trim()
      ? obj.title.trim().slice(0, 120)
      : "Selected Song";
  const albumArt = sanitizeSafeHttpOrRelativeUrl(obj.albumArt) || undefined;
  return { src, title, albumArt };
}

function sanitizePhotoUrl(raw: unknown): string | null {
  if (raw === null || raw === undefined || raw === "") return null;
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed === "sample") return "sample";
  if (trimmed.length > 2048) return null;
  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/photos/") ||
    trimmed.startsWith("/holiday-cards/")
  ) {
    return trimmed;
  }
  return null;
}

export function sanitizeHolidayCardPayload(
  raw: unknown
): StoredHolidayCard | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const templateId = typeof obj.templateId === "string" ? obj.templateId.trim() : "";
  const template = getHolidayCardTemplate(templateId);
  if (!template || !template.ready) return null;

  const to =
    typeof obj.to === "string" ? obj.to.trim().slice(0, 40) : "";
  const from =
    typeof obj.from === "string" ? obj.from.trim().slice(0, 40) : "";
  const msg =
    typeof obj.msg === "string" ? obj.msg.trim().slice(0, 500) : "";

  if (!msg) return null;

  const photo = sanitizePhotoUrl(obj.photo);
  const song = sanitizeSong(obj.song);

  return {
    type: "holiday-card",
    templateId: template.id,
    to,
    from,
    msg,
    photo,
    song,
  };
}
