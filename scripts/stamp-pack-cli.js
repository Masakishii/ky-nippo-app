#!/usr/bin/env node
const fs = require("fs");
const path = require("path");
const core = require("../src/lib/stampPackCore");

const cmd = process.argv[2] || "sync";
const arg = process.argv[3];

if (cmd === "add" && arg) {
  const src = path.resolve(arg);
  if (!fs.existsSync(src)) {
    console.error("❌ 指定されたファイル/フォルダが見つかりません:", src);
    process.exit(1);
  }
  const dest = path.join(core.INBOX_DIR, path.basename(src));
  fs.cpSync(src, dest, { recursive: true });
  console.log("📥 inbox へコピーしました:", dest);
}

if (cmd === "remove" && arg) {
  const target = path.join(core.INSTALLED_DIR, `${arg.replace(/\.json$/, "")}.json`);
  if (fs.existsSync(target)) {
    fs.unlinkSync(target);
    console.log("🗑️ パックを削除しました:", arg);
  }
}

const res = core.syncAllStampPacks();
console.log("====================================================");
console.log("✅ 全アプリ同時スタンプ同期完了！");
console.log(`   ベース点数   : ${res.baseCount.toLocaleString()} 点`);
console.log(`   追加有効点数 : +${res.addedActiveCount.toLocaleString()} 点 (${res.packs.length} パック)`);
console.log(`   現在の総計   : ${res.totalCount.toLocaleString()} 点`);
if (res.ingested.length > 0) {
  console.log("   新規取込パック:", res.ingested.map((x) => `${x.packId}(+${x.count}点)`).join(", "));
}
console.log("   同時反映先   :", res.updatedApps.length, "アプリ");
console.log("====================================================");
if (cmd === "list") {
  console.table(res.packs);
}
