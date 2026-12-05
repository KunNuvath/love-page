import { Homemade_Apple, Josefin_Sans, Rock_Salt } from "next/font/google";

export const homemadeApple = Homemade_Apple({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-fb-script",
  display: "swap",
});

export const josefinSans = Josefin_Sans({
  weight: ["400", "600", "700"],
  subsets: ["latin"],
  variable: "--font-fb-body",
  display: "swap",
});

export const rockSalt = Rock_Salt({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-fb-title",
  display: "swap",
});
