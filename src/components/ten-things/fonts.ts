import { Great_Vibes, Poppins, Quicksand } from "next/font/google";

export const greatVibes = Great_Vibes({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-tt-script",
  display: "swap",
});

export const poppinsBold = Poppins({
  weight: ["600", "700"],
  subsets: ["latin"],
  variable: "--font-tt-bold",
  display: "swap",
});

export const quicksand = Quicksand({
  weight: ["400", "500", "700"],
  subsets: ["latin"],
  variable: "--font-tt-sans",
  display: "swap",
});
