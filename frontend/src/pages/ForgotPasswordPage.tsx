import React, { useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, CheckCircle2, ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export function ForgotPasswordPage() {
  const { requestPasswordReset } = useAuth();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to send reset link");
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
          <h1 className="mt-4 text-2xl font-bold text-civic-navy">Reset your password</h1>
          <p className="mt-1 text-sm text-slate-500">
            Enter your registered email to receive recovery instructions.
          </p>
        </div>

        <Card className="p-6 space-y-4 shadow-elevated">
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {sent ? (
            <div className="space-y-4 text-center py-2">
              <CheckCircle2 className="h-10 w-10 text-civic-green mx-auto" />
              <div className="text-sm font-semibold text-civic-navy">
                Recovery link dispatched (Demo Mode)
              </div>
              <p className="text-xs text-slate-600">
                If an account exists for <span className="font-medium">{email}</span>, a reset
                link has been simulated.
              </p>
              <Link to="/login" className="block">
                <Button variant="outline" className="w-full">
                  Return to Sign In
                </Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Email Address"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
              />
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Sending..." : "Send Reset Instructions"}
              </Button>
              <p className="text-center text-xs text-slate-600">
                <Link to="/login" className="hover:underline">
                  Back to Sign In
                </Link>
              </p>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
