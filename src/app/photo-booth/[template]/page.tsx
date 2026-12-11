import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PhotoBoothEditor from "@/src/components/photo-booth/PhotoBoothEditor";
import { photoBoothFontVars } from "@/src/components/photo-booth/fonts";
import { PHOTO_BOOTH_TEMPLATES, getPhotoBoothTemplate } from "@/src/lib/photo-booth";

export function generateStaticParams() {
  return PHOTO_BOOTH_TEMPLATES.map((t) => ({ template: t.id }));
}

export const dynamicParams = false;

export function generateMetadata({ params }: { params: { template: string } }): Metadata {
  const t = getPhotoBoothTemplate(params.template);
  if (!t) return { title: "Photo Booth" };
  return {
    title: `${t.name} Photo Strip`,
    description: t.tagline,
    alternates: { canonical: `/photo-booth/${t.id}` },
  };
}

export default function PhotoBoothTemplatePage({ params }: { params: { template: string } }) {
  const t = getPhotoBoothTemplate(params.template);
  if (!t) notFound();
  return (
    <div className={photoBoothFontVars}>
      <PhotoBoothEditor templateId={t.id} />
    </div>
  );
}
