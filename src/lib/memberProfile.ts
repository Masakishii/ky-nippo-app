export type HousingType = "dorm" | "company_housing" | "commuter";
export type GenderType = "" | "male" | "female" | "other";
export type KentaikyoMethod = "electronic" | "stamp";
export type CcusCardLevel = "" | "level1_white" | "level2_blue" | "level3_silver" | "level4_gold";
export type CcusPosition = "worker" | "foreman" | "lead_engineer";

export interface MemberProfile {
  birthDate: string;
  gender: GenderType;
  qualifications: string;
  otherContact: string;
  emergencyName: string;
  emergencyRelation: string;
  emergencyPhone: string;
  emergencyAddress: string;
  housingType: HousingType;
  address: string;
  companyHousingMonthlyDeduction: number;
  hasDriverLicense: boolean;
  driverLicenseTypes: string[];
  driverLicenseExpiry: string;
  // 建退共（建設業退職金共済）
  kentaikyoEnrolled: boolean;
  kentaikyoNumber: string;
  kentaikyoMethod: KentaikyoMethod;
  kentaikyoCertDate: string;
  kentaikyoDailyUnit: number; // 0 = 会社既定(320円)を使用
  // CCUS（建設キャリアアップシステム）＆ 社会保険
  ccusCardLevel: CcusCardLevel;
  ccusJobCategory: string;
  ccusPosition: CcusPosition;
  ccusKentaikyoLinked: boolean;
  healthInsType: string;
  pensionType: string;
  employmentInsType: string;
}

export const DEFAULT_MEMBER_PROFILE: MemberProfile = {
  birthDate: "",
  gender: "",
  qualifications: "",
  otherContact: "",
  emergencyName: "",
  emergencyRelation: "",
  emergencyPhone: "",
  emergencyAddress: "",
  housingType: "dorm",
  address: "",
  companyHousingMonthlyDeduction: 0,
  hasDriverLicense: false,
  driverLicenseTypes: [],
  driverLicenseExpiry: "",
  kentaikyoEnrolled: false,
  kentaikyoNumber: "",
  kentaikyoMethod: "electronic",
  kentaikyoCertDate: "",
  kentaikyoDailyUnit: 0,
  ccusCardLevel: "",
  ccusJobCategory: "土工",
  ccusPosition: "worker",
  ccusKentaikyoLinked: true,
  healthInsType: "協会けんぽ",
  pensionType: "厚生年金",
  employmentInsType: "加入",
};

export const HOUSING_TYPE_LABELS: Record<HousingType, string> = {
  dorm: "寮",
  company_housing: "社宅",
  commuter: "通勤者",
};

export const GENDER_LABELS: Record<string, string> = {
  male: "男性",
  female: "女性",
  other: "その他",
  "": "未設定",
};

export const KENTAIKYO_METHOD_LABELS: Record<KentaikyoMethod, string> = {
  electronic: "電子申請（退職金ポイント）",
  stamp: "共済証紙（手帳貼付）",
};

export const CCUS_LEVEL_LABELS: Record<CcusCardLevel, { label: string; badge: string }> = {
  "": { label: "未登録", badge: "bg-slate-100 text-slate-500 border-slate-300" },
  level1_white: { label: "レベル1（白）", badge: "bg-white text-slate-800 border-slate-400" },
  level2_blue: { label: "レベル2（青）", badge: "bg-blue-100 text-blue-900 border-blue-400" },
  level3_silver: { label: "レベル3（銀）", badge: "bg-slate-200 text-slate-900 border-slate-500" },
  level4_gold: { label: "レベル4（金）", badge: "bg-amber-100 text-amber-900 border-amber-500" },
};

export const CCUS_POSITION_LABELS: Record<CcusPosition, string> = {
  worker: "一般作業員",
  foreman: "職長・班長",
  lead_engineer: "主任技術者・監理技術者",
};

export const DRIVER_LICENSE_OPTIONS: string[] = [
  "普通",
  "普通(AT限定)",
  "準中型",
  "中型",
  "大型",
  "大型特殊",
  "けん引",
  "普通二輪",
  "大型二輪",
  "原付",
];

export const QUALIFICATION_PRESETS: string[] = [
  "職長・安全衛生責任者",
  "玉掛け",
  "小型移動式クレーン",
  "足場の組立て等作業主任者",
  "フルハーネス特別教育",
  "高所作業車",
  "フォークリフト",
  "ガス溶接",
  "アーク溶接",
  "車両系建設機械(整地等)",
  "車両系建設機械(解体用)",
  "酸欠・硫化水素作業",
  "石綿作業主任者",
];

export function calcAgeFromBirthDate(birthDate?: string): number | null {
  if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null;
  const [y, m, d] = birthDate.split("-").map(Number);
  if (!y || !m || !d) return null;
  const now = new Date();
  let age = now.getFullYear() - y;
  const curM = now.getMonth() + 1;
  const curD = now.getDate();
  if (curM < m || (curM === m && curD < d)) {
    age -= 1;
  }
  return age >= 0 && age < 130 ? age : null;
}

export function getLicenseExpiryStatus(expiry?: string): {
  label: string;
  badgeClass: string;
} | null {
  if (!expiry || !/^\d{4}-\d{2}-\d{2}$/.test(expiry)) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(expiry + "T00:00:00");
  const diffDays = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return { label: `期限切れ(${expiry})`, badgeClass: "bg-rose-100 text-rose-800 border-rose-300" };
  }
  if (diffDays <= 60) {
    return { label: `更新間近・残${diffDays}日(${expiry})`, badgeClass: "bg-amber-100 text-amber-900 border-amber-300" };
  }
  return { label: `有効(${expiry}迄)`, badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200" };
}

export function parseMemberProfile(member: any): MemberProfile {
  let rawObj: any = {};
  try {
    if (typeof member?.permissionsJson === "string" && member.permissionsJson.trim()) {
      rawObj = JSON.parse(member.permissionsJson);
    } else if (member?.permissionsJson && typeof member.permissionsJson === "object") {
      rawObj = member.permissionsJson;
    }
  } catch {
    rawObj = {};
  }
  const p = rawObj?.profile && typeof rawObj.profile === "object" ? rawObj.profile : {};
  const ht: HousingType =
    p.housingType === "company_housing" || p.housingType === "commuter" || p.housingType === "dorm"
      ? p.housingType
      : "dorm";
  const gd: GenderType =
    p.gender === "male" || p.gender === "female" || p.gender === "other" ? p.gender : "";
  const km: KentaikyoMethod = p.kentaikyoMethod === "stamp" ? "stamp" : "electronic";
  const cl: CcusCardLevel =
    p.ccusCardLevel === "level1_white" ||
    p.ccusCardLevel === "level2_blue" ||
    p.ccusCardLevel === "level3_silver" ||
    p.ccusCardLevel === "level4_gold"
      ? p.ccusCardLevel
      : "";
  const cp: CcusPosition =
    p.ccusPosition === "foreman" || p.ccusPosition === "lead_engineer" ? p.ccusPosition : "worker";

  return {
    birthDate: typeof p.birthDate === "string" ? p.birthDate : "",
    gender: gd,
    qualifications: typeof p.qualifications === "string" ? p.qualifications : "",
    otherContact: typeof p.otherContact === "string" ? p.otherContact : "",
    emergencyName: typeof p.emergencyName === "string" ? p.emergencyName : "",
    emergencyRelation: typeof p.emergencyRelation === "string" ? p.emergencyRelation : "",
    emergencyPhone:
      typeof p.emergencyPhone === "string" && p.emergencyPhone
        ? p.emergencyPhone
        : typeof member?.emergencyPhone === "string"
        ? member.emergencyPhone
        : "",
    emergencyAddress: typeof p.emergencyAddress === "string" ? p.emergencyAddress : "",
    housingType: ht,
    address: typeof p.address === "string" ? p.address : "",
    companyHousingMonthlyDeduction: Math.max(0, Math.round(Number(p.companyHousingMonthlyDeduction || 0))),
    hasDriverLicense: Boolean(p.hasDriverLicense),
    driverLicenseTypes: Array.isArray(p.driverLicenseTypes)
      ? p.driverLicenseTypes.map(String).filter(Boolean)
      : [],
    driverLicenseExpiry: typeof p.driverLicenseExpiry === "string" ? p.driverLicenseExpiry : "",
    kentaikyoEnrolled: Boolean(p.kentaikyoEnrolled),
    kentaikyoNumber: typeof p.kentaikyoNumber === "string" ? p.kentaikyoNumber : "",
    kentaikyoMethod: km,
    kentaikyoCertDate: typeof p.kentaikyoCertDate === "string" ? p.kentaikyoCertDate : "",
    kentaikyoDailyUnit: Math.max(0, Math.round(Number(p.kentaikyoDailyUnit || 0))),
    ccusCardLevel: cl,
    ccusJobCategory: typeof p.ccusJobCategory === "string" && p.ccusJobCategory ? p.ccusJobCategory : "土工",
    ccusPosition: cp,
    ccusKentaikyoLinked: p.ccusKentaikyoLinked !== undefined ? Boolean(p.ccusKentaikyoLinked) : true,
    healthInsType: typeof p.healthInsType === "string" ? p.healthInsType : "協会けんぽ",
    pensionType: typeof p.pensionType === "string" ? p.pensionType : "厚生年金",
    employmentInsType: typeof p.employmentInsType === "string" ? p.employmentInsType : "加入",
  };
}

export function buildPermissionsJsonWithProfile(
  existingPermissionsJson: string | undefined,
  profile: MemberProfile
): string {
  let base: any = {};
  try {
    if (existingPermissionsJson && existingPermissionsJson.trim()) {
      base = JSON.parse(existingPermissionsJson);
    }
  } catch {
    base = {};
  }
  return JSON.stringify({
    ...base,
    profile,
  });
}
