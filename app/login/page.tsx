import { redirect } from "next/navigation";
import { loginAction } from "@/app/actions";
import { Icon } from "@/app/icons";
import { SubmitButton } from "@/app/SubmitButton";
import { ThemeToggle } from "@/app/ThemeToggle";
import { getCurrentUser } from "@/lib/auth";
import { parseUrlSearchParam } from "@/lib/transaction-pagination";

export const dynamic = "force-dynamic";

type LoginPageProps = {
  searchParams?: Promise<{
    error?: string;
  }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const [params, currentUser] = await Promise.all([searchParams, getCurrentUser()]);

  if (currentUser) {
    redirect("/budget");
  }

  return (
    <main className="auth-shell">
      <div className="auth-theme-toggle">
        <ThemeToggle />
      </div>
      <section className="auth-card">
        <p className="eyebrow">Private budget</p>
        <h1>Sign in</h1>
        <p>Use the account created by the super user. There is no public registration route.</p>

        {parseUrlSearchParam(params?.error) ? (
          <div className="message message-error">{parseUrlSearchParam(params?.error)}</div>
        ) : null}

        <form action={loginAction}>
          <label>
            Username
            <input name="username" autoComplete="username" required />
          </label>
          <label>
            Password
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
          <SubmitButton loadingText="Signing in...">
            <Icon name="login" />
            Sign in
          </SubmitButton>
        </form>
      </section>
    </main>
  );
}
