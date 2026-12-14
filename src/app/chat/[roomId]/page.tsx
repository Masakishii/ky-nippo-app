"use client";

import React, { useEffect, useState, useRef, useCallback } from "react";
import { useParams } from "next/navigation";

type RoomInfo = {
  room_id: string;
  room_name: string;
  kouban_no: string;
  expires_at: number;
  max_members: number;
  requires_passcode: boolean;
};
type Member = { member_id: string; display_name: string; joined_at: number };
type ChatMsg = {
  id: number;
  sender_id: string;
  sender_name: string;
  target_id: string;
  target_name: string;
  body: string;
  image_path: string;
  file_name?: string;
  file_mime?: string;
  created_at: number;
};

const DEVICE_KEY = "ky_chat_device_id_v1";

function getDeviceId() {
  if (typeof window === "undefined") return "";
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = "dev_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

function isImageAttachment(m: ChatMsg): boolean {
  if (!m.image_path) return false;
  if (m.file_mime) return m.file_mime.startsWith("image/");
  return /\.(jpe?g|png|gif|webp)$/i.test(m.image_path);
}

export default function ChatRoomPage() {
  const params = useParams<{ roomId: string }>();
  const roomId = decodeURIComponent(String(params?.roomId || ""));

  const [room, setRoom] = useState<RoomInfo | null>(null);
  const [roomError, setRoomError] = useState("");
  const [joined, setJoined] = useState(false);

  const [displayName, setDisplayName] = useState("");
  const [passcode, setPasscode] = useState("");
  const [joinError, setJoinError] = useState("");

  const [myMemberId, setMyMemberId] = useState("");
  const [members, setMembers] = useState<Member[]>([]);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [activeTargetId, setActiveTargetId] = useState<string>("ALL");
  const [readUpTo, setReadUpTo] = useState<Record<string, number>>({});

  const [inputText, setInputText] = useState("");
  const [selectedFile, setSelectedFile] = useState<{ blob: Blob; name: string; isImage: boolean; previewUrl: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [showMention, setShowMention] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState("");

  const lastMsgIdRef = useRef(0);
  const msgEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const devId = getDeviceId();
    setMyMemberId(devId);

    fetch(`/api/chat/rooms/${encodeURIComponent(roomId)}`)
      .then((r) => r.json())
      .then((data) => {
        if (!data.ok) {
          setRoomError(data.error || "ルームが見つかりません");
          return;
        }
        setRoom(data.room);
        setMembers(data.members || []);
        const saved = localStorage.getItem(`ky_chat_sess_${roomId}`);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.displayName) {
            setDisplayName(parsed.displayName);
            setPasscode(parsed.passcode || "");
          }
        }
      })
      .catch(() => setRoomError("通信エラーが発生しました"));
  }, [roomId]);

  const getChannelKey = useCallback(
    (m: ChatMsg) => {
      if (m.target_id === "ALL") return "ALL";
      return m.sender_id === myMemberId ? m.target_id : m.sender_id;
    },
    [myMemberId]
  );

  const pollMessages = useCallback(async () => {
    if (!joined || !myMemberId) return;
    try {
      const res = await fetch(
        `/api/chat/rooms/${encodeURIComponent(roomId)}/messages?memberId=${encodeURIComponent(myMemberId)}&afterId=${lastMsgIdRef.current}`
      );
      const data = await res.json();
      if (!res.ok || !data.ok) {
        if (res.status === 403 || res.status === 410) {
          setRoomError(data.error || "このチャットは終了しました");
          setJoined(false);
        }
        return;
      }
      if (Array.isArray(data.members)) setMembers(data.members);
      const incoming: ChatMsg[] = data.messages || [];
      if (incoming.length > 0) {
        lastMsgIdRef.current = incoming[incoming.length - 1].id;
        setMessages((prev) => {
          const seen = new Set(prev.map((x) => x.id));
          return [...prev, ...incoming.filter((x) => !seen.has(x.id))];
        });
      }
    } catch {}
  }, [joined, myMemberId, roomId]);

  useEffect(() => {
    if (!joined) return;
    pollMessages();
    const timer = setInterval(pollMessages, 2500);
    return () => clearInterval(timer);
  }, [joined, pollMessages]);

  useEffect(() => {
    msgEndRef.current?.scrollIntoView({ behavior: "smooth" });
    const chMsgs = messages.filter((m) => getChannelKey(m) === activeTargetId);
    if (chMsgs.length > 0) {
      setReadUpTo((prev) => ({ ...prev, [activeTargetId]: chMsgs[chMsgs.length - 1].id }));
    }
  }, [messages, activeTargetId, getChannelKey]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError("");
    const res = await fetch(`/api/chat/rooms/${encodeURIComponent(roomId)}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        member_id: myMemberId,
        display_name: displayName.trim(),
        passcode: passcode.trim(),
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      setJoinError(data.error || "入室できませんでした");
      return;
    }
    setDisplayName(data.display_name);
    setMembers(data.members || []);
    localStorage.setItem(
      `ky_chat_sess_${roomId}`,
      JSON.stringify({ displayName: data.display_name, passcode: passcode.trim() })
    );
    setJoined(true);
  };

  const handleSelectFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";

    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const maxEdge = 1280;
          let w = img.width;
          let h = img.height;
          if (Math.max(w, h) > maxEdge) {
            const r = maxEdge / Math.max(w, h);
            w = Math.round(w * r);
            h = Math.round(h * r);
          }
          const c = document.createElement("canvas");
          c.width = w;
          c.height = h;
          c.getContext("2d")?.drawImage(img, 0, 0, w, h);
          c.toBlob(
            (blob) => {
              if (blob) {
                setSelectedFile({
                  blob,
                  name: file.name.replace(/\.[^.]+$/, "") + ".jpg",
                  isImage: true,
                  previewUrl: c.toDataURL("image/jpeg", 0.82),
                });
              }
            },
            "image/jpeg",
            0.82
          );
        };
        img.src = String(ev.target?.result || "");
      };
      reader.readAsDataURL(file);
    } else {
      if (file.size > 20 * 1024 * 1024) {
        alert("ファイルサイズは20MB以下にしてください。");
        return;
      }
      setSelectedFile({
        blob: file,
        name: file.name,
        isImage: false,
        previewUrl: "",
      });
    }
  };

  const handleSend = async (e?: React.FormEvent, quickText?: string) => {
    if (e) e.preventDefault();
    const body = (quickText ?? inputText).trim();
    if (!body && !selectedFile) return;
    setSending(true);
    try {
      const peer = activeTargetId === "ALL" ? null : members.find((m) => m.member_id === activeTargetId);
      const fd = new FormData();
      fd.append("sender_id", myMemberId);
      fd.append("sender_name", displayName);
      fd.append("target_id", activeTargetId);
      fd.append("target_name", peer ? peer.display_name : "全員");
      fd.append("body", body);
      if (selectedFile) {
        fd.append("file", selectedFile.blob, selectedFile.name);
      }

      const res = await fetch(`/api/chat/rooms/${encodeURIComponent(roomId)}/send`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "送信失敗");
      setInputText("");
      setSelectedFile(null);
      await pollMessages();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSending(false);
    }
  };

  if (roomError) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900 border border-rose-800 rounded-2xl p-6 text-center space-y-2">
          <div className="text-2xl">🔒</div>
          <p className="text-sm font-bold text-rose-200">{roomError}</p>
        </div>
      </div>
    );
  }

  if (!room) {
    return <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center text-sm">ルーム読み込み中...</div>;
  }

  if (!joined) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <form onSubmit={handleJoin} className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-4 text-xs">
          <div className="text-center space-y-1">
            <span className="px-2.5 py-1 rounded-full bg-emerald-950 border border-emerald-700 text-emerald-300 font-bold">
              💬 臨時・現場連絡ルーム（最大{room.max_members}人）
            </span>
            <h1 className="text-base font-black text-white pt-1">{room.room_name}</h1>
            <p className="text-[11px] text-amber-300">
              ⏳ 公開期限: {new Date(room.expires_at).toLocaleString("ja-JP")} まで
            </p>
          </div>
          {joinError && <div className="p-2.5 rounded-xl bg-rose-950 border border-rose-700 text-rose-200 font-bold">{joinError}</div>}
          <div>
            <label className="block text-slate-300 font-bold mb-1">あなたの表示名（最大16文字）</label>
            <input
              type="text"
              required
              maxLength={16}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="例: 佐藤（電気）"
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-white font-bold"
            />
          </div>
          {room.requires_passcode && (
            <div>
              <label className="block text-slate-300 font-bold mb-1">入室合言葉（PIN）</label>
              <input
                type="text"
                required
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="PINを入力"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-white font-mono"
              />
            </div>
          )}
          <button type="submit" className="w-full py-3 bg-sky-600 hover:bg-sky-500 text-white font-extrabold rounded-xl">
            🚪 チャットへ入室する
          </button>
        </form>
      </div>
    );
  }

  const others = members.filter((m) => m.member_id !== myMemberId);
  const tabs = [{ id: "ALL", label: "📢 全員" }, ...others.map((o) => ({ id: o.member_id, label: `👤 ${o.display_name}` }))];
  const visibleMsgs = messages.filter((m) => getChannelKey(m) === activeTargetId);

  return (
    <div className="h-screen bg-slate-950 text-slate-100 flex flex-col max-w-2xl mx-auto border-x border-slate-800">
      <header className="px-3 py-2.5 bg-slate-900 border-b border-slate-800 space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-extrabold text-sm truncate">{room.room_name}</h2>
            <div className="text-[10px] text-amber-300">
              ⏳ 期限: {new Date(room.expires_at).toLocaleString("ja-JP", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })} ／ {members.length}/{room.max_members}人
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(window.location.href);
              alert("招待URLをコピーしました");
            }}
            className="px-2.5 py-1.5 rounded-lg bg-cyan-700 text-white text-[11px] font-bold shrink-0"
          >
            🔗 招待URL
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto text-xs font-extrabold">
          {tabs.map((t) => {
            const active = activeTargetId === t.id;
            const readId = readUpTo[t.id] || 0;
            const unread = messages.filter(
              (m) => getChannelKey(m) === t.id && m.id > readId && m.sender_id !== myMemberId
            ).length;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTargetId(t.id)}
                className={`px-3 py-1.5 rounded-xl border shrink-0 flex items-center gap-1.5 ${
                  active
                    ? t.id === "ALL"
                      ? "bg-emerald-600 border-emerald-400 text-white"
                      : "bg-amber-600 border-amber-400 text-white"
                    : "bg-slate-950 border-slate-700 text-slate-300"
                }`}
              >
                <span>{t.label}</span>
                {unread > 0 && <span className="px-1.5 rounded-full bg-rose-600 text-white text-[10px]">{unread}</span>}
              </button>
            );
          })}
        </div>
      </header>

      <main className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {visibleMsgs.length === 0 ? (
          <div className="text-center text-xs text-slate-500 py-10">まだメッセージがありません。</div>
        ) : (
          visibleMsgs.map((m) => {
            const isMine = m.sender_id === myMemberId;
            const isMentioned = !isMine && activeTargetId === "ALL" && (m.body.includes(`@${displayName}`) || m.body.includes("@全員"));
            const isImg = isImageAttachment(m);
            return (
              <div key={m.id} className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}>
                <div className="text-[10px] text-slate-400 mb-0.5 px-1">
                  {isMine ? "自分" : m.sender_name} ・ {new Date(m.created_at).toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" })}
                </div>
                <div
                  className={`max-w-[82%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                    isMine
                      ? "bg-sky-700 text-white"
                      : isMentioned
                      ? "bg-amber-950 border-2 border-amber-400 text-amber-50"
                      : "bg-slate-800 border border-slate-700 text-slate-100"
                  }`}
                >
                  {m.image_path && isImg && (
                    <img
                      src={m.image_path}
                      alt={m.file_name || "添付写真"}
                      onClick={() => setLightboxSrc(m.image_path)}
                      className="max-h-52 rounded-xl mb-1.5 cursor-pointer"
                    />
                  )}
                  {m.image_path && !isImg && (
                    <a
                      href={m.image_path}
                      download={m.file_name || "download"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 px-2.5 py-2 mb-1.5 rounded-xl bg-slate-950/60 border border-white/20 hover:bg-slate-950/90 text-cyan-200 font-bold"
                    >
                      <span>📄</span>
                      <span className="truncate max-w-[180px]">{m.file_name || "添付ファイル"}</span>
                      <span className="text-[10px] underline shrink-0">開く</span>
                    </a>
                  )}
                  {m.body && <div className="whitespace-pre-wrap break-words">{m.body}</div>}
                </div>
              </div>
            );
          })
        )}
        <div ref={msgEndRef} />
      </main>

      {showMention && activeTargetId === "ALL" && (
        <div className="px-3 py-2 bg-slate-800 border-t border-amber-500/60 flex flex-wrap gap-1.5 text-xs">
          {["全員", ...others.map((o) => o.display_name)].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => {
                setInputText((prev) => `${prev ? prev + " " : ""}@${n} `);
                setShowMention(false);
              }}
              className="px-2 py-1 rounded-lg bg-amber-500 text-slate-950 font-extrabold text-[11px]"
            >
              @{n}
            </button>
          ))}
        </div>
      )}

      {selectedFile && (
        <div className="px-3 py-2 bg-slate-800 border-t border-slate-700 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {selectedFile.isImage ? (
              <img src={selectedFile.previewUrl} alt="preview" className="h-10 w-10 object-cover rounded-lg shrink-0" />
            ) : (
              <span className="text-xl shrink-0">📄</span>
            )}
            <span className="text-xs text-cyan-300 font-bold truncate">
              {selectedFile.isImage ? `📷 ${selectedFile.name}（圧縮済）` : selectedFile.name}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSelectedFile(null)}
            className="px-2 py-1 bg-rose-900 text-rose-200 rounded text-xs shrink-0"
          >
            ✕ 取消
          </button>
        </div>
      )}

      <footer className="p-2.5 bg-slate-900 border-t border-slate-800 space-y-1.5 shrink-0">
        <div className="flex gap-1 overflow-x-auto text-[10px] font-bold">
          {["了解しました！", "現場到着しました。", "作業完了しました。", "確認お願いします！"].map((txt) => (
            <button
              key={txt}
              type="button"
              onClick={() => handleSend(undefined, txt)}
              className="px-2 py-1 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-200 whitespace-nowrap"
            >
              {txt}
            </button>
          ))}
        </div>
        <form onSubmit={(e) => handleSend(e)} className="flex items-end gap-1.5">
          <label
            className="p-2.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold cursor-pointer shrink-0"
            title="写真・PDF・Excel・Word等を添付"
          >
            📎
            <input
              type="file"
              accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.zip"
              onChange={handleSelectFile}
              className="hidden"
            />
          </label>
          {activeTargetId === "ALL" && (
            <button
              type="button"
              onClick={() => setShowMention((v) => !v)}
              className="p-2.5 rounded-xl bg-amber-600 text-white font-black text-xs shrink-0"
            >
              @
            </button>
          )}
          <textarea
            rows={1}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="メッセージを入力..."
            className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white resize-none"
          />
          <button
            type="submit"
            disabled={sending}
            className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-extrabold text-xs shrink-0"
          >
            送信
          </button>
        </form>
      </footer>

      {lightboxSrc && (
        <div
          onClick={() => setLightboxSrc("")}
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-3"
        >
          <img src={lightboxSrc} alt="拡大表示" className="max-w-full max-h-full object-contain rounded-lg" />
        </div>
      )}
    </div>
  );
}
