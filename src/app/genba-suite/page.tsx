"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import HiyariHattoStudioEmbed, { GenbaAppTab } from "@/components/HiyariHattoStudioEmbed";

const VALID_TABS: GenbaAppTab[] = [
  "kouban", "logmemo", "sticky", "health", "fieldnote",
  "photo_ledger", "hiyari", "mamezu_new", "mamezu_cad", "mamezu_simple", "drawing_pc"
];

function SuiteBody() {
  const sp = useSearchParams();
  const rawTab = (sp.get("app") || "kouban") as GenbaAppTab;
  const initialApp: GenbaAppTab = VALID_TABS.includes(rawTab) ? rawTab : "kouban";
  return <HiyariHattoStudioEmbed initialApp={initialApp} />;
}

export default function GenbaSuitePage() {
  return (
    <div className="min-h-screen bg-slate-100 p-2 sm:p-4 space-y-3">
      <div className="max-w-[1760px] mx-auto flex flex-wrap items-center justify-between gap-2 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow text-xs">
        <span className="font-extrabold text-sm">
          🏗️ 現場デジタル全10アプリ統合ワークスペース（工番・AIメモ・付箋・健康・野帳・写真台帳・ヒヤリ・豆図Pro）
        </span>
        <Link href="/" className="bg-white text-slate-900 hover:bg-slate-100 font-extrabold px-3 py-1.5 rounded-lg">
          ← トップ画面（KY・日報・請求・管理）へ戻る
        </Link>
      </div>
      <div className="max-w-[1760px] mx-auto">
        <Suspense fallback={<div className="p-8 text-center font-bold">読み込み中...</div>}>
          <SuiteBody />
        </Suspense>
      </div>
    </div>
  );
}
