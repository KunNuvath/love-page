import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PhotoBoothShareView from "@/src/components/photo-booth/PhotoBoothShareView";
import { photoBoothFontVars } from "@/src/components/photo-booth/fonts";
import { loadPhotoBooth } from "@/src/lib/photo-booth-server";

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const loaded = await loadPhotoBooth(params.slug);
  if (!loaded) return { title: "Photo Strip Not Found" };
  return {
    title: `${loaded.template.name} — LovePage Photo Booth`,
    description: "Open this handmade photo booth strip keepsake on LovePage.",
    openGraph: loaded.page.image_url
      ? { images: [{ url: loaded.page.image_url }] }
      : undefined,
  };
}

export default async function SharedPhotoBoothPage({
  params,
}: {
  params: { slug: string };
}) {
  const loaded = await loadPhotoBooth(params.slug);
  if (!loaded) notFound();

  return (
    <div className={photoBoothFontVars}>
      <PhotoBoothShareView data={loaded.data} />
    </div>
  );
}
