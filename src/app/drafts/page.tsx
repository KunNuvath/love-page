import type { Metadata } from "next";
import DraftsView from "@/src/components/drafts/DraftsView";

export const metadata: Metadata = {
  title: "My Drafts",
  description:
    "Resume your saved LovePage scrapbook, 3D flipbook, and Photo Booth drafts right where you left off.",
  robots: { index: false, follow: true },
};

export default function DraftsPage() {
  return <DraftsView />;
}
