import { useState } from 'react';
import type { UserSettings } from '../types';
import { RANGE } from '../bolus';

// 設定（2026-12-06 先生：医療機器に当たらない作りに直す）。
// 値は主治医から指示されたものを本人が入れる。初期値なし・TDDからの自動計算なし。「主治医から指示された値です」の確認がないと保存しない
interface Props {
  settings: UserSettings;
  onSave: (next: UserSettings) => void;
  onClose: () => void;
}

type Key = 'cirMorning' | 'cirNoon' | 'cirEvening' | 'isf' | 'targetBg';
const rangeOf = (k: Key) => (k === 'isf' ? RANGE.isf : k === 'targetBg' ? RANGE.targetBg : RANGE.cir);

const inputStyle = {
  width: '100%', padding: '12px 14px', borderRadius: 12, border: '1.5px solid #E2E8F0',
  background: '#F8FAFC', color: '#1E293B', fontSize: 18, fontWeight: 700,
  outline: 'none', textAlign: 'right' as const, boxSizing: 'border-box' as const,
};

export default function SettingsPanel({ settings, onSave, onClose }: Props) {
  const [draft, setDraft] = useState<Record<Key, string>>({
    cirMorning: settings.cirMorning?.toString() ?? '',
    cirNoon: settings.cirNoon?.toString() ?? '',
    cirEvening: settings.cirEvening?.toString() ?? '',
    isf: settings.isf?.toString() ?? '',
    targetBg: settings.targetBg?.toString() ?? '',
  });
  const [fromDoctor, setFromDoctor] = useState(false);
  const bad = (k: Key) => draft[k] !== '' && !(Number(draft[k]) >= rangeOf(k)[0] && Number(draft[k]) <= rangeOf(k)[1]);
  const anyBad = (Object.keys(draft) as Key[]).some(bad);
  const num = (v: string) => (v === '' ? null : Number(v));

  const save = () => {
    onSave({
      cirMorning: num(draft.cirMorning), cirNoon: num(draft.cirNoon), cirEvening: num(draft.cirEvening),
      isf: num(draft.isf), targetBg: num(draft.targetBg), confirmedAt: new Date().toISOString(),
    });
    onClose();
  };

  const field = (k: Key, label: string, hint: string) => (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
        <label htmlFor={`set-${k}`} style={{ fontSize: 13, color: '#475569', fontWeight: 600 }}>{label}</label>
        <span style={{ fontSize: 11, color: '#94A3B8' }}>{hint}</span>
      </div>
      <input id={`set-${k}`} type="number" inputMode="decimal" value={draft[k]} placeholder="—" onChange={e => setDraft({ ...draft, [k]: e.target.value })} style={{ ...inputStyle, borderColor: bad(k) ? '#F87171' : '#E2E8F0' }} />
    </div>
  );

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', zIndex: 1000, display: 'flex', alignItems: 'flex-end', backdropFilter: 'blur(4px)' }}>
      <div style={{ width: '100%', background: '#fff', borderRadius: '24px 24px 0 0', padding: '20px 20px 40px', maxHeight: '85vh', overflowY: 'auto', boxShadow: '0 -8px 40px rgba(0,0,0,0.12)' }}>
        <div style={{ width: 36, height: 4, background: '#E2E8F0', borderRadius: 2, margin: '0 auto 20px' }} />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <h2 style={{ fontSize: 18, fontWeight: 800, color: '#1E293B', margin: 0 }}>⚙️ 設定（主治医から指示された値）</h2>
          <button onClick={onClose} aria-label="閉じる" style={{ background: '#F1F5F9', border: 'none', color: '#64748B', borderRadius: 20, width: 32, height: 32, fontSize: 18, cursor: 'pointer' }}>×</button>
        </div>
        <p style={{ fontSize: 12, color: '#64748B', lineHeight: 1.7, margin: '0 0 16px' }}>
          このアプリには最初から入っている値はありません。主治医から指示された値を、そのまま入れてください。指示がない項目は空のままで大丈夫です（その分は計算しません）。
        </p>

        <div style={{ fontSize: 13, color: '#475569', fontWeight: 700, marginBottom: 8 }}>CIR（炭水化物何gにつき1単位）</div>
        {field('cirMorning', '🌅 朝（5〜10時）', 'g/単位')}
        {field('cirNoon', '☀️ 昼（11〜16時）', 'g/単位')}
        {field('cirEvening', '🌙 夜（17〜翌4時）', 'g/単位')}
        {field('isf', 'ISF（インスリン効果値）', '1単位で何mg/dL下がるか')}
        {field('targetBg', '目標血糖値', 'mg/dL')}
        {anyBad && <p style={{ fontSize: 12, color: '#DC2626', margin: '0 0 12px' }}>CIRは1〜100、ISFは5〜500、目標血糖は70〜200で入れてください（桁の打ち間違いを防ぐための枠です）</p>}

        <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 14, fontWeight: 700, color: '#1E293B', margin: '8px 0 16px' }}>
          <input type="checkbox" checked={fromDoctor} onChange={e => setFromDoctor(e.target.checked)} style={{ width: 20, height: 20, marginTop: 2 }} />
          主治医から指示された値です
        </label>

        <button onClick={save} disabled={!fromDoctor || anyBad} style={{ width: '100%', padding: '16px', background: !fromDoctor || anyBad ? '#CBD5E1' : '#2563EB', color: '#fff', border: 'none', borderRadius: 16, fontSize: 16, fontWeight: 700, cursor: !fromDoctor || anyBad ? 'not-allowed' : 'pointer' }}>
          保存して閉じる
        </button>
        <p style={{ fontSize: 11, color: '#94A3B8', lineHeight: 1.6, marginTop: 10 }}>値が変わった時は、主治医の指示どおりに自分で書きかえてください。アプリが記録などから値を変えることはありません。</p>
      </div>
    </div>
  );
}
