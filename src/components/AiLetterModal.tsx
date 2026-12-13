"use client";

import React, { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  X,
  Sparkles,
  Wand2,
  Copy,
  Check,
  Heart,
  RefreshCw,
  AlertCircle,
} from "lucide-react";
import { apiGenerateAiLetter } from "@/src/lib/api";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onInsert: (text: string, title?: string) => void;
  defaultRecipient?: string;
  defaultSender?: string;
}

export default function AiLetterModal({
  isOpen,
  onClose,
  onInsert,
  defaultRecipient = "",
  defaultSender = "",
}: Props) {
  const queryClient = useQueryClient();
  const [recipient, setRecipient] = useState(defaultRecipient);
  const [sender, setSender] = useState(defaultSender);
  const [tone, setTone] = useState<"romantic" | "playful" | "poetic" | "nostalgic">("romantic");
  const [type, setType] = useState<"letter" | "caption" | "poem" | "vows">("letter");
  const [memories, setMemories] = useState("");
  const [generatedText, setGeneratedText] = useState("");
  const [generatedTitle, setGeneratedTitle] = useState("");
  const [copied, setCopied] = useState(false);

  const cacheKey = [
    "ai-letter-draft",
    type,
    tone,
    (recipient || "My Love").trim().toLowerCase(),
    (sender || "Yours").trim().toLowerCase(),
    memories.trim().toLowerCase(),
  ] as const;

  // Instantly restore cached draft when switching between tones/formats
  useEffect(() => {
    const cached = queryClient.getQueryData<{ text: string; title?: string }>(cacheKey);
    if (cached) {
      setGeneratedText(cached.text);
      setGeneratedTitle(cached.title || "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, tone]);

  const generateMutation = useMutation({
    mutationFn: () =>
      apiGenerateAiLetter({
        recipientName: recipient || "My Love",
        senderName: sender || "Yours",
        tone,
        type,
        memories,
      }),
    onSuccess: (result) => {
      setGeneratedText(result.text);
      setGeneratedTitle(result.title || "");
      queryClient.setQueryData(cacheKey, result);
    },
  });

  if (!isOpen) return null;

  const handleGenerate = () => {
    generateMutation.mutate();
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(generatedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleInsertClick = () => {
    onInsert(generatedText, generatedTitle);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 xs:p-4 bg-black/60 backdrop-blur-xs animate-fade-in"
      style={{ paddingBottom: "max(0.75rem, var(--kb-offset, 0px))" }}
    >
      <div
        className="relative w-full max-w-xl bg-[#faf6ee] rounded-3xl p-4.5 xs:p-6 sm:p-8 shadow-2xl border border-[#e4d6c4] text-[#362e2b] overflow-y-auto overscroll-contain"
        style={{ maxHeight: "min(92dvh, calc(var(--vv-height, 100dvh) - 24px))" }}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 sm:top-5 sm:right-5 p-2 rounded-full hover:bg-black/10 transition-colors cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Title */}
        <div className="flex items-center gap-2.5 mb-6">
          <div className="h-10 w-10 rounded-2xl bg-[#cf493e] text-white flex items-center justify-center shadow-md">
            <Sparkles className="h-5 w-5 fill-white" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#2d221e]">
              AI Romantic Writer
            </h2>
            <p className="text-xs text-[#7e6d5e]">
              Generate poetic letters, vows, captions &amp; sweet notes in seconds
            </p>
          </div>
        </div>

        {/* Format & Tone Selection */}
        <div className="space-y-4 mb-6">
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-[#6e5d4e] block mb-1.5">
              What do you want to create?
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: "letter", label: "Love Letter" },
                { id: "caption", label: "Photo Caption" },
                { id: "poem", label: "Romantic Poem" },
                { id: "vows", label: "Couple Vows" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setType(t.id as typeof type)}
                  className={`py-2 px-2.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                    type === t.id
                      ? "bg-[#cf493e] text-white border-[#cf493e] shadow-xs"
                      : "bg-white/80 text-[#5a483e] border-[#e2d5c5] hover:bg-white"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-[#6e5d4e] block mb-1.5">
              Romantic Tone
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: "romantic", label: "💖 Deep Romance" },
                { id: "playful", label: "🍓 Playful & Cute" },
                { id: "poetic", label: "✨ Poetic & Lyrical" },
                { id: "nostalgic", label: "🎞️ Sweet Memories" },
              ].map((tn) => (
                <button
                  key={tn.id}
                  type="button"
                  onClick={() => setTone(tn.id as typeof tone)}
                  className={`py-2 px-2 rounded-xl text-xs font-semibold transition-all border cursor-pointer ${
                    tone === tn.id
                      ? "bg-[#2f6b58] text-white border-[#2f6b58] shadow-xs"
                      : "bg-white/80 text-[#5a483e] border-[#e2d5c5] hover:bg-white"
                  }`}
                >
                  {tn.label}
                </button>
              ))}
            </div>
          </div>

          {/* Names */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#5a483e] block mb-1">
                To (Recipient Name)
              </label>
              <input
                type="text"
                placeholder="e.g. My Love"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-white border border-[#d8cbba] focus:ring-2 focus:ring-[#cf493e] focus:outline-hidden"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#5a483e] block mb-1">
                From (Your Name)
              </label>
              <input
                type="text"
                placeholder="e.g. Miguel"
                value={sender}
                onChange={(e) => setSender(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-white border border-[#d8cbba] focus:ring-2 focus:ring-[#cf493e] focus:outline-hidden"
              />
            </div>
          </div>

          {/* Custom Memory Prompt */}
          <div>
            <label className="text-xs font-semibold text-[#5a483e] block mb-1">
              Key Memory / Inside Joke / Special Moment (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. Our rainy coffee date in Paris, or when we burned cookies"
              value={memories}
              onChange={(e) => setMemories(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-white border border-[#d8cbba] focus:ring-2 focus:ring-[#cf493e] focus:outline-hidden"
            />
          </div>
        </div>

        {/* Action Button */}
        <button
          type="button"
          onClick={handleGenerate}
          disabled={generateMutation.isPending}
          className="w-full py-3 rounded-2xl bg-[#cf493e] hover:bg-[#b83b31] text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 transition-all active:scale-98 disabled:opacity-60 mb-4 cursor-pointer"
        >
          {generateMutation.isPending ? (
            <>
              <RefreshCw className="h-4 w-4 animate-spin" />
              <span>Weaving Words of Love...</span>
            </>
          ) : (
            <>
              <Wand2 className="h-4 w-4" />
              <span>
                {generatedText ? "Generate Fresh Variation" : `Generate Beautiful ${type === "letter" ? "Letter" : type}`}
              </span>
            </>
          )}
        </button>

        {generateMutation.isError && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>
              {generateMutation.error instanceof Error
                ? generateMutation.error.message
                : "Could not generate right now. Please try again."}
            </span>
          </div>
        )}

        {/* Result Area */}
        {generatedText && (
          <div className="p-5 rounded-2xl bg-white border border-[#ded1c0] shadow-inner space-y-3">
            {generatedTitle && (
              <h4 className="font-handwriting text-2xl font-bold text-[#cf493e]">
                {generatedTitle}
              </h4>
            )}
            <p className="font-handwriting text-lg sm:text-xl text-[#3d332a] leading-relaxed whitespace-pre-wrap">
              {generatedText}
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#f0e6d8]">
              <button
                type="button"
                onClick={handleCopy}
                className="px-3 py-1.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copied ? "Copied!" : "Copy Text"}</span>
              </button>
              <button
                type="button"
                onClick={handleInsertClick}
                className="px-4 py-1.5 rounded-xl bg-[#2f6b58] hover:bg-[#235344] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all active:scale-95 cursor-pointer"
              >
                <Heart className="h-3.5 w-3.5 fill-white" />
                <span>Insert into Page</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
