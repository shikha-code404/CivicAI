import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowRight, ShieldCheck } from "lucide-react";
import { DEMO_MODE, getDefaultRouteForRole, useAuth, UserRole } from "@/lib/auth";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export function LoginPage() {
  const { login, loginAsDemoRole } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const user = await login(email, password);
      navigate(getDefaultRouteForRole(user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (role: UserRole) => {
    setError(null);
    setLoading(true);
    try {
      const user = await loginAsDemoRole(role);
      navigate(getDefaultRouteForRole(user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo sign in failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-civic-surface flex flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="text-center">
          <Link to="/" className="inline-flex items-center gap-2 text-civic-navy">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-civic-navy text-emerald-300">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <span className="text-xl font-bold tracking-tight">CivicAI</span>
          </Link>
          <h1 className="mt-4 text-2xl font-bold text-civic-navy">Sign in to CivicAI</h1>
          <p className="mt-1 text-sm text-slate-500">
            Access your citizen dashboard, officer queue, or admin analytics.
          </p>
        </div>

        <Card className="p-6 space-y-5 shadow-elevated">
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Email Address"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
            />
            <Input
              label="Password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
            />

            <div className="flex items-center justify-between text-xs">
              <Link to="/forgot-password" className="text-civic-blue hover:underline font-medium">
                Forgot password?
              </Link>
              <Link to="/signup" className="text-slate-600 hover:text-civic-navy font-medium">
                Create account
              </Link>
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Signing in..." : "Sign In"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          {DEMO_MODE && <div className="border-t border-slate-100 pt-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 text-center mb-3">
              Quick Demo Role Access
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => handleDemoLogin("citizen")}>
                Citizen
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => handleDemoLogin("officer")}>
                Officer
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => handleDemoLogin("admin")}>
                Admin
              </Button>
            </div>
          </div>}
        </Card>

        <p className="text-center text-xs text-slate-500">
          <Link to="/" className="hover:underline">
            ← Back to CivicAI Home
          </Link>
        </p>
      </div>
    </div>
  );
}
