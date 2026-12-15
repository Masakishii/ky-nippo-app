"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type SiteOption = { site_key: string; site_name: string };
type RoomItem = {
  room_id: string;
  room_name: string;
  kouban_no: string;
  work_end_date: string;
  expires_at: number;
  max_members: number;
  requires_passcode: boolean;
  closed_manually: boolean;
  member_count: number;
  discord_webhook: string;
};

export default function ChatAdminPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const [isStandalone, setIsStandalone] = useState(false);
  const [standaloneMode, setStandaloneMode] = useState<"login" | "register">("login");
  const [saUsername, setSaUsername] = useState("");
  const [saDisplayName, setSaDisplayName] = useState("");
  const [saPassword, setSaPassword] = useState("");
  const [saBusy, setSaBusy] = useState(false);
  const [saErr, setSaErr] = useState("");
  const [orgName, setOrgName] = useState("");
  const [defaultWebhook, setDefaultWebhook] = useState("");
  const [sites, setSites] = useState<SiteOption[]>([]);
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [msg, setMsg] = useState("");

  const [roomId, setRoomId] = useState("");
  const [roomName, setRoomName] = useState("");
  const [workEndDate, setWorkEndDate] = useState("");
  const [passcode, setPasscode] = useState("");
  const [roomWebhook, setRoomWebhook] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const handledQueryRef = useRef(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/chat/admin/overview", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setAuthError(data.error || "管理者ログインが必要です");
        return;
      }
      setAuthError("");
      setIsStandalone(Boolean(data.isStandalone));
      setOrgName(data.orgName || "");
      setDefaultWebhook(data.defaultWebhook || "");
      setSites(data.sites || []);
      const fetchedRooms: RoomItem[] = data.rooms || [];
      setRooms(fetchedRooms);

      // 工番ハブからのURLパラメータ連携（初回のみ）
      if (!handledQueryRef.current && typeof window !== "undefined") {
        handledQueryRef.current = true;
        const params = new URLSearchParams(window.location.search);
        const paramRoom = (
          params.get("room") ||
          params.get("kouban") ||
          params.get("kouban_no") ||
          params.get("site_key") ||
          ""
        ).trim();
        const paramName = (
          params.get("name") ||
          params.get("site_name") ||
          ""
        ).trim();
        const paramEnd = (
          params.get("end") ||
          params.get("dispatch_end") ||
          ""
        ).trim();

        if (paramRoom) {
          const activeRoom = fetchedRooms.find(
            (r) =>
              (r.room_id === paramRoom || r.kouban_no === paramRoom) &&
              !r.closed_manually &&
              Date.now() <= r.expires_at
          );
          if (activeRoom) {
            router.replace(`/chat/${encodeURIComponent(activeRoom.room_id)}`);
            return;
          }
          setRoomId(paramRoom);
        }
        if (paramName) setRoomName(paramName);
        if (paramEnd && /^\d{4}-\d{2}-\d{2}$/.test(paramEnd)) setWorkEndDate(paramEnd);
        if (paramRoom || paramName) {
          setMsg("工番ハブから現場情報を自動入力しました。内容を確認してルームを作成してください。");
        }
      }
    } catch {
      setAuthError("通信エラーが発生しました");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const showNotice = (text: string) => {
    setMsg(text);
    setTimeout(() => setMsg(""), 3500);
  };

  const handleSaveDefaultWebhook = async () => {
    const res = await fetch("/api/chat/admin/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ defaultWebhook }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) return alert(data.error || "保存に失敗しました");
    showNotice("自社の既定 Discord Webhook を保存しました");
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomName.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/chat/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          room_id: roomId.trim(),
          room_name: roomName.trim(),
          kouban_no: roomId.trim(),
          work_end_date: workEndDate,
          passcode: passcode.trim(),
          discord_webhook: roomWebhook.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "作成失敗");
      setRoomId("");
      setRoomName("");
      setWorkEndDate("");
      setPasscode("");
      setRoomWebhook("");
      await loadOverview();
      showNotice(`ルーム「${data.room.room_name}」を作成しました`);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRoom = async (id: string, name: string) => {
    if (!confirm(`ルーム「${name}」と、その中のメッセージ・添付ファイル（フォルダごと）を完全に削除しますか？\n※この操作は取り消せません。`)) return;
    const res = await fetch(`/api/chat/rooms/${encodeURIComponent(id)}/admin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete" }),
    });
    if (res.ok) {
      await loadOverview();
      showNotice("ルームと添付ファイルフォルダを完全に削除しました");
    }
  };

  const handleCloseRoom = async (id: string) => {
    if (!confirm("この臨時チャットを今すぐ強制終了しますか？")) return;
    const res = await fetch(`/api/chat/rooms/${encodeURIComponent(id)}/admin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "close" }),
    });
    if (res.ok) {
      await loadOverview();
      showNotice("ルームを強制終了しました");
    }
  };

  const copyInviteUrl = (id: string) => {
    const url = `${window.location.origin}/chat/${encodeURIComponent(id)}`;
    navigator.clipboard?.writeText(url);
    showNotice(`招待URLをコピーしました: ${url}`);
  };

  if (loading) {
    return <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center text-sm">読み込み中...</div>;
  }

  const handleStandaloneAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaBusy(true);
    setSaErr("");
    try {
      const res = await fetch("/api/chat/standalone/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: standaloneMode,
          username: saUsername,
          displayName: saDisplayName,
          password: saPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setSaErr(data.error || "認証に失敗しました");
        return;
      }
      setSaPassword("");
      await loadOverview();
    } catch {
      setSaErr("通信エラーが発生しました");
    } finally {
      setSaBusy(false);
    }
  };

  const handleStandaloneLogout = async () => {
    await fetch("/api/chat/standalone/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "logout" }),
    });
    setIsStandalone(false);
    await loadOverview();
  };

  if (authError) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
          <div className="text-center space-y-1">
            <h1 className="text-lg font-bold">臨時・現場チャット</h1>
            <p className="text-xs text-slate-400">単体アカウントでログイン・新規作成（有効期限：最終投稿から3か月）</p>
          </div>

          <div className="flex rounded-xl bg-slate-950 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => { setStandaloneMode("login"); setSaErr(""); }}
              className={`flex-1 py-2 rounded-lg ${standaloneMode === "login" ? "bg-sky-600 text-white" : "text-slate-400"}`}
            >
              ログイン
            </button>
            <button
              type="button"
              onClick={() => { setStandaloneMode("register"); setSaErr(""); }}
              className={`flex-1 py-2 rounded-lg ${standaloneMode === "register" ? "bg-emerald-600 text-white" : "text-slate-400"}`}
            >
              新規アカウント作成
            </button>
          </div>

          <form onSubmit={handleStandaloneAuth} className="space-y-3 text-xs">
            <div>
              <label className="block text-slate-300 font-bold mb-1">アカウント名（ログインID）</label>
              <input
                type="text"
                required
                value={saUsername}
                onChange={(e) => setSaUsername(e.target.value)}
                placeholder="例: tanaka01"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              />
            </div>
            {standaloneMode === "register" && (
              <div>
                <label className="block text-slate-300 font-bold mb-1">表示名（チャットに表示される名前）</label>
                <input
                  type="text"
                  required
                  value={saDisplayName}
                  onChange={(e) => setSaDisplayName(e.target.value)}
                  placeholder="例: 田中 太郎"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                />
              </div>
            )}
            <div>
              <label className="block text-slate-300 font-bold mb-1">パスワード</label>
              <input
                type="password"
                required
                value={saPassword}
                onChange={(e) => setSaPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              />
            </div>
            {saErr && <p className="text-rose-400 font-bold">{saErr}</p>}
            <button
              type="submit"
              disabled={saBusy}
              className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold disabled:opacity-50"
            >
              {saBusy ? "処理中..." : standaloneMode === "register" ? "アカウントを作成して開始" : "ログイン"}
            </button>
          </form>

          <div className="pt-3 border-t border-slate-800 text-center space-y-2">
            <p className="text-[11px] text-slate-400">KY-Nippo をご利用の方はこちらからログイン</p>
            <Link href="/" className="inline-block px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold">
              KY-Nippo トップページへ
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-6">
      {isStandalone && (
        <div className="max-w-5xl mx-auto mb-3 px-4 py-2 rounded-xl bg-emerald-950/60 border border-emerald-700/50 flex items-center justify-between text-xs">
          <span className="text-emerald-200 font-bold">💬 単体チャットモード：{orgName}（ルーム期限：最終投稿から3か月）</span>
          <button type="button" onClick={handleStandaloneLogout} className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold">
            ログアウト
          </button>
        </div>
      )}
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div>
            <div className="text-[11px] font-bold text-emerald-400">🏢 {orgName} 専用チャット管理</div>
            <h1 className="text-lg font-black">💬 臨時・現場連絡ルーム管理（マルチテナント対応）</h1>
          </div>
          <Link href="/" className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold">
            ← 日報トップへ戻る
          </Link>
        </div>

        {msg && (
          <div className="p-3 rounded-xl bg-emerald-950 border border-emerald-600 text-emerald-200 text-xs font-bold">
            ✅ {msg}
          </div>
        )}

        {/* 自社デフォルト Discord Webhook */}
        <div className="bg-slate-900 border border-indigo-800/70 rounded-2xl p-4 space-y-2 text-xs">
          <div className="font-extrabold text-indigo-300">
            🔒 自社専用の監査ログ転送先（既定 Discord Webhook URL）
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="url"
              value={defaultWebhook}
              onChange={(e) => setDefaultWebhook(e.target.value)}
              placeholder="https://discord.com/api/webhooks/..."
              className="flex-1 min-w-[240px] bg-slate-950 border border-indigo-700 rounded-xl px-3 py-2 font-mono text-xs"
            />
            <button
              type="button"
              onClick={handleSaveDefaultWebhook}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold"
            >
              💾 保存
            </button>
          </div>
        </div>

        {/* 新規ルーム作成 */}
        <form onSubmit={handleCreateRoom} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
          <h2 className="font-extrabold text-sm text-emerald-300">✨ 新規 臨時チャットルーム作成</h2>
          <div>
            <label className="block text-slate-400 font-bold mb-1">🏗️ 自社の稼働中現場から選択（自動入力）</label>
            <select
              onChange={(e) => {
                const s = sites.find((x) => x.site_key === e.target.value);
                if (s) setRoomName(s.site_name);
              }}
              defaultValue=""
              className="w-full bg-slate-950 border border-cyan-800 rounded-xl px-3 py-2 text-xs font-bold"
            >
              <option value="">-- 自社の現場マスタから呼び出す（任意） --</option>
              {sites.map((s) => (
                <option key={s.site_key} value={s.site_key}>
                  {s.site_name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-300 font-bold mb-1">ルームID / 工番（空欄で自動生成）</label>
              <input
                type="text"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                placeholder="例: A2026-01"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-bold mb-1">現場名・ルームタイトル *</label>
              <input
                type="text"
                required
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                placeholder="例: ○○工場 補修工事"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 font-bold"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-bold mb-1">現場終了予定日（10日後に自動閉鎖）</label>
              <input
                type="date"
                value={workEndDate}
                onChange={(e) => setWorkEndDate(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 font-bold mb-1">入室PIN（任意・空欄可）</label>
              <input
                type="text"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="例: 1234"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-bold mb-1">個別 Discord Webhook（空欄なら自社既定を使用）</label>
              <input
                type="url"
                value={roomWebhook}
                onChange={(e) => setRoomWebhook(e.target.value)}
                placeholder="https://discord.com/api/webhooks/..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 font-mono"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold"
          >
            {submitting ? "作成中..." : "✨ ルームを作成する"}
          </button>
        </form>

        {/* 自社ルーム一覧 */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
          <h2 className="font-extrabold text-sm">📋 自社の臨時チャットルーム一覧（{rooms.length}件）</h2>
          {rooms.length === 0 ? (
            <p className="text-slate-500 py-4 text-center">まだ作成されたルームがありません。</p>
          ) : (
            <div className="space-y-2">
              {rooms.map((r) => {
                const expired = Date.now() > r.expires_at;
                const closed = r.closed_manually || expired;
                return (
                  <div
                    key={r.room_id}
                    className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                      closed ? "bg-slate-950/50 border-slate-800 opacity-60" : "bg-slate-950 border-slate-700"
                    }`}
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="px-1.5 py-0.5 rounded bg-blue-700 text-white font-mono text-[10px]">
                          {r.room_id}
                        </span>
                        <span className="font-extrabold text-sm text-white">{r.room_name}</span>
                        {closed ? (
                          <span className="px-1.5 py-0.5 rounded bg-rose-900 text-rose-200 text-[10px] font-bold">
                            終了済
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-900 text-emerald-200 text-[10px] font-bold">
                            稼働中（{r.member_count}/{r.max_members}人）
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        公開期限: {new Date(r.expires_at).toLocaleString("ja-JP")}
                        {r.requires_passcode ? " ／ 🔒 PINあり" : ""}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {!closed && (
                        <>
                          <Link
                            href={`/chat/${encodeURIComponent(r.room_id)}`}
                            className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold"
                          >
                            🚪 入室
                          </Link>
                          <button
                            type="button"
                            onClick={() => copyInviteUrl(r.room_id)}
                            className="px-3 py-1.5 rounded-lg bg-cyan-700 hover:bg-cyan-600 text-white font-bold"
                          >
                            🔗 招待URL
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCloseRoom(r.room_id)}
                            className="px-3 py-1.5 rounded-lg bg-rose-800 hover:bg-rose-700 text-white font-bold"
                          >
                            🛑 終了
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteRoom(r.room_id, r.room_name)}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-900 text-rose-300 border border-rose-800/60 font-bold"
                      >
                        🗑️ 削除
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
