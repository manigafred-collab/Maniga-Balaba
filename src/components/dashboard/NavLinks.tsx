"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

export function NavLinks({ items }: { items: { href: string; label: string }[] }) {
  const pathname = usePathname();
  return (
    <ul className="flex flex-col gap-0.5">
      {items.map((item) => {
        const active = item.href === "/app" ? pathname === "/app" : pathname.startsWith(item.href);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn("block rounded-lg px-3 py-2 text-[15px]", active ? "bg-indigo-soft font-semibold text-indigo" : "text-ink hover:bg-ink/5")}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
