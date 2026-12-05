"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/app/lib/auth-client";
import { authErrorCopyFor } from "@/lib/auth-errors";
import { authCopy, authErrorCopy } from "@/lib/copy";
import { feedbackDeepLink } from "@/lib/feedback";

type Mode = "signup" | "signin";

type AuthFormProps = {
  initialMode?: Mode;
  next?: string;
  initialError?: string;
};

const inputClass =
  "mt-1 block w-full rounded-lg border border-[var(--maed-line,#d8cdc0)] bg-white px-3 py-2.5 text-[15px] text-[var(--maed-ink,#1f1a17)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--maed-accent,#8a4b2a)]";

const MODE_COPY = {
  signup: {
    tab: authCopy.createAccountTab,
    title: authCopy.signupTitle,
    autoComplete: "new-password",
    idle: authCopy.signupTitle,
    pending: authCopy.creating,
  },
  signin: {
    tab: authCopy.signInTab,
    title: authCopy.signinTitle,
    autoComplete: "current-password",
    idle: authCopy.signInCta,
    pending: authCopy.signingIn,
  },
} as const;

export function AuthForm({
  initialMode = "signin",
  next,
  initialError,
}: AuthFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [banner, setBanner] = useState<string | null>(initialError ?? null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const modeCopy = MODE_COPY[mode];

  function switchMode(nextMode: Mode) {
    setMode(nextMode);
    setBanner(null);
    setFieldError(null);
  }

  async function handleEmail(event: React.FormEvent) {
    event.preventDefault();
    setBanner(null);
    setFieldError(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFieldError(authErrorCopy.email);
      return;
    }
    if (password.length < 8 || password.length > 128) {
      setFieldError(authErrorCopy.passwordMin);
      return;
    }
    if (mode === "signup" && !agreed) {
      setBanner(authCopy.termsRequired);
      return;
    }

    setPending(true);
    try {
      if (mode === "signup") {
        const { error } = await authClient.signUp.email({
          name: email.trim().split("@")[0] || "Owner",
          email: email.trim(),
          password,
        });
        if (error) {
          setBanner(authErrorCopyFor(error));
          return;
        }
        router.push("/onboarding/step1");
      } else {
        const { error } = await authClient.signIn.email({
          email: email.trim(),
          password,
        });
        if (error) {
          setBanner(authErrorCopyFor(error));
          return;
        }
        router.push(next || "/dashboard");
      }
      router.refresh();
    } catch {
      setBanner(authErrorCopy.generic);
    } finally {
      setPending(false);
    }
  }

  async function handleGoogle() {
    setBanner(null);
    setFieldError(null);

    if (mode === "signup" && !agreed) {
      setBanner(authCopy.termsRequired);
      return;
    }

    setPending(true);
    try {
      const { error } = await authClient.signIn.social({
        provider: "google",
        callbackURL: mode === "signin" && next ? next : "/dashboard",
      });
      if (error) setBanner(authErrorCopyFor(error));
    } catch {
      setBanner(authErrorCopy.generic);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-[var(--maed-line,#d8cdc0)] bg-white p-6 shadow-sm sm:p-8">
      <div role="tablist" aria-label="Account access" className="mb-6 flex gap-2 border-b border-[var(--maed-line,#d8cdc0)]">
        {(["signup", "signin"] as const).map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={mode === value}
            onClick={() => switchMode(value)}
            className={`flex-1 border-b-2 px-3 py-2.5 text-sm font-medium ${
              mode === value
                ? "border-[var(--maed-accent,#8a4b2a)] text-[var(--maed-ink,#1f1a17)]"
                : "border-transparent text-[var(--maed-muted,#6b5f56)]"
            }`}
          >
            {MODE_COPY[value].tab}
          </button>
        ))}
      </div>

      <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold">
        {modeCopy.title}
      </h1>

      {banner && (
        <div
          role="alert"
          className="mt-4 rounded-lg bg-[var(--maed-danger-bg,#fff1ef)] px-3 py-2.5 text-sm text-[var(--maed-danger,#8a2b1f)]"
        >
          {banner}
        </div>
      )}

      <div role="tabpanel" className="mt-6 space-y-5">
        {mode === "signup" && (
          <div className="space-y-2">
            <input
              type="checkbox"
              id="terms"
              checked={agreed}
              onChange={(event) => setAgreed(event.target.checked)}
              aria-labelledby="terms-label"
              className="size-4 accent-[var(--maed-accent,#8a4b2a)]"
            />
            <span id="terms-label" className="ml-2 text-sm">
              I agree to the{" "}
              <a
                href="/terms"
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
              >
                Terms of Service
              </a>{" "}
              and{" "}
              <a
                href="/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
              >
                Privacy Policy
              </a>
              .
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={() => void handleGoogle()}
          disabled={pending}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--maed-line,#d8cdc0)] bg-white px-4 py-3 text-sm font-medium disabled:opacity-60"
        >
          {pending && (
            <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
          )}
          {authCopy.googlePrimary}
        </button>

        <div className="flex items-center gap-3 text-xs uppercase tracking-wide text-[var(--maed-muted,#6b5f56)]">
          <span className="h-px flex-1 bg-[var(--maed-line,#d8cdc0)]" />
          {authCopy.orDivider}
          <span className="h-px flex-1 bg-[var(--maed-line,#d8cdc0)]" />
        </div>

        <form onSubmit={(event) => void handleEmail(event)} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium">
              {authCopy.email}
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium">
              {authCopy.password}
            </label>
            <input
              id="password"
              type="password"
              autoComplete={modeCopy.autoComplete}
              required
              minLength={8}
              maxLength={128}
              placeholder={authCopy.passwordPlaceholder}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={inputClass}
            />
          </div>
          {fieldError && <p className="text-sm text-[var(--maed-danger,#8a2b1f)]">{fieldError}</p>}

          <button
            type="submit"
            disabled={pending}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--maed-accent,#8a4b2a)] px-4 py-3 text-sm font-medium text-white disabled:opacity-60"
          >
            {pending && (
              <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
            )}
            {pending ? modeCopy.pending : modeCopy.idle}
          </button>
        </form>

        {mode === "signin" && (
          <p className="text-sm text-[var(--maed-muted,#6b5f56)]">
            {authCopy.noReset}{" "}
            <a
              href={feedbackDeepLink({
                route: "/sign-in",
                note: "I need help signing in.",
              })}
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              {authCopy.whatsappLink}
            </a>
          </p>
        )}

        <p className="text-center text-xs text-[var(--maed-muted,#6b5f56)]">
          {authCopy.footer}
        </p>
      </div>
    </div>
  );
}
