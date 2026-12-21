import type { Metadata } from "next";
import { notFound } from "next/navigation";
import HolidayCardEditor from "@/src/components/holiday-cards/HolidayCardEditor";
import {
  HOLIDAY_CARD_TEMPLATES,
  getHolidayCardTemplate,
} from "@/src/lib/holiday-card";

export function generateStaticParams() {
  return HOLIDAY_CARD_TEMPLATES.filter((t) => t.ready).map((t) => ({
    template: t.id,
  }));
}

export function generateMetadata({
  params,
}: {
  params: { template: string };
}): Metadata {
  const tpl = getHolidayCardTemplate(params.template);
  if (!tpl || !tpl.ready) return { title: "3D Holiday Card — LovePage" };
  return {
    title: `${tpl.name} (Vol. ${tpl.vol}) — 3D Holiday Card | LovePage`,
    description: tpl.tagline,
    openGraph: {
      title: `${tpl.name} — Interactive 3D Holiday Card`,
      description: tpl.tagline,
      images: tpl.previewImage ? [tpl.previewImage] : undefined,
    },
  };
}

export default function HolidayCardTemplatePage({
  params,
}: {
  params: { template: string };
}) {
  const tpl = getHolidayCardTemplate(params.template);
  if (!tpl || !tpl.ready) notFound();

  return <HolidayCardEditor template={tpl} />;
}
