import { Playfair_Display, Caveat, Special_Elite } from "next/font/google";

export const playfairLs = Playfair_Display({
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-ls-serif",
  display: "swap",
});

export const caveatLs = Caveat({
  subsets: ["latin"],
  variable: "--font-ls-hw",
  display: "swap",
});

export const specialEliteLs = Special_Elite({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-ls-tw",
  display: "swap",
});
