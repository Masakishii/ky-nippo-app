export type TimeCalcResult = {
  grossMinutes: number;
  workMinutes: number;
  workHours: number;
  overtimeHours: number;
  nightMinutes: number;
  nightHours: number;
};

function parseHHMMToMinutes(hhmm: string): number | null {
  const m = String(hhmm || "").trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (Number.isNaN(h) || Number.isNaN(min) || h < 0 || h > 29 || min < 0 || min > 59) {
    return null;
  }
  return h * 60 + min;
}

// 22:00(1320)〜翌5:00(1740)、および当日0:00(0)〜5:00(300)の重複分数を算出
function calcNightOverlapMinutes(startMin: number, endMin: number): number {
  if (endMin <= startMin) return 0;
  const windows: Array<[number, number]> = [
    [0, 300],         // 当日 00:00 - 05:00
    [1320, 1740],     // 当日 22:00 - 翌05:00
    [2760, 3180],     // 翌日 22:00 - 翌々05:00
  ];
  let overlap = 0;
  for (const [wStart, wEnd] of windows) {
    const s = Math.max(startMin, wStart);
    const e = Math.min(endMin, wEnd);
    if (e > s) overlap += e - s;
  }
  return overlap;
}

export function calculateWorkAndNightHours(params: {
  startTime: string;
  endTime: string;
  breakMinutes?: number;
}): TimeCalcResult | null {
  const sMin = parseHHMMToMinutes(params.startTime);
  const eMinRaw = parseHHMMToMinutes(params.endTime);
  if (sMin === null || eMinRaw === null) return null;

  let eMin = eMinRaw;
  if (eMin <= sMin) {
    eMin += 24 * 60; // 日跨ぎ（例：17:00〜02:00）
  }

  const grossMinutes = Math.max(0, eMin - sMin);
  const breakMin = Math.max(0, Math.min(grossMinutes, Number(params.breakMinutes || 0)));
  const workMinutes = Math.max(0, grossMinutes - breakMin);

  // 0.25h（15分）単位へ丸め
  const workHours = Math.round((workMinutes / 60) * 4) / 4;
  const overtimeHours = Math.max(0, Math.round(((workMinutes - 480) / 60) * 4) / 4);

  const nightMinutes = calcNightOverlapMinutes(sMin, eMin);
  const nightHours = Math.round((nightMinutes / 60) * 4) / 4;

  return {
    grossMinutes,
    workMinutes,
    workHours,
    overtimeHours,
    nightMinutes,
    nightHours,
  };
}
