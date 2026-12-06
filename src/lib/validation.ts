import { z } from "zod";

export const contactSubmissionSchema = z.object({
  userId: z.string().trim().min(1, "Please sign in or create an account to send feedback & support messages.").max(128),
  name: z.string().trim().max(80).optional().default("Anonymous"),
  email: z.string().trim().email("Please enter a valid email address.").max(160),
  category: z.enum(["feedback", "bug", "feature", "general"]).optional().default("feedback"),
  message: z
    .string()
    .trim()
    .min(2, "Message is too short.")
    .max(3000, "Message must be under 3,000 characters."),
});

export const guestbookPostSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1, "Slug is required.")
    .max(80)
    .regex(/^[a-zA-Z0-9_-]+$/, "Invalid page slug."),
  author_name: z.string().trim().max(60).optional().default("Secret Admirer"),
  message: z
    .string()
    .trim()
    .min(1, "Message is required.")
    .max(400, "Guestbook note must be 400 characters or less."),
  emoji: z.string().trim().max(12).optional().default("💌"),
});

export const reactionPostSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1, "Slug is required.")
    .max(80)
    .regex(/^[a-zA-Z0-9_-]+$/, "Invalid page slug."),
  emoji: z.enum(["heart", "sparkle", "kiss", "fire", "cupcake", "star"]),
  senderName: z.string().trim().max(60).optional().default("Someone"),
});

export const aiLetterSchema = z.object({
  recipientName: z.string().trim().max(80).optional().default("My Love"),
  senderName: z.string().trim().max(80).optional().default("Yours Always"),
  tone: z.enum(["romantic", "playful", "poetic", "nostalgic"]).optional().default("romantic"),
  occasion: z.string().trim().max(80).optional().default("Just Because"),
  memories: z.string().trim().max(500).optional().default(""),
  type: z.enum(["letter", "caption", "poem", "vows"]).optional().default("letter"),
});

export const sendOtpSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").max(160),
  name: z.string().trim().max(80).optional().default(""),
  isResend: z.boolean().optional().default(false),
  forGoogleOAuth: z.boolean().optional().default(false),
});

export const base64UploadSchema = z.object({
  base64: z
    .string()
    .min(20, "Invalid image data.")
    .max(20 * 1024 * 1024, "Image payload exceeds maximum size."),
  filename: z.string().trim().max(120).optional().default("photo.jpg"),
  templateType: z.string().trim().max(60).optional().default("general"),
  slotName: z.string().trim().max(80).nullable().optional().default(null),
});
