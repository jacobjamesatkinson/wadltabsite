"use client";

import { Alert, App, Button, Card, Input } from "antd";
import { GoogleOutlined } from "@ant-design/icons";
import { useState } from "react";
import Link from "next/link";
import { getLoginMethod } from "@/app/actions/login";
import { unwrap } from "@/lib/action";
import { authClient } from "@/lib/auth/client";
import type { LoginMethod } from "@/lib/auth/login-method";

export function LoginForm({ notice }: { notice?: string }) {
  const { message } = App.useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  /** The account's login method; null while still asking for the email. */
  const [method, setMethod] = useState<LoginMethod | null>(null);
  const [loading, setLoading] = useState(false);

  async function onEmail(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      setMethod(unwrap(await getLoginMethod(email)).method);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setLoading(false);
    }
  }

  async function onPassword(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { error } = await authClient.signIn.email({ email: email.trim(), password });
    if (error) {
      setLoading(false);
      message.error(error.message ?? "Sign in failed");
      return;
    }
    message.success("Signed in");
    // Full navigation so the session cookie is picked up by the server.
    // /dashboard resolves to the role home (/admin, /ha, /coordinator, …).
    window.location.assign("/dashboard");
  }

  async function onGoogle() {
    setLoading(true);
    const { error } = await authClient.signIn.social({
      provider: "google",
      callbackURL: "/dashboard",
      errorCallbackURL: "/login",
      loginHint: email.trim(),
    });
    if (error) {
      setLoading(false);
      message.error(error.message ?? "Sign in failed");
    }
  }

  return (
    <main className="flex min-h-[calc(100vh-3.5rem)] items-start justify-center px-4 py-16">
      <Card className="w-full max-w-sm">
        <div className="space-y-6">
          <h1 className="text-xl font-bold">Sign in</h1>
          {notice && method === null ? <Alert type="error" showIcon title={notice} /> : null}

          {method === null ? (
            <form key="email" onSubmit={onEmail} className="space-y-4">
              <div className="space-y-1">
                <label htmlFor="email">Email</label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <Button type="primary" htmlType="submit" block loading={loading}>
                Next
              </Button>
            </form>
          ) : (
            <form key="method" onSubmit={onPassword} className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate">{email}</span>
                <Button
                  size="small"
                  disabled={loading}
                  onClick={() => {
                    setMethod(null);
                    setPassword("");
                  }}
                >
                  Change email
                </Button>
              </div>
              {method === "google" ? (
                <Button
                  type="primary"
                  block
                  autoFocus
                  icon={<GoogleOutlined />}
                  loading={loading}
                  onClick={onGoogle}
                >
                  Login with Google
                </Button>
              ) : (
                <>
                  {/* Lets password managers match the saved login to this email. */}
                  <input type="hidden" name="username" autoComplete="username" value={email} />
                  <div className="space-y-1">
                    <label htmlFor="password">Password</label>
                    <Input.Password
                      id="password"
                      autoComplete="current-password"
                      autoFocus
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </div>
                  <Button type="primary" htmlType="submit" block loading={loading}>
                    {loading ? "Signing in…" : "Sign in"}
                  </Button>
                </>
              )}
            </form>
          )}

          <p className="text-center text-xs text-muted-foreground">
            <Link href="/public/draw">View public draw</Link>
          </p>
        </div>
      </Card>
    </main>
  );
}
