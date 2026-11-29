import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { AuthForm } from "@/components/forms";
import { Pip } from "@/components/Pip";

export const metadata: Metadata = { title: "Create a parent account" };

export default async function SetupPage() {
  if (await getUser()) redirect("/dashboard");
  return (
    <main className="flex flex-1 items-center justify-center px-5 py-16">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-6 flex items-center gap-2">
          <Pip size={40} />
          <span className="font-display text-[32px] font-black leading-none">Studdy</span>
        </Link>
        <div className="sheet rounded-xl p-7">
          <h1 className="font-display text-[40px] font-black leading-none">Create a parent account</h1>
          <p className="mb-6 mt-2 text-[15px] text-ink-2">You&apos;ll manage students, study sources and the PIN from here.</p>
          <AuthForm mode="signup" />
        </div>
        <p className="mt-4 text-center text-[15px] text-ink-2">
          Already have one?{" "}
          <Link href="/login" className="font-bold text-ink underline underline-offset-4">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
