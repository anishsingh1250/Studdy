import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { logout } from "@/app/actions";
import { Pip } from "@/components/Pip";
import { NavLinks } from "@/components/NavLinks";

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const user = await requireUser();
  return (
    <div className="flex min-h-full flex-col">
      <header className="border-b border-rule bg-paper/85 backdrop-blur supports-[backdrop-filter]:bg-paper/70">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3">
          <Link href="/dashboard" className="flex items-center gap-2">
            <Pip size={34} mood="study" title="Studdy" />
            <span className="font-display text-[28px] font-black leading-none">Studdy</span>
          </Link>
          <NavLinks adminOnly={user.admin_only} business={user.account_type === "business"} />
          <div className="ml-auto flex items-center gap-3 text-[14px] text-ink-2">
            <span className="hidden sm:inline">{user.company_name ? `${user.name}, ${user.company_name}` : user.name}</span>
            <form action={logout}>
              <button className="font-bold text-ink-2 underline-offset-4 hover:text-ink hover:underline">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8">{children}</main>
    </div>
  );
}
