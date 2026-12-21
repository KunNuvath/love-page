import {
  Alex_Brush,
  Cormorant_Garamond,
  Fraunces,
  Great_Vibes,
  IBM_Plex_Mono,
  Inter,
  La_Belle_Aurore,
  Lobster,
  Mali,
  Mrs_Saint_Delafield,
  Oswald,
  Playfair_Display,
  Sacramento,
} from "next/font/google";

export const frauncesPb = Fraunces({
  subsets: ["latin"],
  variable: "--font-pb-fraunces",
  display: "swap",
});

export const ibmPlexMonoPb = IBM_Plex_Mono({
  weight: ["400", "500"],
  subsets: ["latin"],
  variable: "--font-pb-mono",
  display: "swap",
});

export const sacramento = Sacramento({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-pb-script",
  display: "swap",
});

export const alexBrush = Alex_Brush({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-pb-brush",
  display: "swap",
});

export const mrsSaint = Mrs_Saint_Delafield({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-pb-saint",
  display: "swap",
});

export const playfairPb = Playfair_Display({
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-pb-serif",
  display: "swap",
});

export const interPb = Inter({
  subsets: ["latin"],
  variable: "--font-pb-sans",
  display: "swap",
});

export const laBelleAurorePb = La_Belle_Aurore({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-pb-aurore",
  display: "swap",
});

export const maliPb = Mali({
  weight: ["600", "700"],
  subsets: ["latin"],
  variable: "--font-pb-mali",
  display: "swap",
});

export const oswaldPb = Oswald({
  weight: ["500", "600"],
  subsets: ["latin"],
  variable: "--font-pb-oswald",
  display: "swap",
});

export const cormorantPb = Cormorant_Garamond({
  weight: ["600", "700"],
  subsets: ["latin"],
  variable: "--font-pb-cormorant",
  display: "swap",
});

export const greatVibesPb = Great_Vibes({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-pb-vibes",
  display: "swap",
});

export const lobsterPb = Lobster({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-pb-lobster",
  display: "swap",
});

export const photoBoothFontVars = `${alexBrush.variable} ${mrsSaint.variable} ${playfairPb.variable} ${interPb.variable} ${sacramento.variable} ${frauncesPb.variable} ${ibmPlexMonoPb.variable} ${laBelleAurorePb.variable} ${maliPb.variable} ${oswaldPb.variable} ${cormorantPb.variable} ${greatVibesPb.variable} ${lobsterPb.variable}`;
