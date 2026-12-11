"use client";

import React from "react";
import Link from "next/link";
import HiyariHattoStudioEmbed from "@/components/HiyariHattoStudioEmbed";

export default function HiyariPage() {
  return (
    <div className="min-h-screen bg-slate-100 p-2 sm:p-4 space-y-3">
      <div className="max-w-[1680px] mx-auto flex items-center justify-between bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow text-xs">
        <span className="font-extrabold text-sm">⚠️ ヒヤリ・ハット報告書 ＆ 豆図スタジオ Pro</span>
        <Link
          href="/"
          className="bg-white text-slate-900 hover:bg-slate-100 font-bold px-3 py-1.5 rounded-lg"
        >
          ← トップ画面へ戻る
        </Link>
      </div>
      <div className="max-w-[1680px] mx-auto">
        <HiyariHattoStudioEmbed />
      </div>
    </div>
  );
}
