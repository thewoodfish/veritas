"use client";

import { usePathname } from "next/navigation";

export function NavLinks() {
  const path = usePathname();
  const link = (href: string, label: string) => (
    <a
      href={href}
      className={`text-sm transition-colors ${
        path === href ? "text-white border-b border-white pb-0.5" : "text-gray-500 hover:text-gray-200"
      }`}
    >
      {label}
    </a>
  );
  return (
    <div className="ml-auto flex gap-8">
      {link("/issuer", "Issuer")}
      {link("/verify", "Verify")}
    </div>
  );
}
