import type { Metadata } from "next";
import PhotoBoothGallery from "@/src/components/photo-booth/PhotoBoothGallery";

export const metadata: Metadata = {
  title: "Photo Booth Strips",
  description:
    "Pick a vintage photo booth strip template — Denim Lace, Burgundy Leather, Espresso Dots, Holiday Memories, Christmas Gingham or Santa's List — and fill it with your own photos.",
  alternates: { canonical: "/photo-booth" },
};

export default function PhotoBoothGalleryPage() {
  return <PhotoBoothGallery />;
}
