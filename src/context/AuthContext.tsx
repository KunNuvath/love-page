"use client";

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { User, Session, AuthError } from "@supabase/supabase-js";
import { supabase, getOrCreateGuestId, resetGuestId } from "@/src/lib/supabase";
import { usePreferences } from "@/src/context/PreferencesContext";

interface AuthModalOptions {
  title?: string;
  subtitle?: string;
  onSuccess?: () => void;
  defaultMode?: "signin" | "signup";
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signInWithEmail: (email: string, password: string) => Promise<{ error: AuthError | null }>;
  signUpWithEmail: (email: string, password: string, name?: string) => Promise<{ error: AuthError | null; session: Session | null; user: User | null }>;
  signInWithGoogle: () => Promise<{ error: AuthError | null }>;
  signOut: () => Promise<void>;
  // Google OAuth 2-step OTP verification
  pendingGoogleEmail: string | null;
  pendingGoogleName: string;
  completeGoogleOtp: () => void;
  cancelGoogleOtp: () => Promise<void>;
  // Modal controls
  isAuthModalOpen: boolean;
  authModalOptions: AuthModalOptions;
  openAuthModal: (options?: AuthModalOptions) => void;
  closeAuthModal: () => void;
  // Post-login required display name & profile modal
  profileDisplayName: string;
  needsProfileName: boolean;
  isProfileModalOpen: boolean;
  openProfileModal: () => void;
  closeProfileModal: () => void;
  saveProfileName: (displayName: string) => Promise<{ error: string | null }>;
}

function getMetadataDisplayName(u: User | null): string {
  if (!u) return "";
  const meta = u.user_metadata || {};
  const candidates = [meta.username, meta.display_name, meta.full_name, meta.name];
  for (const c of candidates) {
    if (typeof c === "string" && c.trim().length > 0) {
      return c.trim().replace(/\s+/g, " ").slice(0, 60);
    }
  }
  return "";
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const GOOGLE_OTP_PENDING_KEY = "lovepage_google_otp_pending";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const { updatePreferences } = usePreferences();
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  // Holds the Google OAuth session until the user confirms the 6-digit OTP sent to their Gmail
  const pendingGoogleSessionRef = useRef<Session | null>(null);
  const [pendingGoogleEmail, setPendingGoogleEmail] = useState<string | null>(null);
  const [pendingGoogleName, setPendingGoogleName] = useState<string>("");

  // Modal state
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalOptions, setAuthModalOptions] = useState<AuthModalOptions>({});
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  const profileDisplayName = getMetadataDisplayName(user);
  const needsProfileName = Boolean(
    !loading &&
      user &&
      !pendingGoogleEmail &&
      (user.user_metadata?.name_confirmed !== true ||
        profileDisplayName.length < 2)
  );

  const applyOrGateSession = useCallback((currentSession: Session | null) => {
    const isGoogleOtpPending =
      typeof window !== "undefined" &&
      localStorage.getItem(GOOGLE_OTP_PENDING_KEY) === "true";

    if (currentSession?.user?.email && isGoogleOtpPending) {
      pendingGoogleSessionRef.current = currentSession;
      setPendingGoogleEmail(currentSession.user.email);
      setPendingGoogleName(
        currentSession.user.user_metadata?.full_name ||
          currentSession.user.user_metadata?.name ||
          ""
      );
      setSession(null);
      setUser(null);
      setIsAuthModalOpen(true);
      return;
    }

    pendingGoogleSessionRef.current = null;
    setPendingGoogleEmail(null);
    setPendingGoogleName("");
    setSession(currentSession);
    setUser(currentSession?.user ?? null);
  }, []);

  useEffect(() => {
    let mounted = true;

    async function initSession() {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (!error && mounted) {
          applyOrGateSession(data.session);
        }
        // Clean OAuth callback params (?code= / #access_token=) via replaceState
        // so pressing Back never bounces through a stale OAuth callback URL.
        if (typeof window !== "undefined") {
          const url = new URL(window.location.href);
          const hasAuthQuery =
            url.searchParams.has("code") || url.searchParams.has("error_description");
          const hasAuthHash =
            window.location.hash.includes("access_token=") ||
            window.location.hash.includes("refresh_token=");
          if (hasAuthQuery || hasAuthHash) {
            url.searchParams.delete("code");
            url.searchParams.delete("state");
            url.searchParams.delete("error");
            url.searchParams.delete("error_description");
            const cleanHash = hasAuthHash ? "" : url.hash;
            window.history.replaceState(
              window.history.state,
              "",
              `${url.pathname}${url.search}${cleanHash}`
            );
          }
        }
      } catch (err) {
        console.warn("Error fetching Supabase session:", err);
      } finally {
        if (mounted) setLoading(false);
      }
    }

    initSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, currentSession) => {
      applyOrGateSession(currentSession);
      setLoading(false);

      // If the user clicked the verification link in their Gmail inbox for email signup,
      // finalize their pending signup password & display name automatically.
      if (currentSession?.user?.email && typeof window !== "undefined") {
        try {
          const rawPending = localStorage.getItem("lovepage_pending_signup");
          if (rawPending) {
            const pending = JSON.parse(rawPending);
            if (
              pending.email &&
              pending.password &&
              pending.email.toLowerCase() === currentSession.user.email.toLowerCase()
            ) {
              localStorage.removeItem("lovepage_pending_signup");
              await fetch("/api/auth/verify-otp", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "finalize-supabase",
                  email: pending.email,
                  password: pending.password,
                  name: pending.name || "",
                }),
              });
            }
          }
        } catch {
          // Ignore storage parse errors
        }
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [applyOrGateSession]);

  // Immediately provision the signed-in user's personal Gmail folder in Supabase Storage
  // and link any guest uploads from before sign-in to their own isolated account.
  useEffect(() => {
    if (!user?.id || !session?.access_token || typeof window === "undefined") return;
    const initKey = `lp_folder_init_${user.id}`;
    try {
      if (sessionStorage.getItem(initKey) === "1") return;
      sessionStorage.setItem(initKey, "1");
    } catch {}

    const guestId = getOrCreateGuestId();
    const headers: Record<string, string> = {
      Authorization: `Bearer ${session.access_token}`,
    };
    if (guestId) {
      headers["x-lovepage-guest-id"] = guestId;
    }

    fetch("/api/storage/init-user", {
      method: "POST",
      headers,
    })
      .then((res) => {
        if (!res.ok) {
          try {
            sessionStorage.removeItem(initKey);
          } catch {}
        } else {
          queryClient.invalidateQueries({ queryKey: ["user-templates"] });
        }
      })
      .catch(() => {
        try {
          sessionStorage.removeItem(initKey);
        } catch {}
      });
  }, [user?.id, session?.access_token, queryClient]);

  const completeGoogleOtp = useCallback(() => {
    try {
      localStorage.removeItem(GOOGLE_OTP_PENDING_KEY);
    } catch {}
    const confirmedSession = pendingGoogleSessionRef.current;
    pendingGoogleSessionRef.current = null;
    setPendingGoogleEmail(null);
    setPendingGoogleName("");
    if (confirmedSession) {
      setSession(confirmedSession);
      setUser(confirmedSession.user);
      // Pull fresh user_metadata from Supabase in case this returning user already set a username
      supabase.auth
        .refreshSession()
        .then(({ data }) => {
          if (data.session) {
            setSession(data.session);
            setUser(data.session.user);
          }
        })
        .catch(() => {});
    }
  }, []);

  const cancelGoogleOtp = useCallback(async () => {
    try {
      localStorage.removeItem(GOOGLE_OTP_PENDING_KEY);
    } catch {}
    pendingGoogleSessionRef.current = null;
    setPendingGoogleEmail(null);
    setPendingGoogleName("");
    setSession(null);
    setUser(null);
    await supabase.auth.signOut().catch(() => {});
  }, []);

  const signInWithEmail = async (email: string, password: string) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error) {
        return { error };
      }

      if (data.user?.user_metadata?.pending_otp_verification === true) {
        await supabase.auth.signOut();
        return {
          error: {
            name: "AuthApiError",
            message: "Email not confirmed. Please verify your email with the code sent to your inbox.",
            status: 400,
          } as AuthError,
        };
      }

      return { error: null };
    } catch (err: any) {
      return { error: err };
    }
  };

  const signUpWithEmail = async (email: string, password: string, name?: string) => {
    try {
      const redirectUrl = typeof window !== "undefined" ? `${window.location.origin}/` : undefined;
      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          emailRedirectTo: redirectUrl,
          data: {
            name: name?.trim() || "",
            display_name: name?.trim() || "",
          },
        },
      });

      if (error) {
        return { error, session: null, user: null };
      }

      return { error: null, session: data.session, user: data.user };
    } catch (err: any) {
      return { error: err, session: null, user: null };
    }
  };

  const signInWithGoogle = async () => {
    try {
      const returnUrl = typeof window !== "undefined" ? window.location.href : "";
      try {
        localStorage.setItem(GOOGLE_OTP_PENDING_KEY, "true");
      } catch {}

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: returnUrl,
          queryParams: {
            prompt: "select_account",
          },
        },
      });
      if (error) {
        try {
          localStorage.removeItem(GOOGLE_OTP_PENDING_KEY);
        } catch {}
      }
      return { error };
    } catch (err: any) {
      try {
        localStorage.removeItem(GOOGLE_OTP_PENDING_KEY);
      } catch {}
      return { error: err };
    }
  };

  const signOut = async () => {
    try {
      try {
        localStorage.removeItem(GOOGLE_OTP_PENDING_KEY);
        if (user?.id) {
          sessionStorage.removeItem(`lp_folder_init_${user.id}`);
        }
      } catch {}
      // Reset browser guest ID on sign-out so another user signing up on the same device
      // never inherits the previous user's guest folder or session.
      resetGuestId();
      pendingGoogleSessionRef.current = null;
      setPendingGoogleEmail(null);
      setPendingGoogleName("");
      setIsProfileModalOpen(false);
      await supabase.auth.signOut();
      setUser(null);
      setSession(null);
      queryClient.removeQueries({ queryKey: ["paddle-checkout"] });
      queryClient.removeQueries({ queryKey: ["user-templates"] });
      queryClient.invalidateQueries({ queryKey: ["template-access"] });
    } catch (err) {
      console.error("Error signing out:", err);
    }
  };

  const openAuthModal = useCallback((options?: AuthModalOptions) => {
    setAuthModalOptions(options || {});
    setIsAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsAuthModalOpen(false);
  }, []);

  const openProfileModal = useCallback(() => {
    setIsProfileModalOpen(true);
  }, []);

  const closeProfileModal = useCallback(() => {
    setIsProfileModalOpen(false);
  }, []);

  const saveProfileName = useCallback(
    async (rawDisplayName: string): Promise<{ error: string | null }> => {
      const cleanName = rawDisplayName.trim().replace(/\s+/g, " ");
      if (cleanName.length < 2) {
        return { error: "Please enter your name (at least 2 characters)." };
      }

      try {
        let accessToken = session?.access_token;
        if (!accessToken) {
          const { data } = await supabase.auth.getSession();
          accessToken = data.session?.access_token;
        }
        if (!accessToken) {
          return { error: "Your session expired. Please sign in again." };
        }

        const res = await fetch("/api/user/profile", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ displayName: cleanName }),
        });

        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          return {
            error: json.error || "Could not save your name. Please try again.",
          };
        }

        // Refresh Supabase JWT + client user_metadata immediately
        const { data: refreshed } = await supabase.auth.refreshSession();
        if (refreshed.session) {
          setSession(refreshed.session);
          setUser(refreshed.session.user);
        } else {
          // Optimistically mirror updated metadata if refreshSession didn't return a new session
          setUser((prev) =>
            prev
              ? {
                  ...prev,
                  user_metadata: {
                    ...prev.user_metadata,
                    username: cleanName,
                    name: cleanName,
                    full_name: cleanName,
                    display_name: cleanName,
                    name_confirmed: true,
                  },
                }
              : prev
          );
        }

        updatePreferences({ displayName: cleanName });
        queryClient.invalidateQueries({ queryKey: ["user-templates"] });
        return { error: null };
      } catch (err: any) {
        return {
          error: err?.message || "Could not save your name right now.",
        };
      }
    },
    [session?.access_token, updatePreferences, queryClient]
  );

  // Keep local displayName preference in sync when user has a confirmed account name
  useEffect(() => {
    if (profileDisplayName && user?.user_metadata?.name_confirmed === true) {
      updatePreferences({ displayName: profileDisplayName });
    }
  }, [profileDisplayName, user?.user_metadata?.name_confirmed, updatePreferences]);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        signOut,
        pendingGoogleEmail,
        pendingGoogleName,
        completeGoogleOtp,
        cancelGoogleOtp,
        isAuthModalOpen,
        authModalOptions,
        openAuthModal,
        closeAuthModal,
        profileDisplayName,
        needsProfileName,
        isProfileModalOpen,
        openProfileModal,
        closeProfileModal,
        saveProfileName,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
