import type { HistoryEntry } from './types';

// 記録は端末内（localStorage）だけ。書き出しは本人が押した時だけファイルにする
export const MAX_HISTORY = 3000;

// 0.5単位刻み・0〜100単位に丸める（打った単位の入力用）
export function clampUnits(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.min(100, Math.max(0, Math.round(n * 2) / 2));
}

// 古い記録（date/timeの文字列だけ）にも並べ替え・CGM突き合わせ用の日時を補う
export function entryTime(e: HistoryEntry): Date | null {
  if (e.at) {
    const d = new Date(e.at);
    if (!isNaN(d.getTime())) return d;
  }
  const m = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(e.date ?? '');
  const t = /^(\d{1,2}):(\d{2})$/.exec(e.time ?? '');
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3], t ? +t[1] : 0, t ? +t[2] : 0);
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

// 端末の時刻のまま「2026-12-06 08:15」（CGMの書き出しと突き合わせやすい形）
export function localStamp(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const MEAL_LABEL: Record<string, string> = { morning: '朝', noon: '昼', evening: '夜' };

function csvCell(v: string | number | undefined): string {
  const s = v === undefined ? '' : String(v);
  // 表計算ソフトで式として実行されないよう、先頭の = + - @ を無害化
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export const CSV_HEADER = ['日時', '食事区分', '食べたもの', '炭水化物g', '血糖mg/dL', '計算_食事', '計算_補正', '計算_合計', '打った単位', '打った記録', 'メモ'];

export function toCsv(history: HistoryEntry[]): string {
  const rows = [...history]
    .map(e => ({ e, t: entryTime(e) }))
    .sort((a, b) => (a.t?.getTime() ?? 0) - (b.t?.getTime() ?? 0))
    .map(({ e, t }) => [
      t ? localStamp(t) : `${e.date} ${e.time}`,
      e.mealTime ? MEAL_LABEL[e.mealTime] ?? '' : '',
      e.foods.join(' / '),
      e.totalCarbs || '',
      e.currentBg || '',
      e.mealBolus,
      e.correctionBolus,
      e.totalBolus,
      e.actualBolus ?? '',
      e.injected ? '済' : '',
      e.memo ?? '',
    ].map(csvCell).join(','));
  // 先頭のBOMでExcelでも文字化けしない
  return '\uFEFF' + [CSV_HEADER.join(','), ...rows].join('\r\n') + '\r\n';
}

export function csvFileName(now = new Date()): string {
  return `insucalc-記録-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}.csv`;
}

// ?quick=1（ホーム画面のショートカット・ウィジェットから開く用）／&log=1 で「単位だけ記録」を開く
export function isQuickLaunch(search: string): boolean {
  return new URLSearchParams(search).get('quick') === '1';
}

export function isLogLaunch(search: string): boolean {
  return new URLSearchParams(search).get('log') === '1';
}

// 再読み込みで開き直さないよう、受け取ったらURLから消す
export function clearLaunchParams(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has('quick') && !url.searchParams.has('log')) return;
  ['quick', 'log'].forEach(k => url.searchParams.delete(k));
  window.history.replaceState(null, '', url.pathname + url.search + url.hash);
}

// 1型ラボ（?from=t1lab で開いた時）の手帳へ「打った単位・炭水化物・食べたもの」を渡すリンク。行き先は固定（ラボ側でも本人が「残す」を押すまで入らない）
export const LAB_MEMBER_URL = 'https://t1-lab.vercel.app/member';

export function labDoseHref(units: number, carbs: number, foods: string[]): string {
  const u = new URL(LAB_MEMBER_URL);
  if (units > 0) u.searchParams.set('dose', String(clampUnits(units)));
  if (carbs > 0) u.searchParams.set('carb', String(Math.min(300, Math.round(carbs))));
  const food = foods.join('・').slice(0, 40);
  if (food) u.searchParams.set('food', food);
  u.searchParams.set('from', 'insucalc');
  return u.toString();
}

export function openedFromLab(): boolean {
  try {
    return sessionStorage.getItem('t1lab-from') === '1';
  } catch {
    return false;
  }
}
