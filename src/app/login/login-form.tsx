"use client";

import { Alert, App, Button, Card, Input } from "antd";
import { useState } from "react";
import Link from "next/link";
import { authClient } from "@/lib/auth/client";

export function LoginForm({ notice }: { notice?: string }) {
  const { message } = App.useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { error } = await authClient.signIn.email({ email, password });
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

  return (
    <main className="flex min-h-[calc(100vh-3.5rem-1px)] items-center justify-center bg-muted px-4 py-8">
      <Card className="w-full max-w-sm">
        <div className="space-y-6">
          <div className="space-y-1">
            <h1 className="text-xl font-semibold">Sign in</h1>
            <p className="text-sm text-muted-foreground">Access your WADL Tab workspace</p>
          </div>
          {notice ? <Alert type="error" showIcon title={notice} /> : null}
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="email">Email</label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="password">Password</label>
              <Input.Password
                id="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <Button type="primary" htmlType="submit" block loading={loading}>
              {loading ? "Signing in…" : "Sign in"}
            </Button>
          </form>
          <Button
            block
            onClick={async () => {
              await authClient.signIn.social({
                provider: "google",
                callbackURL: "/dashboard",
              });
            }}
          >
            Continue with Google
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            <Link href="/public/draw">View public draw</Link>
          </p>
        </div>
      </Card>
    </main>
  );
}
