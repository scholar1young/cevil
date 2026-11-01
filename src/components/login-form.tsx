"use client";

import { ArrowRight } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/interactive";
import { loginAction } from "@/actions/admin";

export function LoginForm() {
  return (
    <ActionForm action={loginAction} className="space-y-3">
      <div>
        <label className="label" htmlFor="email">Official email address</label>
        <input
          id="email"
          className="input"
          type="email"
          name="email"
          required
          autoComplete="username"
          placeholder="Enter your official email"
        />
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <input
          id="password"
          className="input"
          type="password"
          name="password"
          required
          autoComplete="current-password"
          placeholder="Enter your password"
        />
      </div>
      <SubmitButton className="w-full">
        Sign in to the command centre <ArrowRight className="size-3.5" aria-hidden />
      </SubmitButton>
    </ActionForm>
  );
}