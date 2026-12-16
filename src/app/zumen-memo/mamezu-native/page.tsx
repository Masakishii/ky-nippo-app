"use client";

import React from "react";
import MamezuCanvas from "@/components/mamezu/MamezuCanvas";

export default function MamezuNativeTestPage() {
  return (
    <div className="h-screen w-screen flex flex-col bg-slate-950">
      <div className="h-10 bg-slate-900 border-b border-slate-800 px-4 flex items-center justify-between text-xs text-slate-200">
        <span className="font-bold">📐 豆図プロ（Next.js ネイティブ描画エンジン・テスト）</span>
        <a href="/zumen-memo" className="text-sky-400 hover:underline">← 図面メモへ戻る</a>
      </div>
      <div className="flex-1 min-h-0">
        <MamezuCanvas />
      </div>
    </div>
  );
}
