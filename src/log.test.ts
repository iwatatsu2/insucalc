import { describe, it, expect } from 'vitest';
import { clampUnits, entryTime, toCsv, CSV_HEADER, isQuickLaunch, localStamp, labDoseHref } from './log';
import type { HistoryEntry } from './types';

const base: HistoryEntry = {
  id: '1', date: '2026/12/6', time: '08:15', foods: ['ごはん 150g'], totalCarbs: 55,
  currentBg: 160, mealBolus: 5.5, correctionBolus: 1, totalBolus: 6.5,
};

describe('clampUnits', () => {
  it('0.5刻みに丸め、0〜100に収める', () => {
    expect(clampUnits(6.3)).toBe(6.5);
    expect(clampUnits(6.2)).toBe(6);
    expect(clampUnits(-1)).toBe(0);
    expect(clampUnits(250)).toBe(100);
    expect(clampUnits(NaN)).toBe(0);
  });
});

describe('entryTime', () => {
  it('at があればそれを使う', () => {
    expect(entryTime({ ...base, at: '2026-12-06T12:30:00+09:00' })?.toISOString()).toBe('2026-12-06T03:30:00.000Z');
  });
  it('古い記録は date/time から組み立てる', () => {
    expect(localStamp(entryTime(base)!)).toBe('2026-12-06 08:15');
  });
  it('読めない日付は null', () => {
    expect(entryTime({ ...base, date: 'x' })).toBeNull();
  });
});

describe('toCsv', () => {
  it('見出し＋古い順に並ぶ・BOMつき', () => {
    const later = { ...base, id: '2', time: '19:00', foods: ['牛丼'], injected: true, actualBolus: 7, mealTime: 'evening' as const };
    const csv = toCsv([later, base]);
    expect(csv.startsWith('﻿')).toBe(true);
    const lines = csv.slice(1).trim().split('\r\n');
    expect(lines[0]).toBe(CSV_HEADER.join(','));
    expect(lines[1].startsWith('2026-12-06 08:15,')).toBe(true);
    expect(lines[2]).toBe('2026-12-06 19:00,夜,牛丼,55,160,5.5,1,6.5,7,済,');
  });
  it('カンマ・改行・式を安全にする', () => {
    const csv = toCsv([{ ...base, foods: ['a,b'], memo: '=HYPERLINK("x")\n運動' }]);
    expect(csv).toContain('"a,b"');
    expect(csv).toContain(`"'=HYPERLINK(""x"")\n運動"`);
  });
});

describe('isQuickLaunch', () => {
  it('?quick=1 だけ', () => {
    expect(isQuickLaunch('?quick=1')).toBe(true);
    expect(isQuickLaunch('?quick=0')).toBe(false);
    expect(isQuickLaunch('')).toBe(false);
  });
});

describe('labDoseHref', () => {
  it('ラボの会員ホームに単位・炭水化物・食べたものを付ける', () => {
    const u = new URL(labDoseHref(8, 60.4, ['牛丼', 'みそ汁']));
    expect(u.origin + u.pathname).toBe('https://t1-lab.vercel.app/member');
    expect(Object.fromEntries(u.searchParams)).toEqual({ dose: '8', carb: '60', food: '牛丼・みそ汁', from: 'insucalc' });
  });
  it('0は付けない・食べたものは40字まで', () => {
    const u = new URL(labDoseHref(2, 0, ['あ'.repeat(60)]));
    expect(u.searchParams.has('carb')).toBe(false);
    expect(u.searchParams.get('food')).toHaveLength(40);
  });
});
