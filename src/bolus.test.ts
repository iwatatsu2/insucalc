import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EMPTY_SETTINGS, calcBolus, cleanSettings } from './bolus';

const S = { cirMorning: 8, cirNoon: 10, cirEvening: 12, isf: 50, targetBg: 120, confirmedAt: '2026-12-06' };

describe('インスリン計算（公知の式の四則演算だけ）', () => {
  it('食事＋補正を0.5きざみで・途中の式を出す', () => {
    const r = calcBolus(S, 60, 220, 'noon');
    expect(r).toMatchObject({ ok: true, meal: 6, correction: 2, total: 8 });
    expect(r.ok && r.lines.join('\n')).toContain('(220 − 120) ÷ 50');
  });
  it('目標より低い時の補正は0', () => {
    const r = calcBolus(S, 40, 90, 'noon');
    expect(r.ok && r.correction).toBe(0);
  });
  it('主治医の指示の確認がなければ計算しない', () => {
    const { confirmedAt, ...rest } = S;
    void confirmedAt;
    expect(calcBolus(rest, 60, 0, 'noon')).toEqual({ ok: false, missing: ['主治医から指示された値の確認'] });
  });
  it('初期値は無い（全部空）・足りない設定は計算しない', () => {
    expect(Object.values(EMPTY_SETTINGS).every(v => v === null)).toBe(true);
    expect(calcBolus({ ...EMPTY_SETTINGS, confirmedAt: 'x' }, 60, 200, 'noon')).toEqual({ ok: false, missing: ['昼のCIR', 'ISF', '目標血糖'] });
  });
});

describe('保存された設定の読み直し', () => {
  it('以前の初期値（10/10/10/50/100）のまま・未確認なら空に戻す', () => {
    expect(cleanSettings({ cirMorning: 10, cirNoon: 10, cirEvening: 10, isf: 50, tdd: 30, targetBg: 100, basalDose: 10 })).toEqual(EMPTY_SETTINGS);
  });
  it('自分で変えた値は残す（ただし確認は求める）・TDDは捨てる', () => {
    const s = cleanSettings({ cirMorning: 8, cirNoon: 10, cirEvening: 10, isf: 40, tdd: 42, targetBg: 110 });
    expect(s).toEqual({ cirMorning: 8, cirNoon: 10, cirEvening: 10, isf: 40, targetBg: 110 });
    expect(calcBolus(s, 50, 0, 'noon').ok).toBe(false);
  });
});

describe('医療機器に当たらない作りの約束', () => {
  it('アプリが TDD などから設定を自動で決めない（1700÷・500÷ を設定に使わない）', () => {
    for (const f of ['src/bolus.ts', 'src/components/SettingsPanel.tsx', 'src/hooks/useSettings.ts', 'src/App.tsx']) {
      const src = readFileSync(f, 'utf8').split('\n').filter(l => !l.trim().startsWith('//') && !l.trim().startsWith('{/*')).join('\n');
      expect(src, f).not.toMatch(/1[78]00\s*\/|500\s*\/|tdd/i);
    }
  });
});
