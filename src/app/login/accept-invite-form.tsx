"use client";

import { App, Button, Card, Input } from "antd";
import { useState } from "react";
import { acceptInvitation } from "@/app/actions/invitations";
import { authClient } from "@/lib/auth/client";

export function AcceptInviteForm({ token, email }: { token: string; email: string }) {
  const { message } = App.useApp();
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await acceptInvitation({ token, name, password });
      if ("error" in result) {
        message.error(result.error);
        setLoading(false);
        return;
      }
      const { error } = await authClient.signIn.email({ email: result.email, password });
      // The account exists either way; without a session they can sign in normally.
      window.location.assign(error ? "/login" : "/dashboard");
    } catch {
      message.error("Could not create your account. Try again.");
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-[calc(100vh-3.5rem-1px)] items-center justify-center bg-muted px-4 py-8">
      <Card className="w-full max-w-sm">
        <div className="space-y-6">
          <div className="space-y-1">
            <h1 className="text-xl font-semibold">Accept your invitation</h1>
            <p className="text-sm text-muted-foreground">Set up your WADL Tab account</p>
          </div>
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="email">Email</label>
              <Input id="email" type="email" autoComplete="username" value={email} readOnly />
            </div>
            <div className="space-y-1">
              <label htmlFor="name">Name</label>
              <Input
                id="name"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="password">Password</label>
              <Input.Password
                id="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <Button type="primary" htmlType="submit" block loading={loading}>
              {loading ? "Creating account…" : "Create account"}
            </Button>
          </form>
        </div>
      </Card>
    </main>
  );
}
