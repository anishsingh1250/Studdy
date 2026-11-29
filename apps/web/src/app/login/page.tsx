import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { AuthForm } from "@/components/forms";
import { Pip } from "@/components/Pip";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await getUser()) redirect("/dashboard");
  return (
    <main className="flex flex-1 items-center justify-center px-5 py-16">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-6 flex items-center gap-2">
          <Pip size={40} />
          <span className="font-display text-[32px] font-black leading-none">Studdy</span>
        </Link>
        <div className="sheet rounded-xl p-7">
          <h1 className="mb-6 font-display text-[40px] font-black leading-none">Sign in</h1>
          <AuthForm mode="login" />
        </div>
        <p className="mt-4 text-center text-[15px] text-ink-2">
          New here?{" "}
          <Link href="/setup" className="font-bold text-ink underline underline-offset-4">
            Create a parent account
          </Link>
        </p>
      </div>
    </main>
  );
}
