import type { Metadata, Viewport } from "next";
import { Caveat, Courier_Prime, Plus_Jakarta_Sans, Bagel_Fat_One, Gaegu } from "next/font/google";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Toaster } from "sonner";
import QueryProvider from "@/src/providers/QueryProvider";
import { AuthProvider } from "@/src/context/AuthContext";
import { PreferencesProvider } from "@/src/context/PreferencesContext";
import AuthModal from "@/src/components/AuthModal";
import ProfileNameModal from "@/src/components/ProfileNameModal";
import AudioVisibilityGuard from "@/src/components/AudioVisibilityGuard";
import MobileKeyboardGuard from "@/src/components/MobileKeyboardGuard";
import NavigationFlowTracker from "@/src/components/NavigationFlowTracker";
import "./globals.css";

const caveat = Caveat({
  subsets: ["latin"],
  variable: "--font-handwriting",
  display: "swap",
});

const courierPrime = Courier_Prime({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-typewriter",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const bagel = Bagel_Fat_One({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-bagel",
  display: "swap",
});

const gaegu = Gaegu({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-gaegu",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: "cover",
  themeColor: "#faf6ef",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://www.lovepage.site"),
  title: {
    default: "LovePage — Vintage Digital Scrapbooks & 3D Keepsake Flipbooks",
    template: "%s | LovePage",
  },
  description:
    "Craft realistic 3D page-flipping photo books and vintage digital love scrapbooks in minutes. Free & one-time templates, zero subscriptions.",
  applicationName: "LovePage",
  verification: {
    google: "vN7pp869auzNvE3Q0upnIuh26eMAEuCuvbN2ZMJ4veY",
  },
  manifest: "/site.webmanifest?v=3",
  icons: {
    icon: [
      { url: "/favicon.ico?v=3", sizes: "16x16 32x32 48x48 96x96 192x192", type: "image/x-icon" },
      { url: "/icon-192.png?v=3", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png?v=3", sizes: "512x512", type: "image/png" },
    ],
    shortcut: ["/favicon.ico?v=3"],
    apple: [{ url: "/apple-touch-icon.png?v=3", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    url: "https://www.lovepage.site",
    siteName: "LovePage",
    title: "LovePage — Vintage Digital Scrapbooks & 3D Keepsake Flipbooks",
    description:
      "Craft realistic 3D page-flipping photo books and vintage digital love scrapbooks in minutes.",
    images: [
      {
        url: "/logo.png",
        width: 512,
        height: 512,
        alt: "LovePage Logo",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "LovePage — Vintage Digital Scrapbooks & 3D Keepsake Flipbooks",
    description:
      "Craft realistic 3D page-flipping photo books and vintage digital love scrapbooks in minutes.",
    images: ["/logo.png"],
  },
};

const structuredDataJsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "LovePage",
    alternateName: "lovepage.site",
    url: "https://www.lovepage.site/",
  },
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "LovePage",
    url: "https://www.lovepage.site/",
    logo: {
      "@type": "ImageObject",
      url: "https://www.lovepage.site/icon-192.png?v=3",
      width: 192,
      height: 192,
    },
  },
];

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${caveat.variable} ${courierPrime.variable} ${jakarta.variable} ${bagel.variable} ${gaegu.variable}`}
    >
      <body className="min-h-screen min-h-[100dvh] bg-[#faf6ef] font-sans antialiased selection:bg-[#e29578]/30 overflow-x-hidden">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredDataJsonLd) }}
        />
        <QueryProvider>
          <PreferencesProvider>
            <AuthProvider>
              <AudioVisibilityGuard />
              <MobileKeyboardGuard />
              <NavigationFlowTracker />
              {children}
              <AuthModal />
              <ProfileNameModal />
              <Toaster
                position="bottom-center"
                richColors
                closeButton
                toastOptions={{
                  style: {
                    borderRadius: "14px",
                    fontFamily: "var(--font-sans), system-ui, sans-serif",
                  },
                }}
              />
            </AuthProvider>
          </PreferencesProvider>
        </QueryProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
