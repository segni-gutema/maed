"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Home, Lock, QrCode, Settings } from "lucide-react";

const TABS = [
  { label: "Home", href: "/dashboard", Icon: Home },
  { label: "Menu", href: "/dashboard/menu", Icon: BookOpen },
  { label: "QR", href: "/dashboard/qr", Icon: QrCode },
  { label: "Settings", href: "/dashboard/settings", Icon: Settings },
] as const;

export function DashboardTabs({ qrLocked = false }: { qrLocked?: boolean }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Dashboard"
      className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-4 border-t border-[var(--maed-border)] bg-[var(--maed-surface)] px-2 pt-[5px] pb-[calc(5px+env(safe-area-inset-bottom))] md:static md:mx-auto md:w-full md:max-w-3xl md:rounded-2xl md:border md:py-1.5"
    >
      {TABS.map(({ label, href, Icon }) => {
        const active =
          pathname === href ||
          (href !== "/dashboard" && pathname.startsWith(`${href}/`));
        const locked = href === "/dashboard/qr" && qrLocked;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            aria-label={locked ? "QR code — publish first" : undefined}
            className={`relative flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1 text-[10.5px] font-semibold ${
              active
                ? "bg-[var(--maed-accent-light)] text-[var(--maed-accent-dark)]"
                : "text-[var(--maed-muted)]"
            }`}
          >
            <Icon className="size-[22px]" aria-hidden />
            <span>{label}</span>
            {locked ? (
              <span
                aria-hidden
                className="absolute top-1 right-[calc(50%-17px)] grid size-4 place-items-center rounded-full bg-[var(--maed-paper-dark)] text-[var(--maed-muted)]"
              >
                <Lock className="size-[10px]" />
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
