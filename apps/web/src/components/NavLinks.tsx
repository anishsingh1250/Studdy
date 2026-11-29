"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/dashboard", label: "Students" },
  { href: "/dashboard/sources", label: "Study sources" },
  { href: "/dashboard/devices", label: "Computers" },
  { href: "/dashboard/settings", label: "Settings" },
  { href: "/leaderboard", label: "Leaderboard" },
];

export function NavLinks({ isAdmin = false }: { isAdmin?: boolean }) {
  const path = usePathname();
  const links = isAdmin ? [...LINKS, { href: "/dashboard/admin", label: "Admin" }] : LINKS;
  return (
    <nav aria-label="Main" className="flex flex-wrap items-center gap-x-1 gap-y-1">
      {links.map((l) => {
        const active = l.href === "/dashboard" ? path === "/dashboard" || path.startsWith("/dashboard/students") : path.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 text-[15px] font-bold transition-colors ${active ? "hl text-ink" : "text-ink-2 hover:text-ink"}`}
            style={active ? ({ "--hl": "var(--hl-idle)" } as React.CSSProperties) : undefined}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
