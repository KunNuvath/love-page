import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/favicon.ico",
          "/icon-192.png",
          "/icon-512.png",
          "/apple-touch-icon.png",
          "/logo.png",
        ],
        disallow: ["/api/"],
      },
    ],
    sitemap: "https://www.lovepage.site/sitemap.xml",
  };
}
