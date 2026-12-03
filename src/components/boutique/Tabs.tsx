"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

export function BoutiqueTabs({ base }: { base: string }) {
  const pathname = usePathname();
  const items = [
    { href: base, label: "Tableau de bord" },
    { href: `${base}/commandes`, label: "Commandes" },
    { href: `${base}/livraisons`, label: "Livraisons" },
    { href: `${base}/produits`, label: "Produits" },
    { href: `${base}/marketing`, label: "Marketing" },
    { href: `${base}/reglages`, label: "Réglages" },
  ];
  return (
    <nav aria-label="Boutique" className="-mx-1 overflow-x-auto">
      <ul className="flex min-w-max gap-1 border-b border-line px-1">
        {items.map((item) => {
          const active = item.href === base ? pathname === base : pathname.startsWith(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn("-mb-px block border-b-2 px-3 py-2.5 text-[15px]", active ? "border-indigo font-semibold text-indigo" : "border-transparent text-muted hover:text-ink")}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
