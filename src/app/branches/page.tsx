"use client";

import React from "react";
import Link from "next/link";
import BranchAndVehicleManager from "@/components/BranchAndVehicleManager";

export default function BranchesPage() {
  return (
    <div className="min-h-screen bg-slate-100 p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-4">
        <div className="bg-slate-900 text-white rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow">
          <div>
            <div className="text-[11px] font-extrabold text-amber-400">
              BRANCH & FLEET ADMINISTRATION
            </div>
            <h1 className="text-lg font-extrabold">
              支店・営業所 ＆ 拠点・営業車管理者 統合管理
            </h1>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <Link
              href="/board"
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-3 py-1.5 rounded-lg"
            >
              縦札配置盤へ
            </Link>
            <Link
              href="/"
              className="bg-white text-slate-900 hover:bg-slate-100 font-bold px-3 py-1.5 rounded-lg"
            >
              ← トップ画面へ戻る
            </Link>
          </div>
        </div>

        <BranchAndVehicleManager />
      </div>
    </div>
  );
}
