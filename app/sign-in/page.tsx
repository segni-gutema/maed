import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { destinationAfterSignIn, getSession } from "@/app/lib/guards";
import { authErrorCopyFor } from "@/lib/auth-errors";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = {
  title: "Sign in | maed",
};

// The session read is a request-time check; it must block the redirect.
export const instant = false;

type SignInPageProps = PageProps<"/sign-in">;

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const query = await searchParams;
  const session = await getSession();
  if (session) redirect(await destinationAfterSignIn(session.user.id));

  const oauthError = Array.isArray(query.error) ? query.error[0] : query.error;

  return (
    <main className="container-narrow flex flex-1 flex-col justify-center px-4 py-12">
      <AuthForm
        initialMode={query.mode === "signup" ? "signup" : "signin"}
        next={safeNext(query.next)}
        initialError={oauthError ? authErrorCopyFor({ code: oauthError }) : undefined}
      />
    </main>
  );
}
