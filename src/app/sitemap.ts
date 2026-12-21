import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://www.lovepage.site";
  const now = new Date();

  const routes = [
    "",
    "/templates",
    "/scrapbook",
    "/book",
    "/adventure",
    "/album",
    "/flipbook",
    "/love-story",
    "/anniversary",
    "/ten-things",
    "/photo-booth",
    "/photo-booth/denim-lace",
    "/photo-booth/burgundy-leather",
    "/photo-booth/espresso-dots",
    "/photo-booth/maroon-birthday",
    "/photo-booth/christmas-booth",
    "/photo-booth/vintage-stamp",
    "/photo-booth/memories-strip",
    "/photo-booth/woven-polaroids",
    "/photo-booth/travel-notebook",
    "/photo-booth/burgundy-scrapbook",
    "/photo-booth/holiday-memories",
    "/photo-booth/christmas-gingham",
    "/photo-booth/santas-list",
    "/holiday-cards",
    "/holiday-cards/merry-christmas",
    "/holiday-cards/happy-holidays",
    "/terms",
    "/privacy",
    "/refund",
  ];

  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: now,
    changeFrequency: route === "" || route === "/templates" ? "weekly" : "monthly",
    priority: route === "" ? 1.0 : route === "/templates" ? 0.9 : 0.8,
  }));
}
