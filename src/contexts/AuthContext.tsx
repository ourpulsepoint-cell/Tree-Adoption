import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import { User, UserRole } from "@/types/tree";
import { APPS_SCRIPT_URL } from "@/config/app";
import { supabase } from "@/integrations/supabase/client";

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signIn: (phone: string, pin?: string) => Promise<{ success: boolean; message: string }>;
  signOut: () => void;
  isAdmin: boolean;
}

const defaultAuthContext: AuthContextType = {
  user: null,
  loading: true,
  signIn: async () => ({ success: false, message: "Not initialized" }),
  signOut: () => {},
  isAdmin: false,
};

const AuthContext = createContext<AuthContextType>(defaultAuthContext);

function buildAppsScriptActionUrl(action: string): string {
  try {
    const url = new URL(APPS_SCRIPT_URL);
    url.searchParams.set("action", action);
    return url.toString();
  } catch {
    const join = APPS_SCRIPT_URL.includes("?") ? "&" : "?";
    return `${APPS_SCRIPT_URL}${join}action=${encodeURIComponent(action)}`;
  }
}

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Listen for Supabase auth state changes (Google login)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (session?.user) {
          const googleUser: User = {
            phone: session.user.email || "",
            name: session.user.user_metadata?.full_name || session.user.email || "User",
            status: "approved",
            role: "planter" as UserRole,
            district: "",
            upazila: "",
            organization: "",
          };
          setUser(googleUser);
          localStorage.setItem("tree_plantation_user", JSON.stringify(googleUser));
          setLoading(false);
        } else if (event === "SIGNED_OUT") {
          setUser(null);
          localStorage.removeItem("tree_plantation_user");
          setLoading(false);
        }
      }
    );

    // Check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        const googleUser: User = {
          phone: session.user.email || "",
          name: session.user.user_metadata?.full_name || session.user.email || "User",
          status: "approved",
          role: "planter" as UserRole,
          district: "",
          upazila: "",
          organization: "",
        };
        setUser(googleUser);
        localStorage.setItem("tree_plantation_user", JSON.stringify(googleUser));
      } else {
        // Fall back to localStorage for phone login
        try {
          const saved = localStorage.getItem("tree_plantation_user");
          if (saved) setUser(JSON.parse(saved));
        } catch {}
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = useCallback(async (phone: string, pin?: string): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch(buildAppsScriptActionUrl("users"));
      if (!res.ok) {
        return { success: false, message: "Unable to verify. Please try again." };
      }
      const users = await res.json();

      if (!Array.isArray(users)) {
        return { success: false, message: "Unable to verify. Please try again." };
      }

      const normalInput = phone.replace(/[^0-9]/g, "");
      const match = users.find((u: any) => {
        const uPhone = String(u.phone || "").replace(/[^0-9]/g, "");
        return uPhone === normalInput;
      });

      if (!match) {
        return { success: false, message: "Phone number not registered. Contact admin." };
      }

      if (String(match.approved).toLowerCase() !== "yes") {
        return { success: false, message: "Your number is pending admin approval." };
      }

      // PIN verification
      const userPin = String(match.pin || "").trim();
      if (userPin) {
        if (!pin) {
          return { success: false, message: "__PIN_REQUIRED__" };
        }
        if (pin.trim() !== userPin) {
          return { success: false, message: "Incorrect PIN. Please try again." };
        }
      }

      const role: UserRole = match.role || "planter";
      const userData: User = {
        phone: String(match.phone || phone),
        name: match.name || phone,
        status: "approved",
        role,
        district: match.district || "",
        upazila: match.upazila || "",
        organization: match.organization || "",
      };
      setUser(userData);
      localStorage.setItem("tree_plantation_user", JSON.stringify(userData));
      return { success: true, message: `Welcome, ${userData.name}!` };
    } catch (err) {
      console.error("Login error:", err);
      return { success: false, message: "Network error. Please try again." };
    }
  }, []);

  const signOut = useCallback(async () => {
    // Sign out from Supabase (Google) and clear local state
    await supabase.auth.signOut();
    setUser(null);
    localStorage.removeItem("tree_plantation_user");
  }, []);

  const isAdmin = user?.role === "admin";

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signOut, isAdmin }}>
      {children}
    </AuthContext.Provider>
  );
}