"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

type NavLink = {
  label: string;
  href: string;
};

type MobileNavProps = {
  links: readonly NavLink[];
};

export function MobileNav({ links }: MobileNavProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open]);

  function close() {
    setOpen(false);
  }

  return (
    <div
      ref={containerRef}
      className="relative md:hidden"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          close();
          buttonRef.current?.focus();
        }
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-label={open ? "Close menu" : "Menu"}
        aria-expanded={open}
        aria-controls="mobile-navigation"
        onClick={() => setOpen((value) => !value)}
        className="flex size-11 items-center justify-center rounded-full border border-[var(--maed-border-strong)] text-coffee"
      >
        {open ? (
          <X className="size-5" aria-hidden="true" />
        ) : (
          <Menu className="size-5" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div
          id="mobile-navigation"
          className="absolute right-0 top-[calc(100%+0.75rem)] z-30 w-64 rounded-2xl border border-[var(--maed-border)] bg-paper p-2 shadow-[0_18px_40px_rgba(31,26,23,0.18)]"
        >
          <nav aria-label="Mobile" className="flex flex-col">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={close}
                className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-coffee-light hover:bg-paper-dark hover:text-accent-dark"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="mt-2 flex flex-col gap-2 border-t border-[var(--maed-border)] pt-2">
            <Link
              href="/sign-in"
              onClick={close}
              className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-coffee hover:bg-paper-dark"
            >
              Sign in
            </Link>
            <Link
              href="/sign-in?mode=signup"
              onClick={close}
              className="flex min-h-11 items-center justify-center rounded-full border-2 border-accent-dark bg-accent-dark px-4 text-sm font-semibold text-paper hover:border-accent hover:bg-accent"
            >
              Create your free menu
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
