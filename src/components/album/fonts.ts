import { Playfair_Display, Caveat } from "next/font/google";

export const playfairAlbum = Playfair_Display({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-album-serif",
  display: "swap",
});

export const caveatAlbum = Caveat({
  subsets: ["latin"],
  variable: "--font-album-hand",
  display: "swap",
});
