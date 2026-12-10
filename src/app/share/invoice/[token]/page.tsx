"use client";

import React, { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";

export default function SharedInvoicePortalPage() {
  const params = useParams();
  const token = String(params?.token || "");

  const [loading, setLoading] = useState(true);
  const [requirePassword, setRequirePassword] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [doc, setDoc] = useState<any>(null);

  const [signerName, setSignerName] = useState("");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [doneMsg, setDoneMsg] = useState("");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [sigUrl, setSigUrl] = useState("");

  const fetchSharedDoc = async (pwd = "") => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch(
        `/api/report-studio/share/${encodeURIComponent(token)}?pwd=${encodeURIComponent(pwd)}`,
        { cache: "no-store" }
      );
      const data = await res.json().catch(() => ({}));
      if (res.status === 401 && data.requirePassword) {
        setRequirePassword(true);
        setLoading(false);
        return;
      }
      if (!res.ok) {
        setErrorMsg(data.error || "帳票データを読み込めませんでした");
        setLoading(false);
        return;
      }
      setRequirePassword(false);
      setDoc(data.document);
      if (data.document?.approvedSigner) setSignerName(data.document.approvedSigner);
    } catch {
      setErrorMsg("通信エラーが発生しました");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) void fetchSharedDoc();
  }, [token]);

  const getPt = (e: any) => {
    const c = canvasRef.current;
    if (!c) return { x: 0, y: 0 };
    const r = c.getBoundingClientRect();
    if (e.touches && e.touches[0]) {
      return { x: e.touches[0].clientX - r.left, y: e.touches[0].clientY - r.top };
    }
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const startDraw = (e: any) => {
    const c = canvasRef.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    drawingRef.current = true;
    const p = getPt(e);
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };

  const moveDraw = (e: any) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const p = getPt(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  };

  const endDraw = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    if (canvasRef.current) setSigUrl(canvasRef.current.toDataURL("image/png"));
  };

  const clearCanvas = () => {
    const c = canvasRef.current;
    const ctx = c?.getContext("2d");
    if (c && ctx) ctx.clearRect(0, 0, c.width, c.height);
    setSigUrl("");
  };

  const handleApprove = async () => {
    if (!signerName.trim() && !sigUrl) {
      alert("ご担当者様のお名前または手書きサインをご入力ください。");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/report-studio/share/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: passwordInput,
          signerName: signerName.trim(),
          signatureDataUrl: sigUrl,
          comment: comment.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.document) {
        setDoc(data.document);
        setDoneMsg("検収承認を送信・記録いたしました。ありがとうございます。");
      } else {
        alert(data.error || "承認送信に失敗しました");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center text-slate-700 font-bold">
        帳票データを読み込んでいます...
      </div>
    );
  }

  if (requirePassword) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6 max-w-md w-full space-y-4">
          <div className="text-xs font-extrabold text-indigo-700">ONLINE DOCUMENT PORTAL</div>
          <h1 className="text-lg font-bold text-slate-900">パスワード保護された帳票です</h1>
          <p className="text-xs text-slate-600">
            担当者より案内された閲覧パスワードを入力してください。
          </p>
          <input
            type="password"
            value={passwordInput}
            onChange={(e) => setPasswordInput(e.target.value)}
            placeholder="閲覧パスワード"
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={() => void fetchSharedDoc(passwordInput)}
            className="w-full bg-indigo-700 hover:bg-indigo-800 text-white font-bold py-2 rounded-lg text-sm"
          >
            帳票を開く
          </button>
        </div>
      </div>
    );
  }

  if (errorMsg || !doc) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow p-6 max-w-md w-full text-center space-y-2">
          <div className="text-rose-600 font-extrabold text-base">{errorMsg || "データがありません"}</div>
        </div>
      </div>
    );
  }

  const snap = doc.snapshot || {};
  const rows: any[] = Array.isArray(snap.rows) ? snap.rows : [];
  const cols: any[] = Array.isArray(snap.columns) ? snap.columns.filter((c: any) => c.visible) : [];

  return (
    <div className="min-h-screen bg-slate-100 py-6 px-3 sm:px-6 space-y-6">
      {/* 上部アクションバー */}
      <div className="print:hidden max-w-5xl mx-auto bg-slate-900 text-white rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow">
        <div>
          <span className="text-[11px] bg-indigo-500 px-2 py-0.5 rounded font-bold mr-2">
            No. {doc.docNo} (第{doc.version}版)
          </span>
          <span className="text-sm font-bold">{doc.docTitle}</span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`text-xs font-bold px-2.5 py-1 rounded ${
              doc.status === "approved"
                ? "bg-emerald-500 text-slate-950"
                : "bg-amber-400 text-slate-950"
            }`}
          >
            {doc.status === "approved" ? "検収承認済" : "ご確認・検収待ち"}
          </span>
          <button
            type="button"
            onClick={() => window.print()}
            className="bg-white text-slate-900 hover:bg-slate-100 font-bold text-xs px-3 py-1.5 rounded"
          >
            印刷 / PDF保存
          </button>
        </div>
      </div>

      {/* 帳票本体 */}
      <div className="max-w-5xl mx-auto bg-white text-slate-900 rounded-xl shadow border border-slate-300 p-6 sm:p-10 space-y-6">
        <div className="flex flex-wrap justify-between items-start gap-4 border-b-2 border-indigo-950 pb-4">
          <div className="space-y-1">
            <div className="text-xs font-mono text-slate-500">文書番号: {doc.docNo}</div>
            <h1 className="text-2xl font-extrabold">{doc.docTitle}</h1>
            <div className="text-base font-bold underline underline-offset-4 pt-1">
              {doc.recipientName} 御中
            </div>
            <div className="text-xs text-slate-600 pt-1">
              対象期間: {doc.dateStart} 〜 {doc.dateEnd}
            </div>
          </div>
          <div className="relative text-right text-xs space-y-0.5 pr-4">
            <div className="text-sm font-extrabold">{snap.orgName || ""}</div>
            {snap.postalCode && <div>〒{snap.postalCode}</div>}
            {snap.address && <div>{snap.address}</div>}
            {snap.invoiceRegNo && (
              <div className="font-mono font-bold">登録番号: {snap.invoiceRegNo}</div>
            )}
            <div className="text-slate-500">
              発行日: {String(doc.issuedAt || "").slice(0, 10)}
            </div>
            {snap.sealDataUrl && (
              <img
                src={snap.sealDataUrl}
                alt="社印"
                className="w-16 h-16 object-contain opacity-85 absolute -right-2 -top-1 pointer-events-none"
              />
            )}
          </div>
        </div>

        {/* 金額サマリー */}
        <div className="bg-slate-50 border border-slate-300 rounded-lg p-4 flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <span className="text-xs font-bold text-slate-600 mr-2">差引ご請求総額（税込）</span>
            <span className="text-2xl font-extrabold font-mono">
              ¥{Number(doc.grandTotal || 0).toLocaleString()} -
            </span>
          </div>
          <div className="text-xs font-mono text-slate-600 space-x-3">
            <span>税抜小計: ¥{Number(doc.subtotal || 0).toLocaleString()}</span>
            <span>消費税額: ¥{Number(doc.taxTotal || 0).toLocaleString()}</span>
            {Number(doc.deductionTotal || 0) > 0 && (
              <span className="text-rose-700">
                控除・相殺計: -¥{Number(doc.deductionTotal || 0).toLocaleString()}
              </span>
            )}
          </div>
        </div>

        {/* 明細テーブル */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-400 text-xs">
            <thead>
              <tr className="bg-slate-800 text-white">
                {cols.map((c: any) => (
                  <th
                    key={c.key}
                    className={`border border-slate-400 px-2 py-1.5 ${
                      c.align === "right" ? "text-right" : "text-left"
                    }`}
                  >
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r: any, idx: number) => (
                <tr key={r.id || idx} className={idx % 2 === 1 ? "bg-slate-50" : ""}>
                  {cols.map((c: any) => {
                    const v = r[c.key];
                    const isMoney = ["unitPrice", "billingAmount", "costAmount", "grossProfit"].includes(c.key);
                    return (
                      <td
                        key={c.key}
                        className={`border border-slate-300 px-2 py-1.5 ${
                          c.align === "right" ? "text-right font-mono" : "text-left"
                        }`}
                      >
                        {isMoney ? `¥${Number(v || 0).toLocaleString()}` : String(v ?? "")}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 承認サイン済み表示 */}
        {(doc.approvedAt || doc.approvedSignatureUrl || doc.approvedSigner) && (
          <div className="border-2 border-emerald-600 bg-emerald-50/40 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="space-y-1">
              <div className="font-extrabold text-emerald-900 text-sm">
                電子検収承認済（{new Date(doc.approvedAt).toLocaleString("ja-JP")}）
              </div>
              <div>確認ご担当者様: <span className="font-bold">{doc.approvedSigner}</span></div>
              {doc.approvedComment && <div>コメント: {doc.approvedComment}</div>}
            </div>
            {doc.approvedSignatureUrl && (
              <img
                src={doc.approvedSignatureUrl}
                alt="検収サイン"
                className="h-16 bg-white border border-slate-300 rounded px-2 object-contain"
              />
            )}
          </div>
        )}
      </div>

      {/* オンライン検収サインフォーム（未承認時・印刷時非表示） */}
      {doc.status !== "approved" && (
        <div className="print:hidden max-w-5xl mx-auto bg-white rounded-xl shadow border-2 border-indigo-600 p-5 space-y-3">
          <h2 className="text-base font-extrabold text-indigo-950">
            オンライン検収・ご確認サイン（ログイン不要）
          </h2>
          <p className="text-xs text-slate-600">
            上記明細をご確認のうえ問題なければ、ご署名または手書きサインを入力して「検収承認を送信する」を押してください。
          </p>
          {doneMsg && (
            <div className="bg-emerald-100 text-emerald-900 font-bold text-xs p-3 rounded">
              {doneMsg}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="space-y-2">
              <label className="font-bold block">ご担当者様お名前（必須）</label>
              <input
                type="text"
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                placeholder="例: 〇〇建設 作業所長 山田太郎"
                className="w-full border border-slate-300 rounded px-3 py-2"
              />
              <label className="font-bold block">確認コメント・連絡事項（任意）</label>
              <input
                type="text"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="例: 内容確認しました。月末処理へ回します。"
                className="w-full border border-slate-300 rounded px-3 py-2"
              />
            </div>
            <div className="space-y-1">
              <div className="flex justify-between items-center">
                <span className="font-bold">手書き検収サイン（指・マウス対応）</span>
                <button
                  type="button"
                  onClick={clearCanvas}
                  className="text-rose-600 underline text-xs"
                >
                  クリア
                </button>
              </div>
              <div className="border-2 border-slate-300 rounded bg-slate-50 p-1">
                <canvas
                  ref={canvasRef}
                  width={420}
                  height={110}
                  onMouseDown={startDraw}
                  onMouseMove={moveDraw}
                  onMouseUp={endDraw}
                  onMouseLeave={endDraw}
                  onTouchStart={startDraw}
                  onTouchMove={moveDraw}
                  onTouchEnd={endDraw}
                  className="w-full h-[105px] bg-white touch-none cursor-crosshair"
                />
              </div>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={handleApprove}
            className="bg-indigo-700 hover:bg-indigo-800 disabled:opacity-50 text-white font-extrabold text-sm px-6 py-2.5 rounded-lg shadow"
          >
            {submitting ? "送信中..." : "上記内容で検収承認を送信する"}
          </button>
        </div>
      )}
    </div>
  );
}
