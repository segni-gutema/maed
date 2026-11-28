"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { label: "Home", href: "/dashboard" },
  { label: "Menu", href: "/dashboard/menu" },
  { label: "QR", href: "/dashboard/qr" },
  { label: "Settings", href: "/dashboard/settings" },
] as const;

export function DashboardTabs() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Dashboard"
      className="fixed inset-x-0 bottom-0 z-10 flex border-t border-[var(--maed-line,#d8cdc0)] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:static md:border-t-0"
    >
      {TABS.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-14 flex-1 items-center justify-center text-sm font-medium ${
              active
                ? "text-[var(--maed-accent,#8a4b2a)]"
                : "text-[var(--maed-muted,#6b5f56)]"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
