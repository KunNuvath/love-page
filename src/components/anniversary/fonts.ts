import {
  Bebas_Neue,
  Cormorant_Garamond,
  Lora,
  Pinyon_Script,
  Playfair_Display,
  Poppins,
  Special_Elite,
} from "next/font/google";

export const bebasNeue = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-an-bebas",
  display: "swap",
});

export const cormorant = Cormorant_Garamond({
  weight: "500",
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-an-cormorant",
  display: "swap",
});

export const lora = Lora({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-an-lora",
  display: "swap",
});

export const pinyon = Pinyon_Script({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-an-pinyon",
  display: "swap",
});

export const playfairAn = Playfair_Display({
  weight: ["500", "700"],
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-an-playfair",
  display: "swap",
});

export const poppinsExtra = Poppins({
  weight: "800",
  subsets: ["latin"],
  variable: "--font-an-poppins",
  display: "swap",
});

export const specialEliteAn = Special_Elite({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-an-elite",
  display: "swap",
});
