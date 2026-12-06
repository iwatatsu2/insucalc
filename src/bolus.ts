// インスリン計算（2026-12-06 先生：医療機器プログラムに当たらない作りに直す）。
// 厚労省「プログラムの医療機器該当性判断事例」C⑫に沿う：
//  1. カーボ比・効果値・目標血糖は、主治医が指示した値を本人が入れる（アプリは初期値を置かない・TDDなどから自動で決めない）
//  2. 計算は公知の式（炭水化物÷カーボ比＋(いまの血糖−目標)÷効果値）の四則演算だけ。途中の式を出して検算できるようにする
// このファイルは履歴（過去の血糖・打った量）を読まない
import type { UserSettings } from './types';

export type MealTime = 'morning' | 'noon' | 'evening';
export const MEAL_LABEL: Record<MealTime, string> = { morning: '朝', noon: '昼', evening: '夜' };

/** 入力の枠（桁の打ち間違いを防ぐためだけ。良い・悪いの判定ではない） */
export const RANGE = { cir: [1, 100], isf: [5, 500], targetBg: [70, 200] } as const;

export const EMPTY_SETTINGS: UserSettings = { cirMorning: null, cirNoon: null, cirEvening: null, isf: null, targetBg: null };

const inRange = (v: unknown, [min, max]: readonly [number, number]): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null;

// 以前の版で最初から入っていた値（これがそのまま残っている人は、自分で入れた値ではない）
const OLD_DEFAULT = { cirMorning: 10, cirNoon: 10, cirEvening: 10, isf: 50, targetBg: 100 };

/** 保存された設定を読み直す。以前の初期値のまま・確認していない値は空に戻す */
export function cleanSettings(raw: unknown): UserSettings {
  if (!raw || typeof raw !== 'object') return EMPTY_SETTINGS;
  const o = raw as Record<string, unknown>;
  const s: UserSettings = {
    cirMorning: inRange(o.cirMorning, RANGE.cir),
    cirNoon: inRange(o.cirNoon, RANGE.cir),
    cirEvening: inRange(o.cirEvening, RANGE.cir),
    isf: inRange(o.isf, RANGE.isf),
    targetBg: inRange(o.targetBg, RANGE.targetBg),
    ...(typeof o.confirmedAt === 'string' ? { confirmedAt: o.confirmedAt.slice(0, 30) } : {}),
  };
  if (!s.confirmedAt && (Object.keys(OLD_DEFAULT) as (keyof typeof OLD_DEFAULT)[]).every(k => s[k] === OLD_DEFAULT[k])) return EMPTY_SETTINGS;
  return s;
}

export const cirOf = (s: UserSettings, m: MealTime) => (m === 'morning' ? s.cirMorning : m === 'noon' ? s.cirNoon : s.cirEvening);

const r1 = (n: number) => Math.round(n * 10) / 10;
export const roundToHalf = (n: number) => Math.round(n * 2) / 2;

export type BolusResult =
  | { ok: false; missing: string[] }
  | { ok: true; meal: number; correction: number; total: number; lines: string[] };

/** 主治医の指示を確認していない・足りない設定があれば計算しない（アプリが値を補うことはしない） */
export function calcBolus(s: UserSettings, carbs: number, bg: number, meal: MealTime): BolusResult {
  const missing: string[] = [];
  if (!s.confirmedAt) missing.push('主治医から指示された値の確認');
  const cir = cirOf(s, meal);
  if (carbs > 0 && cir === null) missing.push(`${MEAL_LABEL[meal]}のCIR`);
  if (bg > 0 && s.isf === null) missing.push('ISF');
  if (bg > 0 && s.targetBg === null) missing.push('目標血糖');
  if (missing.length) return { ok: false, missing };
  const lines: string[] = [];
  const mealU = carbs > 0 && cir ? carbs / cir : 0;
  if (carbs > 0 && cir) lines.push(`食事：${carbs}g ÷ ${cir}（${MEAL_LABEL[meal]}のCIR）＝ ${r1(mealU)}`);
  let corr = 0;
  if (bg > 0 && s.isf && s.targetBg) {
    const c = (bg - s.targetBg) / s.isf;
    corr = Math.max(0, c);
    lines.push(`補正：(${bg} − ${s.targetBg}) ÷ ${s.isf}（ISF）＝ ${r1(c)}${c < 0 ? ' → 目標より低いので 0' : ''}`);
  }
  const total = roundToHalf(mealU + corr);
  if (lines.length) lines.push(`合計：${r1(mealU)} ＋ ${r1(corr)} ＝ ${r1(mealU + corr)} → 0.5単位きざみで ${total}`);
  return { ok: true, meal: r1(mealU), correction: r1(corr), total, lines };
}
