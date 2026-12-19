(function () {
  "use strict";

  const KEY_STORAGE = "hiyari_ai_gemini_api_key_v1";
  let hasServerKey = false;
  let lastAiResult = null;

  function initAiUi() {
    const headerInner = document.querySelector("header .max-w-6xl");
    if (!headerInner || document.getElementById("hiyariAiBar")) return;

    // ヘッダー下部に Gemini AI バーを追加
    const bar = document.createElement("div");
    bar.id = "hiyariAiBar";
    bar.className =
      "no-print flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-violet-950 via-indigo-950 to-slate-900 border border-violet-400/40 rounded-xl px-3 py-1.5 text-xs mt-1.5 shadow";
    bar.innerHTML = `
      <div class="flex flex-wrap items-center gap-2">
        <span class="bg-gradient-to-r from-amber-300 to-pink-300 text-slate-950 font-extrabold px-2 py-0.5 rounded text-[10px]">✨ Gemini AI 搭載版</span>
        <span class="text-slate-200 text-[11px] hidden sm:inline">ひとことメモや記入途中の内容から、原因分析（4M）と再発防止策をAIが自動作成します</span>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <button type="button" id="btnOpenAiDrawer" class="bg-gradient-to-r from-violet-500 to-fuchsia-500 hover:from-violet-400 hover:to-fuchsia-400 text-white font-extrabold px-3 py-1 rounded-lg shadow cursor-pointer flex items-center gap-1">
          <span>✨</span><span>AIで報告書を作成・補完</span>
        </button>
        <button type="button" id="btnQuickAiPolish" class="bg-indigo-700 hover:bg-indigo-600 text-white font-bold px-2.5 py-1 rounded-lg border border-indigo-400/40 cursor-pointer" title="現在帳票に入力されている内容をもとに空欄の原因・対策をAIで補完します">
          🔍 入力内容からAI深掘り補完
        </button>
        <button type="button" id="btnOpenAiKeyModal" class="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 font-bold px-2 py-1 rounded-lg cursor-pointer" title="Gemini APIキーの設定">
          ⚙️ <span id="aiKeyStatusLabel">AI設定</span>
        </button>
      </div>
    `;
    headerInner.appendChild(bar);

    // AI作成モーダル（ドロワー）
    const modal = document.createElement("div");
    modal.id = "hiyariAiModal";
    modal.className =
      "no-print hidden fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4";
    modal.innerHTML = `
      <div class="bg-white text-slate-900 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-violet-200 text-xs">
        <div class="bg-gradient-to-r from-violet-950 via-indigo-950 to-slate-900 text-white px-5 py-3.5 flex items-center justify-between">
          <div>
            <div class="font-extrabold text-sm flex items-center gap-1.5">
              <span>✨</span><span>Gemini AI ヒヤリ・ハット作成アシスタント</span>
            </div>
            <div class="text-[11px] text-violet-200 mt-0.5">話し言葉の短いメモから、A4報告書の状況・4M原因分析・心理要因・再発防止策を一括生成します</div>
          </div>
          <button type="button" id="btnCloseAiModal" class="text-slate-300 hover:text-white text-2xl leading-none cursor-pointer">&times;</button>
        </div>

        <div class="p-4 space-y-3 overflow-y-auto flex-1">
          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="font-extrabold text-slate-800 text-xs">1. 何が起きてヒヤリとしたか（短いメモでOK）</label>
              <button type="button" id="btnAiVoiceInput" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-rose-50 border border-slate-300 text-slate-700 font-bold cursor-pointer flex items-center gap-1">
                <span>🎤</span><span>音声で話す</span>
              </button>
            </div>
            <textarea id="aiMemoInput" rows="3" class="w-full border border-slate-300 focus:border-violet-500 rounded-xl p-3 text-sm leading-relaxed" placeholder="例：2階の廊下で脚立に乗って天井裏の配線作業をしていたら、足元に置いていた工具箱に気づかず降りるときに踏み外しそうになった。急いでいて足元を見ていなかった。"></textarea>
            <div class="flex flex-wrap gap-1.5 mt-1.5">
              <span class="text-[10px] text-slate-500 self-center">例文クリック：</span>
              <button type="button" class="ai-sample-chip px-2 py-0.5 rounded-full bg-violet-50 hover:bg-violet-100 text-violet-800 border border-violet-200 text-[10px] font-bold cursor-pointer" data-sample="分電盤の結線作業中、検電器で確認せず充電部にドライバーが触れそうになりヒヤリとした。停電済みだと思い込んでいた。">⚡ 活線作業の思い込み</button>
              <button type="button" class="ai-sample-chip px-2 py-0.5 rounded-full bg-violet-50 hover:bg-violet-100 text-violet-800 border border-violet-200 text-[10px] font-bold cursor-pointer" data-sample="資材置場からケーブルドラムを運搬中、床の養生シートのめくれにつまずいて転倒しそうになった。前が見えにくかった。">🚶 運搬中のつまずき</button>
              <button type="button" class="ai-sample-chip px-2 py-0.5 rounded-full bg-violet-50 hover:bg-violet-100 text-violet-800 border border-violet-200 text-[10px] font-bold cursor-pointer" data-sample="脚立の天板付近に立って照明器具を取り付けていた際、バランスを崩してぐらついた。あと少しだからと横着してしまった。">🪜 脚立作業のバランス崩れ</button>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button type="button" id="btnRunAiDraft" class="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white font-extrabold text-sm shadow cursor-pointer">
              ✨ このメモから全項目をAI生成する
            </button>
            <button type="button" id="btnRunAiPolishInModal" class="py-2.5 px-3.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-300 font-extrabold cursor-pointer">
              🔍 現在の帳票内容を深掘り補完
            </button>
          </div>

          <!-- AI生成プレビュー＆アドバイザー講評 -->
          <div id="aiResultPreviewBox" class="hidden border border-violet-200 bg-violet-50/50 rounded-xl p-3.5 space-y-2.5">
            <div class="flex items-center justify-between">
              <span class="font-extrabold text-violet-950 text-xs">🛡️ 安全衛生アドバイザーAI講評 ＆ 生成プレビュー</span>
              <span id="aiPsychoPreview" class="text-[10px] font-bold bg-violet-200 text-violet-900 px-2 py-0.5 rounded-full"></span>
            </div>
            <div id="aiAdvisorComment" class="bg-white border border-violet-200 rounded-lg p-2.5 text-slate-700 leading-relaxed text-xs"></div>
            <div id="aiFieldsPreviewList" class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] max-h-56 overflow-y-auto"></div>
            <div class="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-violet-200">
              <label class="flex items-center gap-1.5 mr-auto text-[11px] font-bold text-slate-700 cursor-pointer">
                <input type="checkbox" id="chkAiOnlyEmpty" class="rounded text-violet-600">
                <span>すでに入力済みの枠は上書きせず空欄のみ埋める</span>
              </label>
              <button type="button" id="btnApplyAiToSheet" class="py-2 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow cursor-pointer">
                ✅ A4帳票へ一括反映する
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    // APIキー設定モーダル
    const keyModal = document.createElement("div");
    keyModal.id = "hiyariAiKeyModal";
    keyModal.className =
      "no-print hidden fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4";
    keyModal.innerHTML = `
      <div class="bg-white text-slate-900 rounded-2xl shadow-2xl max-w-md w-full p-5 space-y-3 border border-slate-200 text-xs">
        <div class="flex items-center justify-between border-b pb-2">
          <span class="font-extrabold text-sm">⚙️ Gemini APIキー設定</span>
          <button type="button" id="btnCloseAiKeyModal" class="text-slate-400 hover:text-slate-700 text-xl leading-none cursor-pointer">&times;</button>
        </div>
        <p id="aiServerKeyNotice" class="text-slate-600 leading-relaxed"></p>
        <div>
          <label class="block font-bold text-slate-700 mb-1">個人用 Gemini APIキー（任意・このブラウザのみに保存）</label>
          <input type="password" id="inpGeminiApiKey" placeholder="AIzaSy..." class="w-full border border-slate-300 rounded-lg px-3 py-2 font-mono text-xs">
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" id="btnClearAiKey" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer">クリア</button>
          <button type="button" id="btnSaveAiKey" class="px-4 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-extrabold cursor-pointer">保存する</button>
        </div>
      </div>
    `;
    document.body.appendChild(keyModal);

    bindAiEvents();
    checkServerKeyStatus();
  }

  async function checkServerKeyStatus() {
    try {
      const res = await fetch("/api/hiyari-ai/assist");
      if (res.ok) {
        const d = await res.json();
        hasServerKey = Boolean(d.hasServerKey);
      }
    } catch {}
    updateKeyStatusUi();
  }

  function updateKeyStatusUi() {
    const localKey = localStorage.getItem(KEY_STORAGE) || "";
    const lbl = document.getElementById("aiKeyStatusLabel");
    const notice = document.getElementById("aiServerKeyNotice");
    if (lbl) {
      lbl.textContent = localKey
        ? "個人キー設定済"
        : hasServerKey
          ? "AI準備OK"
          : "キー設定";
    }
    if (notice) {
      notice.textContent = hasServerKey
        ? "✅ サーバー側にGemini APIキーが設定されているため、空欄のままでもすぐにAI機能を利用できます（個人のAPIキーを使う場合のみ入力してください）。"
        : "Google AI Studio で取得した Gemini APIキーを入力するとAI自動作成が利用できます（キーはお使いのブラウザ内にのみ保存されます）。";
    }
  }

  function collectCurrentSheetFields() {
    const out = {};
    document.querySelectorAll("[data-field]").forEach((el) => {
      const k = el.getAttribute("data-field");
      if (!k || k.includes("${")) return;
      const v = (el.innerText || el.textContent || "").trim();
      if (v) out[k] = v;
    });
    return out;
  }

  function setSheetField(key, val, onlyEmpty) {
    if (!val) return;
    const richEl = document.querySelector(`[data-field="${key}"]`);
    if (richEl) {
      const cur = (richEl.innerText || richEl.textContent || "").trim();
      if (onlyEmpty && cur) return;
      richEl.textContent = val;
      richEl.dispatchEvent(new Event("input", { bubbles: true }));
    }
    const syncEl = document.querySelector(`[data-sync="${key}"]`);
    if (syncEl) {
      if (onlyEmpty && String(syncEl.value || "").trim()) return;
      syncEl.value = val;
      syncEl.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }

  function applyPsychoNumbers(nums) {
    if (!Array.isArray(nums) || !nums.length) return;
    nums.forEach((n) => {
      const idx0 = Number(n) - 1;
      if (idx0 < 0 || idx0 > 11) return;
      // data-psycho 属性または該当チェック行をクリックしてONにする
      const target =
        document.querySelector(`[data-psycho="${idx0}"]`) ||
        document.querySelector(`[data-psycho-idx="${idx0}"]`);
      if (target) {
        const isChecked =
          target.classList.contains("checked") ||
          target.getAttribute("aria-checked") === "true" ||
          Boolean(target.querySelector("svg"));
        if (!isChecked) target.click();
      }
    });
  }

  async function callGeminiAssist(mode) {
    const memo = (document.getElementById("aiMemoInput")?.value || "").trim();
    const currentFields = collectCurrentSheetFields();

    if (mode === "draft" && !memo && !Object.keys(currentFields).length) {
      alert("何が起きてヒヤリとしたか、1〜2行の簡単なメモを入力してください。");
      return;
    }

    const btnDraft = document.getElementById("btnRunAiDraft");
    const btnPolish = document.getElementById("btnRunAiPolishInModal");
    const btnQuick = document.getElementById("btnQuickAiPolish");
    const origText = btnDraft ? btnDraft.textContent : "";
    if (btnDraft) {
      btnDraft.disabled = true;
      btnDraft.textContent = "⏳ Gemini AI が分析・執筆中...";
    }
    if (btnPolish) btnPolish.disabled = true;
    if (btnQuick) btnQuick.disabled = true;

    try {
      const localKey = localStorage.getItem(KEY_STORAGE) || "";
      let result = null;

      // まずサーバーAPI経由を試行、オフライン/ローカルファイル時は直接Gemini REST APIへフォールバック
      try {
        const res = await fetch("/api/hiyari-ai/assist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode, memo, currentFields, apiKey: localKey }),
        });
        const data = await res.json();
        if (!res.ok) {
          if (data?.needKey) {
            document.getElementById("hiyariAiKeyModal").classList.remove("hidden");
          }
          throw new Error(data?.error || "AI呼び出しエラー");
        }
        result = data.result;
      } catch (serverErr) {
        if (!localKey || !String(window.location.protocol).startsWith("file")) {
          throw serverErr;
        }
        // file:// で直接開いた場合でも個人キーがあれば直接呼び出し可能
        const directRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(localKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [
                {
                  role: "user",
                  parts: [
                    {
                      text: `建設現場のヒヤリハット報告書JSON(where,doingWhat,situation,directAction,directCondition,factorEnv,factorMachine,factorMethod,factorSelf,indirectCause,improvement,psychoNumbers,advisorComment)を日本語で生成してください。メモ:${memo} 既存:${JSON.stringify(currentFields)}`,
                    },
                  ],
                },
              ],
              generationConfig: { responseMimeType: "application/json" },
            }),
          }
        );
        const dj = await directRes.json();
        const txt = dj?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
        result = JSON.parse(txt);
      }

      if (result) {
        lastAiResult = result;
        renderAiPreview(result);
        document.getElementById("hiyariAiModal").classList.remove("hidden");
      }
    } catch (err) {
      alert(err?.message || "Gemini AI での生成に失敗しました");
    } finally {
      if (btnDraft) {
        btnDraft.disabled = false;
        btnDraft.textContent = origText || "✨ このメモから全項目をAI生成する";
      }
      if (btnPolish) btnPolish.disabled = false;
      if (btnQuick) btnQuick.disabled = false;
    }
  }

  function renderAiPreview(res) {
    const box = document.getElementById("aiResultPreviewBox");
    const commentEl = document.getElementById("aiAdvisorComment");
    const listEl = document.getElementById("aiFieldsPreviewList");
    const psyEl = document.getElementById("aiPsychoPreview");
    if (!box || !listEl) return;

    box.classList.remove("hidden");
    commentEl.textContent = res.advisorComment || "状況に応じた原因分析と再発防止策を生成しました。内容を確認して帳票へ反映してください。";
    psyEl.textContent = Array.isArray(res.psychoNumbers) && res.psychoNumbers.length
      ? `心理要因チェック候補: No.${res.psychoNumbers.join(", No.")}`
      : "";

    const labels = [
      ["where", "📍 発生場所"],
      ["doingWhat", "🛠️ 何をしていた時"],
      ["situation", "⚠️ ヒヤリの状況"],
      ["directAction", "🏃 不安全な行動"],
      ["directCondition", "🚧 不安全な状態"],
      ["factorEnv", "🌡️ 環境の問題"],
      ["factorMachine", "🔧 設備・道具の問題"],
      ["factorMethod", "📋 作業方法の問題"],
      ["factorSelf", "💭 自分自身の問題"],
      ["indirectCause", "🔍 間接的な原因"],
      ["improvement", "✅ 再発防止対策"],
    ];

    listEl.innerHTML = labels
      .filter(([k]) => res[k])
      .map(
        ([k, label]) => `
        <div class="bg-white border border-slate-200 rounded-lg p-2">
          <div class="font-extrabold text-violet-900 text-[10px] mb-0.5">${label}</div>
          <div class="text-slate-700 leading-snug">${String(res[k]).replace(/</g, "&lt;")}</div>
        </div>`
      )
      .join("");
  }

  function bindAiEvents() {
    const modal = document.getElementById("hiyariAiModal");
    const keyModal = document.getElementById("hiyariAiKeyModal");

    document.getElementById("btnOpenAiDrawer").addEventListener("click", () => {
      modal.classList.remove("hidden");
    });
    document.getElementById("btnCloseAiModal").addEventListener("click", () => {
      modal.classList.add("hidden");
    });
    document.getElementById("btnQuickAiPolish").addEventListener("click", () => {
      document.getElementById("chkAiOnlyEmpty").checked = true;
      callGeminiAssist("polish");
    });

    document.querySelectorAll(".ai-sample-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        document.getElementById("aiMemoInput").value = chip.getAttribute("data-sample") || "";
      });
    });

    document.getElementById("btnRunAiDraft").addEventListener("click", () => {
      document.getElementById("chkAiOnlyEmpty").checked = false;
      callGeminiAssist("draft");
    });
    document.getElementById("btnRunAiPolishInModal").addEventListener("click", () => {
      document.getElementById("chkAiOnlyEmpty").checked = true;
      callGeminiAssist("polish");
    });

    document.getElementById("btnApplyAiToSheet").addEventListener("click", () => {
      if (!lastAiResult) return;
      const onlyEmpty = document.getElementById("chkAiOnlyEmpty").checked;
      const keys = [
        "where",
        "doingWhat",
        "situation",
        "directAction",
        "directCondition",
        "factorEnv",
        "factorMachine",
        "factorMethod",
        "factorSelf",
        "indirectCause",
        "improvement",
      ];
      keys.forEach((k) => {
        if (lastAiResult[k]) setSheetField(k, lastAiResult[k], onlyEmpty);
      });
      // prevention 欄がある帳票にも対応
      if (lastAiResult.improvement) {
        setSheetField("prevention", lastAiResult.improvement, onlyEmpty);
      }
      applyPsychoNumbers(lastAiResult.psychoNumbers);
      modal.classList.add("hidden");
    });

    // 音声入力（Web Speech API）
    document.getElementById("btnAiVoiceInput").addEventListener("click", () => {
      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRec) {
        alert("お使いのブラウザは音声入力に対応していません（Chrome / Edge 推奨）");
        return;
      }
      const btn = document.getElementById("btnAiVoiceInput");
      const rec = new SpeechRec();
      rec.lang = "ja-JP";
      rec.interimResults = false;
      btn.innerHTML = "<span>🔴</span><span>聞き取り中...</span>";
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript || "";
        const area = document.getElementById("aiMemoInput");
        area.value = (area.value ? area.value + " " : "") + transcript;
      };
      rec.onend = () => {
        btn.innerHTML = "<span>🎤</span><span>音声で話す</span>";
      };
      rec.onerror = () => {
        btn.innerHTML = "<span>🎤</span><span>音声で話す</span>";
      };
      rec.start();
    });

    // APIキー設定モーダル操作
    document.getElementById("btnOpenAiKeyModal").addEventListener("click", () => {
      document.getElementById("inpGeminiApiKey").value = localStorage.getItem(KEY_STORAGE) || "";
      updateKeyStatusUi();
      keyModal.classList.remove("hidden");
    });
    document.getElementById("btnCloseAiKeyModal").addEventListener("click", () => {
      keyModal.classList.add("hidden");
    });
    document.getElementById("btnSaveAiKey").addEventListener("click", () => {
      const v = document.getElementById("inpGeminiApiKey").value.trim();
      if (v) localStorage.setItem(KEY_STORAGE, v);
      else localStorage.removeItem(KEY_STORAGE);
      updateKeyStatusUi();
      keyModal.classList.add("hidden");
    });
    document.getElementById("btnClearAiKey").addEventListener("click", () => {
      localStorage.removeItem(KEY_STORAGE);
      document.getElementById("inpGeminiApiKey").value = "";
      updateKeyStatusUi();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAiUi);
  } else {
    initAiUi();
  }
})();
