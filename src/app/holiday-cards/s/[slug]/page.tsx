import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadHolidayCard } from "@/src/lib/holiday-card-server";
import HolidayCardShareView from "@/src/components/holiday-cards/HolidayCardShareView";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const loaded = await loadHolidayCard(params.slug);
  if (!loaded) {
    return { title: "3D Holiday Card — LovePage" };
  }
  const { template, data } = loaded;
  const title = data.to
    ? `A 3D ${template.name} Card for ${data.to} — LovePage`
    : `${template.name} 3D Holiday Card — LovePage`;
  const description = data.from
    ? `From ${data.from} — tap to open your interactive 3D pop-up holiday card.`
    : "Tap to open your interactive 3D pop-up holiday card on LovePage.";
  const ogImage =
    (data.photo && data.photo !== "sample" ? data.photo : null) ||
    template.previewImage ||
    undefined;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: ogImage ? [ogImage] : undefined,
    },
  };
}

export default async function SharedHolidayCardPage({
  params,
}: {
  params: { slug: string };
}) {
  const loaded = await loadHolidayCard(params.slug);
  if (!loaded) notFound();

  return (
    <HolidayCardShareView template={loaded.template} data={loaded.data} />
  );
}
