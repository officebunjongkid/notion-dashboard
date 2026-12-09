import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { DEMO_ACCOUNTS, getCurrentUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect("/");
  }

  const appTitle = process.env.NEXT_PUBLIC_APP_TITLE || "BUNJONGKID OS";
  const isDemoAuth = !isSupabaseConfigured();

  const demoAccounts = isDemoAuth
    ? DEMO_ACCOUNTS.map((acc) => ({
        email: acc.email,
        fullName: acc.fullName,
        role: acc.role,
        department: acc.department,
      }))
    : [];

  return (
    <LoginForm
      appTitle={appTitle}
      isDemoAuth={isDemoAuth}
      demoAccounts={demoAccounts}
    />
  );
}
