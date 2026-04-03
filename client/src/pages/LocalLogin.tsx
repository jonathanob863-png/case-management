/**
 * LocalLogin.tsx — Email + password login/register page for self-hosted deployments.
 *
 * Shown when LOCAL_AUTH_ENABLED=true on the server.
 * Falls back to OAuth redirect when only OAuth is configured.
 */
import { useState } from "react";
import { Shield, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";
import { getLoginUrl } from "@/const";

type Mode = "login" | "register";

function getPasswordStrength(pw: string): { score: number; label: string; color: string } {
  if (!pw) return { score: 0, label: "", color: "" };
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (score <= 1) return { score, label: "Weak", color: "bg-red-500" };
  if (score <= 2) return { score, label: "Fair", color: "bg-orange-400" };
  if (score <= 3) return { score, label: "Good", color: "bg-yellow-400" };
  if (score <= 4) return { score, label: "Strong", color: "bg-green-400" };
  return { score, label: "Very Strong", color: "bg-green-500" };
}

export default function LocalLogin() {
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const authConfigQuery = trpc.auth.config.useQuery();
  const { localAuthEnabled, oauthEnabled, allowRegistration } = authConfigQuery.data ?? {};

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const body: Record<string, string> = { email, password };
      if (mode === "register" && name) body.name = name;

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!res.ok) {
        // Provide specific, actionable messages for known error codes
        if (res.status === 409 && mode === "register") {
          setError("An account with this email already exists. Try signing in instead.");
        } else if (res.status === 403 && mode === "register") {
          setError("Registration is currently closed. Contact your administrator.");
        } else if (res.status === 401) {
          setError("Incorrect email or password. Please try again.");
        } else {
          setError(data.error ?? "Authentication failed. Please try again.");
        }
        return;
      }
      // Reload to trigger auth state refresh
      window.location.href = "/";
    } catch (err) {
      setError("Network error — please try again");
    } finally {
      setLoading(false);
    }
  }

  // While loading auth config, show spinner
  if (authConfigQuery.isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // If local auth is disabled but OAuth is available, redirect to OAuth
  if (!localAuthEnabled && oauthEnabled) {
    window.location.href = getLoginUrl() ?? "/login";
    return null;
  }

  return (
    <div className="flex items-center justify-center min-h-screen bg-background">
      <div className="flex flex-col items-center gap-8 p-8 max-w-sm w-full">
        {/* Logo */}
        <div className="flex flex-col items-center gap-5">
          <div
            className="w-14 h-14 rounded-xl flex items-center justify-center"
            style={{
              background: "oklch(0.620 0.230 250 / 12%)",
              border: "1px solid oklch(0.620 0.230 250 / 30%)",
            }}
          >
            <Shield className="h-7 w-7 text-primary" />
          </div>
          <div className="text-center">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">TriveraCore</h1>
            <p className="text-sm text-muted-foreground mt-1">Intelligence Operations Platform</p>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="w-full flex flex-col gap-4">
          {/* Show Register tab only when registration is open */}
          {allowRegistration !== false && (
            <div className="flex rounded-lg overflow-hidden border border-border text-sm">
              <button
                type="button"
                onClick={() => { setMode("login"); setError(null); }}
                className={`flex-1 py-2 font-medium transition-colors ${mode === "login" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => { setMode("register"); setError(null); }}
                className={`flex-1 py-2 font-medium transition-colors ${mode === "register" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}
              >
                Register
              </button>
            </div>
          )}

          {mode === "register" && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="name">Display Name</Label>
              <Input
                id="name"
                type="text"
                placeholder="Your name"
                value={name}
                onChange={e => setName(e.target.value)}
                autoComplete="name"
              />
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder={mode === "register" ? "At least 8 characters" : "••••••••"}
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                minLength={mode === "register" ? 8 : 1}
                autoComplete={mode === "register" ? "new-password" : "current-password"}
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {mode === "register" && password.length > 0 && (() => {
              const { score, label, color } = getPasswordStrength(password);
              return (
                <div className="flex flex-col gap-1 mt-1">
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map(i => (
                      <div
                        key={i}
                        className={`h-1 flex-1 rounded-full transition-colors duration-200 ${
                          i <= score ? color : "bg-muted"
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Password strength: <span className="font-medium text-foreground">{label}</span>
                    {score < 3 && " — add uppercase, numbers, or symbols"}
                  </p>
                </div>
              );
            })()}
          </div>

          {error && (
            <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{error}</p>
          )}

          <Button type="submit" className="w-full font-semibold" disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            {mode === "login" ? "Sign In" : "Create Account"}
          </Button>
          {mode === "login" && (
            <div className="text-center">
              <a href="/forgot-password" className="text-xs text-muted-foreground hover:text-foreground underline transition-colors">
                Forgot your password?
              </a>
            </div>
          )}
        </form>

        {/* OAuth fallback */}
        {oauthEnabled && (
          <div className="w-full flex flex-col items-center gap-3">
            <div className="flex items-center gap-3 w-full">
              <div className="flex-1 h-px bg-border" />
              <span className="text-xs text-muted-foreground">or</span>
              <div className="flex-1 h-px bg-border" />
            </div>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => { window.location.href = getLoginUrl() ?? "/login"; }}
            >
              Sign in with SSO
            </Button>
          </div>
        )}

        <p className="text-xs text-muted-foreground text-center">
          This portal is restricted to authorised team members.
        </p>
      </div>
    </div>
  );
}
