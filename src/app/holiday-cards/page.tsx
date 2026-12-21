import type { Metadata } from "next";
import HolidayCardGallery from "@/src/components/holiday-cards/HolidayCardGallery";

export const metadata: Metadata = {
  title: "3D Holiday Cards — Interactive Pop-Up Cards | LovePage",
  description:
    "Create and share interactive 3D die-cut pop-up holiday cards with a moving toy train, glowing lights, personal message, and Polaroid photo — 100% free.",
  openGraph: {
    title: "3D Holiday Cards — Interactive Pop-Up Cards | LovePage",
    description:
      "Send a 3D pop-up holiday card with a moving toy train, glowing winter village, personal note, and photo.",
    images: ["/holiday-cards/merry-christmas-preview.jpg"],
  },
};

export default function HolidayCardsPage() {
  return <HolidayCardGallery />;
}
