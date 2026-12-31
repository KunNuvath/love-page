"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  X,
  Mail,
  Lock,
  User as UserIcon,
  Eye,
  EyeOff,
  Heart,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "@/src/context/AuthContext";
import { supabase } from "@/src/lib/supabase";
import { validateEmailFormat } from "@/src/lib/email-validation";

export default function AuthModal() {
  const {
    user,
    isAuthModalOpen,
    authModalOptions,
    closeAuthModal,
    signInWithEmail,
    signInWithGoogle,
    pendingGoogleEmail,
    pendingGoogleName,
    completeGoogleOtp,
    cancelGoogleOtp,
  } = useAuth();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [step, setStep] = useState<"form" | "verify">("form");

  // Form fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // OTP Verification state
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [verificationToken, setVerificationToken] = useState<string>("");
  const [deliveryMethod, setDeliveryMethod] = useState<"resend" | "supabase">("resend");
  const [otpSentAt, setOtpSentAt] = useState<number>(0);
  const [resendCooldown, setResendCooldown] = useState<number>(0);
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const sentGoogleOtpForRef = useRef<string | null>(null);

  // Feedback state
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const sendGoogleOtpCode = useCallback(
    async (targetEmail: string, targetName: string, isResend = false) => {
      setIsLoading(true);
      setErrorMsg(null);
      setSuccessMsg(`Sending 6-digit verification code to ${targetEmail}...`);
      try {
        const res = await fetch("/api/auth/send-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: targetEmail.trim().toLowerCase(),
            name: targetName.trim(),
            isResend,
            forGoogleOAuth: true,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.error || "Failed to send verification code. Please click Resend Code.");
          setSuccessMsg(null);
          setIsLoading(false);
          return;
        }
        setVerificationToken(data.token || "");
        setDeliveryMethod(data.delivery || "resend");
        setOtpSentAt(data.otpSentAt || Date.now());
        setResendCooldown(60);
        setOtpDigits(["", "", "", "", "", ""]);
        setStep("verify");
        setSuccessMsg(
          data.message ||
            `Verification code sent to ${targetEmail}! Enter the 6-digit code to finish signing in with Google.`
        );
        setIsLoading(false);
        setTimeout(() => {
          otpInputRefs.current[0]?.focus();
        }, 150);
      } catch (err: any) {
        setErrorMsg(err?.message || "Failed to send verification code.");
        setSuccessMsg(null);
        setIsLoading(false);
      }
    },
    []
  );

  // Sync mode with options when modal opens (or trigger Google OTP verification if returning from Google OAuth)
  useEffect(() => {
    if (!isAuthModalOpen) {
      sentGoogleOtpForRef.current = null;
      return;
    }

    if (pendingGoogleEmail) {
      setEmail(pendingGoogleEmail);
      setName(pendingGoogleName || "");
      setStep("verify");
      if (sentGoogleOtpForRef.current !== pendingGoogleEmail) {
        sentGoogleOtpForRef.current = pendingGoogleEmail;
        sendGoogleOtpCode(pendingGoogleEmail, pendingGoogleName || "", false);
      }
      return;
    }

    if (authModalOptions.defaultMode) {
      setMode(authModalOptions.defaultMode);
    }
    setStep("form");
    setErrorMsg(null);
    setSuccessMsg(null);
    setOtpDigits(["", "", "", "", "", ""]);
  }, [
    isAuthModalOpen,
    authModalOptions.defaultMode,
    pendingGoogleEmail,
    pendingGoogleName,
    sendGoogleOtpCode,
  ]);

  // Cooldown countdown timer for Resend Code button
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Complete verification helper (signs in and closes modal)
  const completeVerifiedSignup = useCallback(async () => {
    if (pendingGoogleEmail) {
      setIsLoading(true);
      setErrorMsg(null);
      setSuccessMsg("Google account verified! Welcome 💖");
      completeGoogleOtp();
      setTimeout(() => {
        setIsLoading(false);
        closeAuthModal();
        if (authModalOptions.onSuccess) {
          authModalOptions.onSuccess();
        }
      }, 650);
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    try {
      localStorage.removeItem("lovepage_pending_signup");
    } catch {}

    setIsLoading(true);
    setErrorMsg(null);
    setSuccessMsg("Email verified! Signing you in...");

    const { error } = await signInWithEmail(normalizedEmail, password);
    if (error) {
      setErrorMsg(error.message || "Email verified! Please sign in with your password.");
      setStep("form");
      setMode("signin");
      setIsLoading(false);
      return;
    }

    setSuccessMsg("Account verified & created! Welcome 💖");
    setTimeout(() => {
      setIsLoading(false);
      closeAuthModal();
      if (authModalOptions.onSuccess) {
        authModalOptions.onSuccess();
      }
    }, 650);
  }, [
    pendingGoogleEmail,
    completeGoogleOtp,
    email,
    password,
    signInWithEmail,
    closeAuthModal,
    authModalOptions,
  ]);

  // Poll every 3s while on "verify" step in case user clicked confirmation link in Gmail
  useEffect(() => {
    if (!isAuthModalOpen || step !== "verify" || !email || !password) return;

    // Also check if user became authenticated in this tab via magic link
    if (user && user.email?.toLowerCase() === email.trim().toLowerCase()) {
      completeVerifiedSignup();
      return;
    }

    const interval = setInterval(async () => {
      try {
        const res = await fetch("/api/auth/verify-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "check-link",
            email: email.trim().toLowerCase(),
            password,
            name: name.trim(),
            otpSentAt,
          }),
        });
        const data = await res.json();
        if (res.ok && data.verified) {
          clearInterval(interval);
          completeVerifiedSignup();
        }
      } catch {
        // Ignore polling network errors
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [isAuthModalOpen, step, email, password, name, otpSentAt, user, completeVerifiedSignup]);

  // Lock background scroll cleanly while AuthModal is open (zero layout shift)
  useEffect(() => {
    if (!isAuthModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      // Never cancel active 6-digit OTP verification on stray Escape
      if (e.key === "Escape" && step !== "verify" && !isLoading) {
        closeAuthModal();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isAuthModalOpen, step, isLoading, closeAuthModal]);

  // Reset errors when switching modes
  const handleSwitchMode = (newMode: "signin" | "signup") => {
    setMode(newMode);
    setStep("form");
    setErrorMsg(null);
    setSuccessMsg(null);
    setOtpDigits(["", "", "", "", "", ""]);
  };

  if (!isAuthModalOpen) return null;

  // Send OTP Code to user's email
  const requestVerificationCode = async (isResend = false) => {
    if (pendingGoogleEmail) {
      await sendGoogleOtpCode(pendingGoogleEmail, pendingGoogleName || "", isResend);
      return;
    }

    setErrorMsg(null);
    setSuccessMsg(null);

    const validation = validateEmailFormat(email);
    if (!validation.valid) {
      setErrorMsg(validation.error || "Please enter a valid email address.");
      return;
    }

    if (!password || password.length < 6) {
      setErrorMsg("Password must be at least 6 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    setIsLoading(true);

    try {
      // Save pending signup locally in case user clicks confirmation link in Gmail
      try {
        localStorage.setItem(
          "lovepage_pending_signup",
          JSON.stringify({
            email: validation.normalizedEmail,
            password,
            name: name.trim(),
            timestamp: Date.now(),
          })
        );
      } catch {}

      const res = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: validation.normalizedEmail,
          name: name.trim(),
          isResend,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMsg(data.error || "Failed to send verification code. Please try again.");
        setIsLoading(false);
        return;
      }

      setVerificationToken(data.token || "");
      setDeliveryMethod(data.delivery || "resend");
      setOtpSentAt(data.otpSentAt || Date.now());
      setResendCooldown(60);
      setOtpDigits(["", "", "", "", "", ""]);
      setStep("verify");
      setSuccessMsg(
        data.message ||
          `Verification code sent to ${validation.normalizedEmail}! Check your Gmail inbox.`
      );
      setIsLoading(false);

      setTimeout(() => {
        otpInputRefs.current[0]?.focus();
      }, 150);
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to send verification code.");
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const validation = validateEmailFormat(email);
    if (!validation.valid) {
      setErrorMsg(validation.error || "Please enter a valid email address.");
      return;
    }

    if (!password) {
      setErrorMsg("Please enter your password.");
      return;
    }

    if (mode === "signup") {
      await requestVerificationCode(false);
      return;
    }

    // Sign In flow
    setIsLoading(true);
    try {
      const { error } = await signInWithEmail(validation.normalizedEmail, password);
      if (error) {
        if (error.message.includes("Invalid login credentials")) {
          setErrorMsg("Incorrect email or password. Please try again.");
        } else if (error.message.includes("Email not confirmed")) {
          setErrorMsg(
            "Your email address is not verified yet. Please create your account and enter the verification code sent to your email."
          );
        } else if (
          error.message.includes("provider is not enabled") ||
          error.message.includes("Unsupported provider")
        ) {
          setErrorMsg(
            "Email provider is not enabled in your Supabase project. Go to Supabase Dashboard → Authentication → Providers → Email and toggle it ON."
          );
        } else {
          setErrorMsg(error.message || "Failed to sign in. Please try again.");
        }
        setIsLoading(false);
        return;
      }

      // Success sign in
      setSuccessMsg("Welcome back!");
      setTimeout(() => {
        closeAuthModal();
        if (authModalOptions.onSuccess) {
          authModalOptions.onSuccess();
        }
      }, 600);
    } catch (err: any) {
      setErrorMsg(err?.message || "An unexpected error occurred.");
      setIsLoading(false);
    }
  };

  const resetOtpForRetry = (msg: string) => {
    setErrorMsg(msg);
    setSuccessMsg(null);
    setIsLoading(false);
    setOtpDigits(["", "", "", "", "", ""]);
    setTimeout(() => {
      otpInputRefs.current[0]?.focus();
    }, 60);
  };

  // Core 6-digit OTP verification function (called automatically on 6th digit or form submit)
  const submitOtpCode = async (rawCode: string) => {
    if (isLoading) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const code = rawCode.trim();
    if (code.length !== 6 || !/^\d{6}$/.test(code)) {
      setErrorMsg("Please enter the complete 6-digit verification code from your email.");
      return;
    }

    setIsLoading(true);
    const normalizedEmail = email.trim().toLowerCase();

    try {
      // 1. Try verifying via our HMAC token first (works for Resend 6-digit codes)
      if (verificationToken) {
        const res = await fetch("/api/auth/verify-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: pendingGoogleEmail ? "verify-google-otp" : "verify-code",
            email: normalizedEmail,
            password,
            name: name.trim(),
            code,
            token: verificationToken,
          }),
        });

        const data = await res.json();
        if (res.ok && data.verified) {
          await completeVerifiedSignup();
          return;
        }

        // If delivery was Resend only, report the error and reset boxes for immediate retry
        if (deliveryMethod === "resend") {
          resetOtpForRetry("Incorrect verification code. Please try again.");
          return;
        }
      }

      // 2. If delivery was via Supabase Auth OTP, verify against Supabase GoTrue
      const otpTypes: Array<"email" | "signup" | "magiclink"> = [
        "email",
        "signup",
        "magiclink",
      ];
      let supabaseVerified = false;

      for (const otpType of otpTypes) {
        const { data, error } = await supabase.auth.verifyOtp({
          email: normalizedEmail,
          token: code,
          type: otpType,
        });
        if (!error && (data.user || data.session)) {
          supabaseVerified = true;
          break;
        }
      }

      if (!supabaseVerified) {
        resetOtpForRetry(
          "Incorrect or expired verification code. Please try again or click Resend Code."
        );
        return;
      }

      // Finalize password & metadata on server (for email+password signup)
      if (!pendingGoogleEmail) {
        const finalizeRes = await fetch("/api/auth/verify-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "finalize-supabase",
            email: normalizedEmail,
            password,
            name: name.trim(),
          }),
        });

        if (!finalizeRes.ok) {
          const errData = await finalizeRes.json().catch(() => ({}));
          setErrorMsg(errData.error || "Could not finalize account creation.");
          setIsLoading(false);
          return;
        }
      }

      await completeVerifiedSignup();
    } catch (err: any) {
      resetOtpForRetry(err?.message || "Verification failed. Please try again.");
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitOtpCode(otpDigits.join(""));
  };

  // OTP 6-box digit change handler (auto-submits when all 6 digits are filled)
  const handleOtpDigitChange = (index: number, value: string) => {
    const digit = value.replace(/\D/g, "").slice(-1);
    const updated = [...otpDigits];
    updated[index] = digit;
    setOtpDigits(updated);

    if (digit && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }

    const joined = updated.join("");
    if (digit && joined.length === 6 && /^\d{6}$/.test(joined)) {
      void submitOtpCode(joined);
    }
  };

  const handleOtpKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    const updated = ["", "", "", "", "", ""];
    for (let i = 0; i < 6; i++) {
      updated[i] = pasted[i] || "";
    }
    setOtpDigits(updated);
    const focusIdx = Math.min(pasted.length, 5);
    otpInputRefs.current[focusIdx]?.focus();

    if (pasted.length === 6 && /^\d{6}$/.test(pasted)) {
      void submitOtpCode(pasted);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const { error } = await signInWithGoogle();
      if (error) {
        if (
          error.message.includes("provider is not enabled") ||
          error.message.includes("Unsupported provider")
        ) {
          setErrorMsg(
            "Google provider is not yet enabled in your Supabase Dashboard. Follow the 2-step setup below to enable it."
          );
        } else {
          setErrorMsg(error.message || "Could not sign in with Google.");
        }
        setIsLoading(false);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Could not sign in with Google.");
      setIsLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        step === "verify"
          ? "Verify Your Email"
          : mode === "signin"
            ? "Sign In"
            : "Create Account"
      }
      className="fixed inset-0 z-50 flex items-center justify-center p-3.5 sm:p-6 bg-[#140e0c]/60 backdrop-blur-sm overflow-y-auto overscroll-contain"
    >
      <div
        className="relative w-full max-w-[420px] my-auto rounded-3xl bg-[#fffdf9] text-[#221712] border border-[#e8ddd0] shadow-[0_32px_80px_-20px_rgba(18,12,10,0.48)] max-h-[90dvh] overflow-y-auto overscroll-contain font-sans"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle Brand Top Accent */}
        <div className="h-1.5 w-full bg-gradient-to-r from-[#4a0f17] via-[#b84639] to-[#c9a24a]" />

        <div className="p-5 sm:p-7">
          {/* Close Button */}
          <button
            type="button"
            onClick={async () => {
              if (pendingGoogleEmail) {
                await cancelGoogleOtp();
              }
              closeAuthModal();
            }}
            className="absolute top-4 right-4 h-8 w-8 rounded-full bg-[#f5eee4] hover:bg-[#ebe0d1] text-[#5e4c41] inline-flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>

          {/* ── STEP 2: EMAIL VERIFICATION SCREEN ── */}
          {step === "verify" ? (
            <div>
              <div className="mb-5 pr-8">
                <div className="inline-flex items-center justify-center h-11 w-11 rounded-2xl bg-[#f7eae8] text-[#4a0f17] mb-3">
                  <ShieldCheck className="h-5 w-5" />
                </div>

                <h3 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[#221712]">
                  Verify your email
                </h3>
                <p className="text-xs sm:text-[13px] text-[#6f5d51] mt-1 leading-relaxed">
                  {pendingGoogleEmail
                    ? "Enter the 6-digit code we sent to finish signing in with Google."
                    : "Enter the 6-digit code we sent to confirm your account."}
                </p>
              </div>

              {/* Target Email Pill */}
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#f8f2ea] border border-[#e7dac9] mb-4">
                <div className="flex items-center gap-2 min-w-0">
                  <Mail className="h-4 w-4 text-[#8c5a52] shrink-0" />
                  <span className="text-xs sm:text-[13px] font-medium text-[#221712] truncate">
                    {email.trim().toLowerCase()}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    if (pendingGoogleEmail) {
                      await cancelGoogleOtp();
                    }
                    setStep("form");
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  className="text-xs font-semibold text-[#4a0f17] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Change
                </button>
              </div>

              {/* Alerts / Feedback */}
              {errorMsg && (
                <div className="mb-4 p-3 rounded-xl bg-[#fef2f2] border border-[#f5c2c0] text-[#9b1c1c] text-xs font-medium flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div className="mb-4 p-3 rounded-xl bg-[#f0fdf4] border border-[#bbf7d0] text-[#166534] text-xs font-medium flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#16a34a] shrink-0 mt-0.5" />
                  <span>{successMsg}</span>
                </div>
              )}

              <form onSubmit={handleVerifyOtp} className="space-y-4">
                {/* 6-Digit Input Boxes */}
                <div>
                  <label className="block text-xs font-semibold text-[#43342c] mb-2">
                    6-digit verification code
                  </label>
                  <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
                    {otpDigits.map((digit, idx) => (
                      <input
                        key={idx}
                        ref={(el) => {
                          otpInputRefs.current[idx] = el;
                        }}
                        type="text"
                        inputMode="numeric"
                        autoComplete={idx === 0 ? "one-time-code" : "off"}
                        maxLength={1}
                        value={digit}
                        onChange={(e) => handleOtpDigitChange(idx, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                        onPaste={handleOtpPaste}
                        className="w-full min-w-0 px-0 h-12 sm:h-[52px] text-center text-lg sm:text-xl font-bold tabular-nums rounded-xl bg-white border border-[#d9cbb8] text-[#221712] focus:outline-none focus:border-[#4a0f17] focus:ring-2 focus:ring-[#4a0f17]/15 transition-colors"
                      />
                    ))}
                  </div>
                </div>

                {deliveryMethod === "supabase" && (
                  <div className="p-3 rounded-xl bg-[#f8f2ea] border border-[#e7dac9] text-xs text-[#6f5d51] leading-relaxed">
                    Check your inbox (and Spam folder). You can enter the 6-digit code above or click the link in the email.
                  </div>
                )}

                {/* Verify Submit Button */}
                <button
                  type="submit"
                  disabled={isLoading || otpDigits.join("").length < 6}
                  className="w-full h-11 sm:h-12 rounded-xl bg-[#4a0f17] hover:bg-[#611620] disabled:opacity-55 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-[0_8px_20px_-8px_rgba(74,15,23,0.55)] transition-all active:scale-[0.985] cursor-pointer disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Verifying code…</span>
                    </>
                  ) : (
                    <>
                      <span>
                        {pendingGoogleEmail ? "Verify & continue" : "Verify & create account"}
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>

              {/* Resend Code & Back Controls */}
              <div className="mt-5 pt-4 border-t border-[#ece1d3] flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={async () => {
                    if (pendingGoogleEmail) {
                      await cancelGoogleOtp();
                    }
                    setStep("form");
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  className="inline-flex items-center gap-1.5 font-medium text-[#6f5d51] hover:text-[#221712] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back</span>
                </button>

                <button
                  type="button"
                  disabled={resendCooldown > 0 || isLoading}
                  onClick={() => requestVerificationCode(true)}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#4a0f17] hover:underline disabled:text-[#a69589] disabled:no-underline cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>
                    {resendCooldown > 0
                      ? `Resend in ${resendCooldown}s`
                      : "Resend code"}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            /* ── STEP 1: SIGN IN / CREATE ACCOUNT FORM ── */
            <div>
              {/* Brand & Heading */}
              <div className="pr-8 mb-5">
                <div className="flex items-center gap-2 mb-2.5">
                  <span className="inline-flex items-center justify-center h-7 w-7 rounded-lg bg-[#4a0f17] text-white">
                    <Heart className="h-3.5 w-3.5 fill-white" />
                  </span>
                  <span className="text-sm font-black tracking-[-0.04em] text-[#221712]">
                    lovepage<span className="text-[#cf493e]">.</span>
                  </span>
                </div>

                <h3 className="text-2xl font-bold tracking-[-0.025em] text-[#221712] leading-tight">
                  {authModalOptions.title ||
                    (mode === "signin" ? "Welcome back" : "Create your account")}
                </h3>
                <p className="text-xs sm:text-[13px] text-[#6f5d51] mt-1 leading-relaxed">
                  {authModalOptions.subtitle ||
                    (mode === "signin"
                      ? "Sign in to access your saved templates and share links."
                      : "Save your creations, unlock templates, and share permanent links.")}
                </p>
              </div>

              {/* Segmented Switcher: Sign In / Create Account */}
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#f3ece2] border border-[#e7dac9] rounded-xl mb-4">
                <button
                  type="button"
                  onClick={() => handleSwitchMode("signin")}
                  className={`h-9 rounded-lg text-xs sm:text-[13px] font-semibold transition-all cursor-pointer ${
                    mode === "signin"
                      ? "bg-white text-[#221712] shadow-xs"
                      : "text-[#7d6a5c] hover:text-[#221712]"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchMode("signup")}
                  className={`h-9 rounded-lg text-xs sm:text-[13px] font-semibold transition-all cursor-pointer ${
                    mode === "signup"
                      ? "bg-white text-[#221712] shadow-xs"
                      : "text-[#7d6a5c] hover:text-[#221712]"
                  }`}
                >
                  Sign Up
                </button>
              </div>

              {/* Alerts / Feedback */}
              {errorMsg && (
                <div className="mb-4 p-3 rounded-xl bg-[#fef2f2] border border-[#f5c2c0] text-[#9b1c1c] text-xs font-medium flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div className="mb-4 p-3 rounded-xl bg-[#f0fdf4] border border-[#bbf7d0] text-[#166534] text-xs font-medium flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#16a34a] shrink-0 mt-0.5" />
                  <span>{successMsg}</span>
                </div>
              )}

              {/* Quick 1-Tap Google Button at the Top */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isLoading}
                className="w-full h-11 px-4 rounded-xl bg-white hover:bg-[#f9f5ef] border border-[#d9cbb8] hover:border-[#bba992] text-[#221712] text-sm font-semibold flex items-center justify-center gap-2.5 shadow-[0_1px_2px_rgba(34,23,18,0.05)] transition-all active:scale-[0.985] cursor-pointer disabled:opacity-60"
              >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Continue with Google</span>
              </button>

              {/* Divider */}
              <div className="relative my-4">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-[#ece1d3]" />
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-[#fffdf9] px-3 text-[11px] font-medium text-[#8c7a6c]">
                    or with email
                  </span>
                </div>
              </div>

              {/* Email & Password Form */}
              <form onSubmit={handleSubmit} className="space-y-3.5">
                {mode === "signup" && (
                  <div>
                    <label
                      htmlFor="auth-name"
                      className="block text-xs font-semibold text-[#43342c] mb-1.5"
                    >
                      Name <span className="text-[#9c897c] font-normal">(optional)</span>
                    </label>
                    <div className="relative">
                      <UserIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9c897c] pointer-events-none" />
                      <input
                        id="auth-name"
                        type="text"
                        autoComplete="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your name"
                        className="w-full h-11 pl-10 pr-4 rounded-xl bg-white border border-[#d9cbb8] text-[#221712] text-sm focus:outline-none focus:ring-2 focus:ring-[#4a0f17]/15 focus:border-[#4a0f17] transition-all placeholder:text-[#a89587]"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-semibold text-[#43342c] mb-1.5"
                  >
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9c897c] pointer-events-none" />
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@gmail.com"
                      className="w-full h-11 pl-10 pr-4 rounded-xl bg-white border border-[#d9cbb8] text-[#221712] text-sm focus:outline-none focus:ring-2 focus:ring-[#4a0f17]/15 focus:border-[#4a0f17] transition-all placeholder:text-[#a89587]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-semibold text-[#43342c] mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9c897c] pointer-events-none" />
                    <input
                      id="auth-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={mode === "signup" ? "new-password" : "current-password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === "signup" ? "Minimum 6 characters" : "Enter your password"}
                      className="w-full h-11 pl-10 pr-11 rounded-xl bg-white border border-[#d9cbb8] text-[#221712] text-sm focus:outline-none focus:ring-2 focus:ring-[#4a0f17]/15 focus:border-[#4a0f17] transition-all placeholder:text-[#a89587]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#9c897c] hover:text-[#221712] transition-colors p-1.5 rounded-lg cursor-pointer"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {mode === "signup" && (
                  <div>
                    <label
                      htmlFor="auth-confirm-password"
                      className="block text-xs font-semibold text-[#43342c] mb-1.5"
                    >
                      Confirm password
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9c897c] pointer-events-none" />
                      <input
                        id="auth-confirm-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter your password"
                        className={`w-full h-11 pl-10 pr-10 rounded-xl bg-white border text-[#221712] text-sm focus:outline-none focus:ring-2 transition-all placeholder:text-[#a89587] ${
                          confirmPassword.length > 0 && confirmPassword !== password
                            ? "border-[#dc2626] focus:border-[#dc2626] focus:ring-[#dc2626]/15"
                            : "border-[#d9cbb8] focus:border-[#4a0f17] focus:ring-[#4a0f17]/15"
                        }`}
                      />
                      {confirmPassword.length > 0 && confirmPassword === password && (
                        <CheckCircle2 className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#16a34a] pointer-events-none" />
                      )}
                    </div>
                  </div>
                )}

                {/* Primary Email Submit Button */}
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-11 sm:h-12 mt-1 rounded-xl bg-[#4a0f17] hover:bg-[#611620] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-[0_8px_20px_-8px_rgba(74,15,23,0.55)] transition-all active:scale-[0.985] cursor-pointer disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>
                        {mode === "signin" ? "Signing in…" : "Sending code…"}
                      </span>
                    </>
                  ) : (
                    <>
                      <span>
                        {mode === "signin" ? "Sign in" : "Create account"}
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>

              {/* Footer Switch Prompt */}
              <p className="mt-5 pt-4 border-t border-[#ece1d3] text-center text-xs text-[#6f5d51]">
                {mode === "signin" ? (
                  <>
                    New to LovePage?{" "}
                    <button
                      type="button"
                      onClick={() => handleSwitchMode("signup")}
                      className="font-semibold text-[#4a0f17] hover:underline cursor-pointer"
                    >
                      Create a free account
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?{" "}
                    <button
                      type="button"
                      onClick={() => handleSwitchMode("signin")}
                      className="font-semibold text-[#4a0f17] hover:underline cursor-pointer"
                    >
                      Sign in
                    </button>
                  </>
                )}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
