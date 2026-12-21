export type PhotoBoothTemplateId =
  | "denim-lace"
  | "burgundy-leather"
  | "espresso-dots"
  | "maroon-birthday"
  | "christmas-booth"
  | "vintage-stamp"
  | "memories-strip"
  | "woven-polaroids"
  | "travel-notebook"
  | "burgundy-scrapbook"
  | "holiday-memories"
  | "christmas-gingham"
  | "santas-list";

export interface PhotoBoothTextField {
  key: string;
  label: string;
  defaultValue: string;
}

export interface PhotoBoothTemplate {
  id: PhotoBoothTemplateId;
  vol: string;
  name: string;
  tagline: string;
  ratio: string;
  width: number;
  height: number;
  photoCount: number;
  defaultPhotos: string[];
  textFields: PhotoBoothTextField[];
  /** Card background used in the gallery */
  cardBg: string;
}

const u = (id: string, w = 400) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80`;

export const PHOTO_BOOTH_TEMPLATES: PhotoBoothTemplate[] = [
  {
    id: "denim-lace",
    vol: "01",
    name: "Denim Lace",
    tagline: "Mustard-gold tilted strip on woven denim with crochet stars & eyelet lace.",
    ratio: "9:16",
    width: 360,
    height: 640,
    photoCount: 4,
    defaultPhotos: [
      u("photo-1529156069898-49953e39b3ac"),
      u("photo-1517841905240-472988babdf9"),
      u("photo-1524504388940-b1c1722653e1"),
      u("photo-1511632765486-a01980e01a18"),
    ],
    textFields: [
      {
        key: "caption",
        label: "Caption",
        defaultValue:
          "Cheers to the friends\nwho turn mundane\nweekends into legendary\nmemories.",
      },
    ],
    cardBg: "#1c3866",
  },
  {
    id: "burgundy-leather",
    vol: "02",
    name: "Burgundy Leather",
    tagline: "Classic 4-photo strip on pebbled wine leather with a floral lace ribbon.",
    ratio: "4:5",
    width: 400,
    height: 500,
    photoCount: 4,
    defaultPhotos: [
      u("photo-1518199266791-5375a83190b7", 600),
      u("photo-1522673607200-164d1b6ce486", 600),
      u("photo-1511920170033-f8396924c348", 600),
      u("photo-1516483638261-f4dbaf036963", 600),
    ],
    textFields: [
      { key: "caption", label: "Caption", defaultValue: "happy\nbirthday\nto me!" },
    ],
    cardBg: "#4a0e13",
  },
  {
    id: "espresso-dots",
    vol: "03",
    name: "Espresso Dots",
    tagline: "Buttercream frame on espresso brown with scattered polka dots.",
    ratio: "2:3",
    width: 360,
    height: 540,
    photoCount: 4,
    defaultPhotos: [
      u("photo-1515886657613-9f3515b0c78f", 600),
      u("photo-1544716278-ca5e3f4abd8c", 600),
      u("photo-1509631179647-0177331693ae", 600),
      u("photo-1528825871115-3581a5387919", 600),
    ],
    textFields: [],
    cardBg: "#3f3630",
  },
  {
    id: "maroon-birthday",
    vol: "04",
    name: "Maroon 2×4 Birthday",
    tagline: "Double-column 8-photo strip with date stamp, script footer & cake doodle.",
    ratio: "4:5",
    width: 400,
    height: 500,
    photoCount: 8,
    defaultPhotos: [
      u("photo-1522673607200-164d1b6ce486", 600),
      u("photo-1518199266791-5375a83190b7", 600),
      u("photo-1511895426328-dc8714191300", 600),
      u("photo-1469854523086-cc02fe5d8800", 600),
      u("photo-1507525428034-b723cf961d3e", 600),
      u("photo-1516483638261-f4dbaf036963", 600),
      u("photo-1475503572774-15a45e5d60b9", 600),
      u("photo-1542037104857-ffbb0b9155fb", 600),
    ],
    textFields: [
      { key: "date", label: "Date", defaultValue: "27\n-\n09" },
      { key: "caption", label: "Caption", defaultValue: "happy birthday\nto me!" },
    ],
    cardBg: "#4a1013",
  },
  {
    id: "christmas-booth",
    vol: "05",
    name: "Christmas 6-Cut",
    tagline: "Forest-green chunky knit 2×3 booth with knitted hearts, golden bells, teddy bear & festive sticker.",
    ratio: "2:3",
    width: 440,
    height: 660,
    photoCount: 6,
    defaultPhotos: [
      u("photo-1513297887119-d46091b24bfa", 500),
      u("photo-1543589077-47d81606c1bf", 500),
      u("photo-1512389142860-9c449e58a543", 500),
      u("photo-1482517967863-00e15c9b44be", 500),
      u("photo-1545048702-79362596cdc9", 500),
      u("photo-1511268011861-691ed210aae8", 500),
    ],
    textFields: [
      { key: "brand", label: "Title", defaultValue: "Merry Christmas" },
      { key: "date", label: "Date", defaultValue: "2025.12.23" },
    ],
    cardBg: "#15301c",
  },
  {
    id: "vintage-stamp",
    vol: "06",
    name: "Vintage Stamp Birthday",
    tagline: "Aged kraft card with 3 burgundy postage stamps, satin bow, floral button & script birthday title.",
    ratio: "9:16",
    width: 360,
    height: 640,
    photoCount: 3,
    defaultPhotos: [
      u("photo-1502086223501-7ea6ecd79368", 500),
      u("photo-1516627145497-ae6968895b74", 500),
      u("photo-1511895426328-dc8714191300", 500),
    ],
    textFields: [
      { key: "happy", label: "Top word", defaultValue: "Happy" },
      { key: "birthday", label: "Script word", defaultValue: "birthday" },
    ],
    cardBg: "#6e5a40",
  },
  {
    id: "memories-strip",
    vol: "07",
    name: "Memories Film Strip",
    tagline: "Darkroom film negative strip with 4 photo frames, clover cutouts, retro pink headline & frame numbers.",
    ratio: "9:16",
    width: 360,
    height: 640,
    photoCount: 4,
    defaultPhotos: [
      u("photo-1518199266791-5375a83190b7", 500),
      u("photo-1490750967868-88aa4486c946", 500),
      u("photo-1517841905240-472988babdf9", 500),
      u("photo-1526047932273-341f2a7631f9", 500),
    ],
    textFields: [
      { key: "headline", label: "Headline", defaultValue: "You look\nlike the\nrest of\nmy life" },
      { key: "num1", label: "Number 01", defaultValue: "01" },
      { key: "num2", label: "Number 02", defaultValue: "02" },
      { key: "num3", label: "Number 03", defaultValue: "03" },
      { key: "num4", label: "Number 04", defaultValue: "04" },
      { key: "footer", label: "Footer", defaultValue: "Memories Photobooth Strips" },
    ],
    cardBg: "#241b1c",
  },
  {
    id: "woven-polaroids",
    vol: "08",
    name: "Woven Polaroids",
    tagline: "Three stacked matte Polaroids with kraft photo corners on chocolate woven polka-dot burlap.",
    ratio: "9:16",
    width: 360,
    height: 640,
    photoCount: 3,
    defaultPhotos: [
      u("photo-1516589178581-6cd7833ae3b2", 640),
      u("photo-1522673607200-164d1b6ce486", 640),
      u("photo-1518199266791-5375a83190b7", 640),
    ],
    textFields: [],
    cardBg: "#3c2012",
  },
  {
    id: "travel-notebook",
    vol: "09",
    name: "Travel Notebook",
    tagline: "Cold-press cotton travel collage with tilted Polaroids, Nazar charm, 3D Turkish coffee, sesame simit & doodles.",
    ratio: "9:16",
    width: 360,
    height: 640,
    photoCount: 2,
    defaultPhotos: [
      u("photo-1524231757912-21f4fe3a7200", 640),
      u("photo-1541432901042-2d8bd64b4a9b", 640),
    ],
    textFields: [
      { key: "caption", label: "Caption", defaultValue: "my travel\nnotebook" },
    ],
    cardBg: "#3b3730",
  },
  {
    id: "burgundy-scrapbook",
    vol: "10",
    name: "Burgundy Scrapbook",
    tagline:
      "3-photo vintage strip on stitched wine cardstock with torn love letters, pressed flower, washi tape & paper daisy.",
    ratio: "9:16",
    width: 360,
    height: 640,
    photoCount: 3,
    defaultPhotos: [
      "/photo-booth/vol10/photo-1.jpg",
      "/photo-booth/vol10/photo-2.jpg",
      "/photo-booth/vol10/photo-3.jpg",
    ],
    textFields: [],
    cardBg: "#6e1f2d",
  },
  {
    id: "holiday-memories",
    vol: "11",
    name: "Holiday Memories",
    tagline:
      "Olive-sage striped cotton paper with a perforated postage-stamp strip, translucent vintage moths, embossed envelope & 3D crimson wax seal.",
    ratio: "1:3",
    width: 390,
    height: 1150,
    photoCount: 4,
    defaultPhotos: [
      u("photo-1513297887119-d46091b24bfa", 600),
      u("photo-1543589077-47d81606c1bf", 600),
      u("photo-1512389142860-9c449e58a543", 600),
      u("photo-1482517967863-00e15c9b44be", 600),
    ],
    textFields: [
      { key: "line1", label: "Title Line 1", defaultValue: "Holiday" },
      { key: "line2", label: "Title Line 2", defaultValue: "Memories" },
    ],
    cardBg: "#51603f",
  },
  {
    id: "christmas-gingham",
    vol: "12",
    name: "Christmas Gingham",
    tagline:
      "Woven red gingham & hand-cut parchment collage with 3 burgundy Polaroids, watercolor stockings, carousel, tree & editable kraft gift tag.",
    ratio: "9:16",
    width: 360,
    height: 640,
    photoCount: 3,
    defaultPhotos: [
      u("photo-1512389142860-9c449e58a543", 640),
      u("photo-1543589077-47d81606c1bf", 640),
      u("photo-1513297887119-d46091b24bfa", 640),
    ],
    textFields: [
      { key: "tag", label: "Gift Tag", defaultValue: "'tis\nthe\ndamn\nseason" },
    ],
    cardBg: "#500e15",
  },
  {
    id: "santas-list",
    vol: "13",
    name: "Santa's List",
    tagline:
      "Fair Isle knitted wool sweater with a tilted 4-photo vintage Santa's List postcard, postal stamp, 1950s Santa & 3D Merry Christmas script.",
    ratio: "9:16",
    width: 360,
    height: 640,
    photoCount: 4,
    defaultPhotos: [
      u("photo-1512389142860-9c449e58a543", 600),
      u("photo-1543589077-47d81606c1bf", 600),
      u("photo-1513297887119-d46091b24bfa", 600),
      u("photo-1482517967863-00e15c9b44be", 600),
    ],
    textFields: [
      { key: "script", label: "Banner Script", defaultValue: "Flicker" },
      { key: "naughty", label: "Note", defaultValue: "Naughty or\n?" },
      { key: "col1", label: "Column 1", defaultValue: "NAME" },
      { key: "col2", label: "Column 2", defaultValue: "D.O.B" },
      { key: "col3", label: "Column 3", defaultValue: "ADDRESS" },
      { key: "brand", label: "Brand", defaultValue: "Foto.Flicker" },
    ],
    cardBg: "#114238",
  },
];

export function getPhotoBoothTemplate(id: string): PhotoBoothTemplate | undefined {
  return PHOTO_BOOTH_TEMPLATES.find((t) => t.id === id);
}

export interface PhotoBoothSong {
  src: string;
  title: string;
  albumArt?: string;
}

export interface PhotoBoothState {
  photos: string[];
  texts: Record<string, string>;
  song?: PhotoBoothSong | null;
}

export interface StoredPhotoBooth {
  templateId: PhotoBoothTemplateId;
  photos: string[];
  texts: Record<string, string>;
  song: PhotoBoothSong | null;
}

export function getDefaultPhotoBoothState(t: PhotoBoothTemplate): PhotoBoothState {
  return {
    photos: [...t.defaultPhotos],
    texts: Object.fromEntries(t.textFields.map((f) => [f.key, f.defaultValue])),
    song: null,
  };
}

function isSafeUrl(url: string): boolean {
  const s = url.trim();
  return (
    s.startsWith("https://") ||
    s.startsWith("http://") ||
    s.startsWith("data:image/") ||
    s.startsWith("/")
  );
}

export function sanitizePhotoBoothPayload(raw: unknown): StoredPhotoBooth | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const templateId = typeof obj.templateId === "string" ? obj.templateId : "";
  const tpl = getPhotoBoothTemplate(templateId);
  if (!tpl) return null;

  const rawPhotos = Array.isArray(obj.photos) ? obj.photos : [];
  const photos = tpl.defaultPhotos.map((fallback, i) => {
    const candidate = rawPhotos[i];
    if (typeof candidate === "string" && candidate.length > 0 && candidate.length < 3_000_000 && isSafeUrl(candidate)) {
      return candidate;
    }
    return fallback;
  });

  const rawTexts = obj.texts && typeof obj.texts === "object" ? (obj.texts as Record<string, unknown>) : {};
  const texts: Record<string, string> = {};
  for (const field of tpl.textFields) {
    const v = rawTexts[field.key];
    texts[field.key] = typeof v === "string" ? v.slice(0, 220) : field.defaultValue;
  }

  let song: PhotoBoothSong | null = null;
  if (obj.song && typeof obj.song === "object") {
    const sObj = obj.song as Record<string, unknown>;
    const src = typeof sObj.src === "string" ? sObj.src.trim() : "";
    const title = typeof sObj.title === "string" ? sObj.title.trim().slice(0, 120) : "";
    const albumArt =
      typeof sObj.albumArt === "string" && isSafeUrl(sObj.albumArt) ? sObj.albumArt.trim() : undefined;
    if (src && (src.startsWith("https://") || src.startsWith("http://") || src.startsWith("/"))) {
      song = { src, title: title || "Selected Song", albumArt };
    }
  }

  return {
    templateId: tpl.id,
    photos,
    texts,
    song,
  };
}
