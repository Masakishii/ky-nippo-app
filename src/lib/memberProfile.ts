export type HousingType = "dorm" | "company_housing" | "commuter";
export type GenderType = "" | "male" | "female" | "other";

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
