export type CompanyBankInfo = {
  consignorCode: string; // 委託者コード(10桁)
  companyKana: string;   // 委託者名(半角カナ)
  bankCode: string;      // 銀行コード(4桁)
  bankKana: string;      // 銀行名(半角カナ)
  branchCode: string;    // 支店コード(3桁)
  branchKana: string;    // 支店名(半角カナ)
  accountType: "1" | "2"; // 1:普通 2:当座
  accountNumber: string; // 口座番号(7桁)
};

export type WorkerBankInfo = {
  bankCode: string;
  bankKana: string;
  branchCode: string;
  branchKana: string;
  accountType: "1" | "2";
  accountNumber: string;
  holderKana: string;
};

export type BankAccountsConfig = {
  company: CompanyBankInfo;
  workers: Record<string, WorkerBankInfo>;
};

export type TransferItem = {
  personName: string;
  amount: number;
  category: "salary" | "reimburse";
  memo?: string;
};

export const DEFAULT_BANK_CONFIG: BankAccountsConfig = {
  company: {
    consignorCode: "0000000000",
    companyKana: "ｶﾌﾞｼｷｶﾞｲｼｬ",
    bankCode: "0001",
    bankKana: "ﾐｽﾞﾎ",
    branchCode: "001",
    branchKana: "ﾎﾝﾃﾝ",
    accountType: "1",
    accountNumber: "0000000",
  },
  workers: {},
};

// 全銀用：全角カナ・英数を半角へ簡易正規化
function toZenginHalf(str: string): string {
  const fullToHalfMap: Record<string, string> = {
    ア: "ｱ", イ: "ｲ", ウ: "ｳ", エ: "ｴ", オ: "ｵ",
    カ: "ｶ", キ: "ｷ", ク: "ｸ", ケ: "ｹ", コ: "ｺ",
    サ: "ｻ", シ: "ｼ", ス: "ｽ", セ: "ｾ", ソ: "ｿ",
    タ: "ﾀ", チ: "ﾁ", ツ: "ﾂ", テ: "ﾃ", ト: "ﾄ",
    ナ: "ﾅ", ニ: "ﾆ", ヌ: "ﾇ", ネ: "ﾈ", ノ: "ﾉ",
    ハ: "ﾊ", ヒ: "ﾋ", フ: "ﾌ", ヘ: "ﾍ", ホ: "ﾎ",
    マ: "ﾏ", ミ: "ﾐ", ム: "ﾑ", メ: "ﾒ", モ: "ﾓ",
    ヤ: "ﾔ", ユ: "ﾕ", ヨ: "ﾖ",
    ラ: "ﾗ", リ: "ﾘ", ル: "ﾙ", レ: "ﾚ", ロ: "ﾛ",
    ワ: "ﾜ", ヲ: "ｦ", ン: "ﾝ",
    ァ: "ｱ", ィ: "ｲ", ゥ: "ｳ", ェ: "ｴ", ォ: "ｵ",
    ッ: "ﾂ", ャ: "ﾔ", ュ: "ﾕ", ョ: "ﾖ", ー: "-",
    ガ: "ｶﾞ", ギ: "ｷﾞ", グ: "ｸﾞ", ゲ: "ｹﾞ", ゴ: "ｺﾞ",
    ザ: "ｻﾞ", ジ: "ｼﾞ", ズ: "ｽﾞ", ゼ: "ｾﾞ", ゾ: "ｿﾞ",
    ダ: "ﾀﾞ", ヂ: "ﾁﾞ", ヅ: "ﾂﾞ", デ: "ﾃﾞ", ド: "ﾄﾞ",
    バ: "ﾊﾞ", ビ: "ﾋﾞ", ブ: "ﾌﾞ", ベ: "ﾍﾞ", ボ: "ﾎﾞ",
    パ: "ﾊﾟ", ピ: "ﾋﾟ", プ: "ﾌﾟ", ペ: "ﾍﾟ", ポ: "ﾎﾟ",
    " ": " ",
  };
  return String(str || "")
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, (s) => String.fromCharCode(s.charCodeAt(0) - 0xfee0))
    .split("")
    .map((ch) => fullToHalfMap[ch] ?? ch)
    .join("")
    .toUpperCase()
    .replace(/[^0-9A-Zｱ-ﾝﾞﾟ()./\- ]/g, " ");
}

function padNum(val: string | number, len: number): string {
  const digits = String(val ?? "").replace(/[^0-9]/g, "");
  return digits.slice(-len).padStart(len, "0");
}

function padStr(val: string, len: number): string {
  const s = toZenginHalf(val);
  return s.slice(0, len).padEnd(len, " ");
}

export function buildZenginText(params: {
  transferDate: string; // YYYY-MM-DD
  config: BankAccountsConfig;
  items: TransferItem[];
}): string {
  const { transferDate, config, items } = params;
  const validItems = items.filter((i) => Math.floor(Number(i.amount || 0)) > 0);
  const mmdd = transferDate && transferDate.length >= 10
    ? transferDate.slice(5, 7) + transferDate.slice(8, 10)
    : "0101";

  const c = config.company || DEFAULT_BANK_CONFIG.company;
  const lines: string[] = [];

  // 1: ヘッダーレコード (120桁)
  const header =
    "1" +
    "21" +
    "0" +
    padNum(c.consignorCode, 10) +
    padStr(c.companyKana, 40) +
    padNum(mmdd, 4) +
    padNum(c.bankCode, 4) +
    padStr(c.bankKana, 15) +
    padNum(c.branchCode, 3) +
    padStr(c.branchKana, 15) +
    (c.accountType === "2" ? "2" : "1") +
    padNum(c.accountNumber, 7) +
    " ".repeat(17);
  lines.push(header.slice(0, 120).padEnd(120, " "));

  // 2: データレコード (120桁)
  let totalCount = 0;
  let totalAmount = 0;
  for (const item of validItems) {
    const amt = Math.floor(Number(item.amount || 0));
    const wb = config.workers?.[item.personName];
    const bankCode = wb?.bankCode || "0000";
    const bankKana = wb?.bankKana || "";
    const branchCode = wb?.branchCode || "000";
    const branchKana = wb?.branchKana || "";
    const accType = wb?.accountType === "2" ? "2" : "1";
    const accNum = wb?.accountNumber || "0000000";
    const holderKana = wb?.holderKana || item.personName;

    const dataLine =
      "2" +
      padNum(bankCode, 4) +
      padStr(bankKana, 15) +
      padNum(branchCode, 3) +
      padStr(branchKana, 15) +
      " ".repeat(4) +
      accType +
      padNum(accNum, 7) +
      padStr(holderKana, 30) +
      padNum(amt, 10) +
      "0" +
      " ".repeat(20) +
      " " +
      " ".repeat(8);
    lines.push(dataLine.slice(0, 120).padEnd(120, " "));
    totalCount += 1;
    totalAmount += amt;
  }

  // 8: トレーラーレコード (120桁)
  const trailer =
    "8" +
    padNum(totalCount, 6) +
    padNum(totalAmount, 12) +
    " ".repeat(101);
  lines.push(trailer.slice(0, 120).padEnd(120, " "));

  // 9: エンドレコード (120桁)
  const endRec = "9" + " ".repeat(119);
  lines.push(endRec);

  return lines.join("\r\n") + "\r\n";
}

function csvCell(v: string | number): string {
  const s = String(v ?? "");
  return '"' + s.replace(/"/g, '""') + '"';
}

export type AccountingJournalEntry = {
  date: string; // YYYY-MM-DD
  debitAccount: string;
  debitTax: string;
  creditAccount: string;
  creditTax: string;
  amount: number;
  partner: string;
  description: string;
};

// 弥生会計 仕訳インポート形式CSV（BOM付UTF-8）
export function buildYayoiCsv(entries: AccountingJournalEntry[]): string {
  const rows: string[] = [];
  for (const e of entries) {
    const amt = Math.floor(Number(e.amount || 0));
    if (amt <= 0) continue;
    const d = e.date.replace(/-/g, "/");
    const cols = [
      "2000",           // 識別フラグ
      "",               // 伝票No
      "",               // 決算
      d,                // 取引日付
      e.debitAccount,   // 借方勘定科目
      e.partner,        // 借方補助科目
      "",               // 借方部門
      e.debitTax,       // 借方税区分
      amt,              // 借方金額
      0,                // 借方税金額
      e.creditAccount,  // 貸方勘定科目
      "",               // 貸方補助科目
      "",               // 貸方部門
      e.creditTax,      // 貸方税区分
      amt,              // 貸方金額
      0,                // 貸方税金額
      e.description,    // 摘要
      "",               // 番号
      "",               // 期日
      "0",              // タイプ
      "",               // 生成元
      "",               // 仕訳メモ
      "0",              // 付箋1
      "0",              // 付箋2
      "no",             // 調整
    ];
    rows.push(cols.map(csvCell).join(","));
  }
  return "\uFEFF" + rows.join("\r\n") + "\r\n";
}

// freee会計 取引インポート形式CSV（BOM付UTF-8）
export function buildFreeeCsv(entries: AccountingJournalEntry[]): string {
  const header = [
    "収支区分",
    "管理番号",
    "発生日",
    "決済期日",
    "取引先",
    "勘定科目",
    "税区分",
    "金額",
    "税計算区分",
    "税額",
    "備考",
    "決済日",
    "決済口座",
    "決済金額",
  ];
  const rows: string[] = [header.map(csvCell).join(",")];
  entries.forEach((e, idx) => {
    const amt = Math.floor(Number(e.amount || 0));
    if (amt <= 0) return;
    const cols = [
      "支出",
      String(idx + 1),
      e.date,
      "",
      e.partner,
      e.debitAccount,
      e.debitTax,
      amt,
      "内税",
      "",
      e.description,
      e.date,
      e.creditAccount,
      amt,
    ];
    rows.push(cols.map(csvCell).join(","));
  });
  return "\uFEFF" + rows.join("\r\n") + "\r\n";
}

export function triggerTextDownload(filename: string, content: string, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
