/** @type {import('next').NextConfig} */
const securityHeaders = [
  // Prevent MIME-type sniffing attacks (e.g. disguised HTML/JS files)
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Prevent clickjacking by disallowing third-party iframe embedding
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  // Enforce HTTPS for 2 years with preload support
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  // Prevent secret ?edit=... owner tokens or slugs from leaking to external hosts in Referer headers
  { key: "Referrer-Policy", value: "same-origin" },
  // Restrict sensitive browser hardware APIs not used by LovePage
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  },
  // Isolate browsing context against cross-origin window attacks while allowing Paddle overlay popups
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

const nextConfig = {
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
