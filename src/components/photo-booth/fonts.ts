import { Alex_Brush, Inter, Mrs_Saint_Delafield, Playfair_Display } from "next/font/google";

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

export const photoBoothFontVars = `${alexBrush.variable} ${mrsSaint.variable} ${playfairPb.variable} ${interPb.variable}`;
