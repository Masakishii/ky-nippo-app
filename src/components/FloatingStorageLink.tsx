"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const HIDDEN_PREFIXES = [
  "/settings/storage",
  "/register",
  "/logmemo/login",
  "/share",
  "/zumen-memo",
  "/mamezu",
];

export default function FloatingStorageLink() {
  const pathname = usePathname() || "";
  if (HIDDEN_PREFIXES.some((p) => pathname.startsWith(p))) {
    return null;
  }

  return (
    <Link
      href="/settings/storage"
      title="Nextcloud / SharePoint 外部保存設定を開く"
      className="print:hidden fixed bottom-4 right-4 z-50 flex items-center gap-1.5 rounded-full border border-indigo-300 bg-white/95 px-3.5 py-2 text-xs font-bold text-indigo-900 shadow-lg backdrop-blur hover:bg-indigo-50 transition"
    >
      <span>☁️</span>
      <span>外部保存設定</span>
    </Link>
  );
}
