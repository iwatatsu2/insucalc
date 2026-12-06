import { useState, useEffect } from 'react';
import type { UserSettings } from '../types';
import { cleanSettings } from '../bolus';

// 設定はこの端末の中だけ。読み直す時に、以前の初期値のまま・枠の外の値は空に戻す（src/bolus.ts）
export function useSettings() {
  const [settings, setSettings] = useState<UserSettings>(() => {
    try {
      return cleanSettings(JSON.parse(localStorage.getItem('insulin_settings') ?? 'null'));
    } catch { return cleanSettings(null); }
  });

  useEffect(() => {
    localStorage.setItem('insulin_settings', JSON.stringify(settings));
  }, [settings]);

  const saveSettings = (next: UserSettings) => setSettings(cleanSettings(next));

  return { settings, saveSettings };
}
