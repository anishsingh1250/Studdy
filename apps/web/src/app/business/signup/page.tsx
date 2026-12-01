import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { AuthForm } from "@/components/forms";
import { Pip } from "@/components/Pip";

export const metadata: Metadata = { title: "Create a company account" };

export default async function BusinessSignupPage() {
  if (await getUser()) redirect("/dashboard");
  return (
    <main className="flex flex-1 items-center justify-center px-5 py-16">
      <div className="w-full max-w-md">
        <Link href="/business" className="mb-6 flex items-center gap-2">
          <Pip size={40} />
          <span className="font-display text-[32px] font-black leading-none">Studdy</span>
          <span className="ml-1 text-[15px] text-ink-3">for teams</span>
        </Link>
        <div className="sheet rounded-xl p-7">
          <h1 className="mb-2 font-display text-[40px] font-black leading-none">Create a company account</h1>
          <p className="mb-6 text-[15px] text-ink-2">Free while Studdy is in beta. Next you add employees and install Studdy on their computers.</p>
          <AuthForm mode="signup" business />
        </div>
        <p className="mt-4 text-center text-[15px] text-ink-2">
          Already have an account?{" "}
          <Link href="/login" className="font-bold text-ink underline underline-offset-4">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
