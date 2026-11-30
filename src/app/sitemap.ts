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
