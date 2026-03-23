import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Phone, Loader2, AlertCircle, Lock, UserPlus } from "lucide-react";
import { APP_NAME } from "@/config/app";
import { lovable } from "@/integrations/lovable";
import { registerUser } from "@/services/api";
import logoOPP from "@/assets/Logo-AI.png";

export default function LoginPage() {
  const { signIn } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  // Registration fields
  const [regName, setRegName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regDistrict, setRegDistrict] = useState("");
  const [regUpazila, setRegUpazila] = useState("");
  const [regOrganization, setRegOrganization] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = phone.replace(/\s/g, "");
    const fullPhone = "+88" + cleaned;
    if (cleaned.length < 10) {
      setMessage({ text: "Please enter a valid phone number.", error: true });
      return;
    }
    setLoading(true);
    setMessage(null);
    const result = await signIn(fullPhone, showPin ? pin : undefined);
    if (!result.success) {
      if (result.message === "__PIN_REQUIRED__") {
        setShowPin(true);
        setMessage({ text: "This account requires a PIN. Please enter your PIN.", error: false });
      } else {
        setMessage({ text: result.message, error: true });
      }
    }
    setLoading(false);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = regPhone.replace(/\s/g, "");
    if (!regName.trim()) {
      setMessage({ text: "Please enter your name.", error: true });
      return;
    }
    if (cleaned.length < 10) {
      setMessage({ text: "Please enter a valid phone number.", error: true });
      return;
    }
    setLoading(true);
    setMessage(null);
    try {
      const result = await registerUser({
        name: regName.trim(),
        phone: "+88" + cleaned,
        district: regDistrict.trim(),
        upazila: regUpazila.trim(),
        organization: regOrganization.trim(),
        approved: "No",
        role: "planter",
        pin: "",
      });
      if (result.success) {
        setMessage({ text: "Registration submitted! Please wait for admin approval.", error: false });
        setRegName("");
        setRegPhone("");
        setRegDistrict("");
        setRegUpazila("");
        setRegOrganization("");
      } else {
        setMessage({ text: result.message || "Registration failed.", error: true });
      }
    } catch {
      setMessage({ text: "Network error. Please try again.", error: true });
    }
    setLoading(false);
  };

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    setMessage(null);
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
      });
      if (result?.error) {
        setMessage({ text: "Google sign-in failed. Please try again.", error: true });
      }
    } catch (err) {
      console.error("Google login error:", err);
      setMessage({ text: "Google sign-in failed. Please try again.", error: true });
    }
    setGoogleLoading(false);
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen px-4 bg-background">
      <div className="bg-card rounded-2xl shadow-lg p-8 max-w-sm w-full">
        <div className="text-center mb-6">
          <img
            src={logoOPP}
            alt="Our Pulse Point Logo"
            className="h-24 mx-auto mb-4 object-contain"
          />
          <h1 className="text-2xl font-bold text-foreground mb-1">{APP_NAME}</h1>
          <p className="text-sm text-muted-foreground">Plant trees. Track growth. Earn rewards.</p>
        </div>

        {/* Mode Toggle */}
        <div className="flex rounded-xl bg-muted p-1 mb-5">
          <button
            onClick={() => { setMode("login"); setMessage(null); }}
            className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${mode === "login" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground"}`}
          >
            Sign In
          </button>
          <button
            onClick={() => { setMode("register"); setMessage(null); }}
            className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${mode === "register" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground"}`}
          >
            Register
          </button>
        </div>

        {mode === "login" ? (
          <>
            {/* Google Sign In */}
            <button
              onClick={handleGoogleLogin}
              disabled={googleLoading || loading}
              className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-xl border border-border bg-background hover:bg-muted transition-colors text-foreground font-medium text-base mb-4 disabled:opacity-50"
            >
              {googleLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                </svg>
              )}
              Sign in with Google
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="flex-1 h-px bg-border" />
              <span className="text-xs text-muted-foreground">or</span>
              <div className="flex-1 h-px bg-border" />
            </div>

            {/* Phone Sign In */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-foreground mb-1.5">Phone Number</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium text-lg">+88</span>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/[^0-9]/g, ""))}
                    placeholder="01XXX XXXXXX"
                    className="input-field pl-12 text-lg"
                    disabled={loading || googleLoading}
                    maxLength={11}
                  />
                </div>
              </div>

              {showPin && (
                <div>
                  <label className="block text-sm font-semibold text-foreground mb-1.5">PIN</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-5 h-5" />
                    <input
                      type="password"
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      placeholder="Enter your PIN"
                      className="input-field pl-12 text-lg"
                      disabled={loading || googleLoading}
                      maxLength={6}
                      autoFocus
                    />
                  </div>
                </div>
              )}

              {message && (
                <div className={`p-3 rounded-lg flex items-start gap-2 text-sm ${
                  message.error ? "bg-destructive/10 text-destructive border border-destructive/30" : "bg-primary/10 text-primary border border-primary/30"
                }`}>
                  <AlertCircle size={16} className="mt-0.5 shrink-0" />
                  <p>{message.text}</p>
                </div>
              )}

              <button type="submit" disabled={loading || googleLoading || !phone.trim()}
                className="btn-submit w-full flex items-center justify-center gap-2 text-lg py-3.5">
                {loading ? (<><Loader2 className="w-5 h-5 animate-spin" /> Checking...</>) : "Sign In"}
              </button>
            </form>

            <p className="text-xs text-muted-foreground text-center mt-6">
              Only admin-approved phone numbers can access this app.
            </p>
          </>
        ) : (
          /* Registration Form */
          <form onSubmit={handleRegister} className="space-y-3">
            <div>
              <label className="block text-sm font-semibold text-foreground mb-1">Full Name *</label>
              <input
                type="text"
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="Enter your full name"
                className="input-field"
                disabled={loading}
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-foreground mb-1">Phone Number *</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">+88</span>
                <input
                  type="tel"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value.replace(/[^0-9]/g, ""))}
                  placeholder="01XXX XXXXXX"
                  className="input-field pl-12"
                  disabled={loading}
                  maxLength={11}
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-semibold text-foreground mb-1">Village / Ward</label>
              <input
                type="text"
                value={regDistrict}
                onChange={(e) => setRegDistrict(e.target.value)}
                placeholder="Enter village or ward"
                className="input-field"
                disabled={loading}
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-foreground mb-1">Upazila / Thana</label>
              <input
                type="text"
                value={regUpazila}
                onChange={(e) => setRegUpazila(e.target.value)}
                placeholder="Enter upazila or thana"
                className="input-field"
                disabled={loading}
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-foreground mb-1">Organization</label>
              <input
                type="text"
                value={regOrganization}
                onChange={(e) => setRegOrganization(e.target.value)}
                placeholder="Enter organization (optional)"
                className="input-field"
                disabled={loading}
              />
            </div>

            {message && (
              <div className={`p-3 rounded-lg flex items-start gap-2 text-sm ${
                message.error ? "bg-destructive/10 text-destructive border border-destructive/30" : "bg-primary/10 text-primary border border-primary/30"
              }`}>
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <p>{message.text}</p>
              </div>
            )}

            <button type="submit" disabled={loading || !regName.trim() || !regPhone.trim()}
              className="btn-submit w-full flex items-center justify-center gap-2 text-base py-3">
              {loading ? (<><Loader2 className="w-5 h-5 animate-spin" /> Submitting...</>) : (<><UserPlus className="w-5 h-5" /> Register</>)}
            </button>

            <p className="text-xs text-muted-foreground text-center mt-2">
              Your registration will be reviewed by an admin before you can log in.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
