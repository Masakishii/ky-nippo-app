"use client";

import React, { useState } from "react";

export default function RegisterPage() {
  const [accountType, setAccountType] = useState<"corporate" | "personal">("corporate");
  const [companyName, setCompanyName] = useState("");
  const [branchName, setBranchName] = useState("本社");
  const [region, setRegion] = useState("関東");
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [defaultDailyWage, setDefaultDailyWage] = useState(12000);
  const [defaultOvertimeRate, setDefaultOvertimeRate] = useState(2000);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [result, setResult] = useState<{
    user: { email: string };
    organization: { id: string; name: string; accountType: string; inviteCode: string };
    branch: { name: string };
    member: { name: string };
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (password.length < 6) {
      setErrorMsg("パスワードは6文字以上で入力してください");
      return;
    }
    if (password !== passwordConfirm) {
      setErrorMsg("確認用パスワードが一致しません");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/org/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountType,
          companyName,
          branchName: accountType === "corporate" ? branchName : "個人拠点",
          region,
          ownerName,
          email,
          password,
          defaultDailyWage,
          defaultOvertimeRate,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "登録に失敗しました");
      } else {
        setResult(data);
      }
    } catch {
      setErrorMsg("通信エラーが発生しました");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-lg border border-slate-200 p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-extrabold text-slate-900">
              🏢 新規アカウント登録
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              法人・自営業者（組織管理）または個人アカウントを作成します
            </p>
          </div>
          <a
            href="/"
            className="text-xs font-bold text-slate-600 hover:text-slate-900 underline"
          >
            ← ログインへ戻る
          </a>
        </div>

        {result ? (
          <div className="space-y-4">
            <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-4 space-y-2">
              <div className="text-sm font-extrabold text-emerald-900">
                ✅ 登録＆自動ログインが完了しました！
              </div>
              <div className="text-xs text-emerald-950 space-y-1">
                <div>
                  <span className="font-bold">会社名・屋号：</span>
                  {result.organization.name}（
                  {result.organization.accountType === "corporate" ? "法人・自営業者" : "個人アカウント"}）
                </div>
                <div>
                  <span className="font-bold">初期拠点：</span>
                  {result.branch.name}
                </div>
                <div>
                  <span className="font-bold">ログインID：</span>
                  <span className="font-mono">{result.user.email}</span>
                </div>
                <div className="pt-2">
                  <span className="text-[11px] font-bold text-slate-600 block">
                    応援・メンバー招待コード（控え）：
                  </span>
                  <span className="inline-block mt-1 px-3 py-1 bg-slate-900 text-amber-300 font-mono font-extrabold text-base rounded-lg">
                    {result.organization.inviteCode}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <a
                href="/"
                className="py-2.5 text-center bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl"
              >
                📱 日報・KYアプリを開く
              </a>
              <a
                href="/board"
                className="py-2.5 text-center bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded-xl"
              >
                🗂️ 縦札配置盤を開く
              </a>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            {/* アカウント種別選択 */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAccountType("corporate")}
                className={`p-3 rounded-xl border-2 text-left transition ${
                  accountType === "corporate"
                    ? "border-emerald-600 bg-emerald-50"
                    : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <div className="font-extrabold text-slate-900">🏢 法人・自営業者</div>
                <div className="text-[10px] text-slate-600 mt-1">
                  本社・営業所、管理者・作業員の権限や現場を一括管理
                </div>
              </button>
              <button
                type="button"
                onClick={() => setAccountType("personal")}
                className={`p-3 rounded-xl border-2 text-left transition ${
                  accountType === "personal"
                    ? "border-amber-500 bg-amber-50"
                    : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <div className="font-extrabold text-slate-900">👤 個人アカウント</div>
                <div className="text-[10px] text-slate-600 mt-1">
                  1人用＋スポットの応援メンバーを班として受入可能
                </div>
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {accountType === "corporate" ? "会社名・屋号（必須）" : "屋号・活動名（必須）"}
                </label>
                <input
                  type="text"
                  required
                  placeholder={accountType === "corporate" ? "例：株式会社第一管理" : "例：山田解体工業"}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
                />
              </div>

              {accountType === "corporate" && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    初期拠点名（本社・支店・営業所）
                  </label>
                  <input
                    type="text"
                    placeholder="例：本社、市川営業所、千葉支店"
                    value={branchName}
                    onChange={(e) => setBranchName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  代表者・管理者氏名（必須）
                </label>
                <input
                  type="text"
                  required
                  placeholder="例：佐藤 太郎"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
                />
              </div>

              {/* ログイン認証情報 */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2.5">
                <div className="text-[11px] font-extrabold text-slate-700">🔐 ログイン情報（必須）</div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                    ログイン用メールアドレス（またはID）
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="例：admin@daiichi-kanri.jp"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                      パスワード（6文字以上）
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      placeholder="••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                      パスワード（確認）
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      placeholder="••••••"
                      value={passwordConfirm}
                      onChange={(e) => setPasswordConfirm(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">地域エリア</label>
                  <input
                    type="text"
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">標準日当(円)</label>
                  <input
                    type="number"
                    value={defaultDailyWage}
                    onChange={(e) => setDefaultDailyWage(Number(e.target.value))}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">標準残業単価</label>
                  <input
                    type="number"
                    value={defaultOvertimeRate}
                    onChange={(e) => setDefaultOvertimeRate(Number(e.target.value))}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-xl font-mono"
                  />
                </div>
              </div>
            </div>

            {errorMsg && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 font-bold rounded-xl">
                ⚠️ {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-extrabold rounded-xl shadow-sm text-sm"
            >
              {submitting ? "登録中..." : "この内容でアカウントを作成して開始"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
