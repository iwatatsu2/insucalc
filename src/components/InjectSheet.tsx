import { useState } from 'react';
import { clampUnits } from '../log';

interface Props {
  suggested: number | null; // 計算値（単位だけ記録の時は null）
  summary?: string;
  onRecord: (units: number, memo: string) => void;
  onClose: () => void;
  toLab?: (units: number) => string; // 1型ラボから開いた時だけ：記録してラボの手帳へ
}

// 「打った」単位を確かめてから記録する（計算値と違う量を打った時もここで直せる）
export default function InjectSheet({ suggested, summary, onRecord, onClose, toLab }: Props) {
  const [units, setUnits] = useState(suggested ?? 0);
  const [memo, setMemo] = useState('');
  const step = (d: number) => setUnits(u => clampUnits(u + d));

  const stepBtn: React.CSSProperties = {
    width: 56, height: 56, borderRadius: 16, border: '1.5px solid #BFDBFE',
    background: '#EFF6FF', color: '#2563EB', fontSize: 24, fontWeight: 800, cursor: 'pointer',
  };

  return (
    <div role="dialog" aria-label="打った単位を記録" style={{
      position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', zIndex: 1200,
      display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
    }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{
        width: '100%', maxWidth: 480, background: '#fff', borderRadius: '24px 24px 0 0',
        padding: '20px 20px 34px', boxShadow: '0 -8px 40px rgba(0,0,0,0.15)',
      }}>
        <div style={{ width: 36, height: 4, background: '#E2E8F0', borderRadius: 2, margin: '0 auto 16px' }} />
        <div style={{ fontSize: 16, fontWeight: 800, color: '#1E293B', marginBottom: 4 }}>💉 打った単位を記録</div>
        <div style={{ fontSize: 11, color: '#94A3B8', marginBottom: 16 }}>
          {suggested !== null ? `計算値 ${suggested.toFixed(1)} 単位` : '計算なしで単位だけ残します'}
          {summary ? ` · ${summary}` : ''}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, marginBottom: 16 }}>
          <button aria-label="0.5単位へらす" onClick={() => step(-0.5)} style={stepBtn}>−</button>
          <div style={{ textAlign: 'center', minWidth: 110 }}>
            <input
              aria-label="打った単位"
              type="number" inputMode="decimal" step="0.5"
              value={units}
              onChange={e => setUnits(clampUnits(parseFloat(e.target.value)))}
              style={{ width: 110, border: 'none', outline: 'none', textAlign: 'center', fontSize: 52, fontWeight: 900, color: '#2563EB', letterSpacing: '-2px', background: 'transparent' }}
            />
            <div style={{ fontSize: 13, color: '#94A3B8', fontWeight: 600 }}>単位</div>
          </div>
          <button aria-label="0.5単位ふやす" onClick={() => step(0.5)} style={stepBtn}>＋</button>
        </div>

        <input
          value={memo}
          onChange={e => setMemo(e.target.value.slice(0, 100))}
          placeholder="メモ（任意）運動前・外食など"
          style={{ width: '100%', padding: '11px 14px', borderRadius: 12, border: '1.5px solid #E2E8F0', background: '#F8FAFC', fontSize: 14, outline: 'none', boxSizing: 'border-box', marginBottom: 14 }}
        />

        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={onClose} style={{ flex: 1, padding: '14px', background: '#fff', border: '1.5px solid #CBD5E1', color: '#64748B', borderRadius: 14, fontSize: 15, fontWeight: 700, cursor: 'pointer' }}>やめる</button>
          <button
            onClick={() => onRecord(units, memo.trim())}
            style={{ flex: 2, padding: '14px', background: '#2563EB', border: 'none', color: '#fff', borderRadius: 14, fontSize: 15, fontWeight: 700, cursor: 'pointer', boxShadow: '0 4px 14px rgba(37,99,235,0.35)' }}
          >
            {units.toFixed(1)} 単位で記録
          </button>
        </div>
        {toLab && units > 0 && (
          <button
            onClick={() => { const href = toLab(units); onRecord(units, memo.trim()); window.location.href = href; }}
            style={{ width: '100%', marginTop: 10, padding: '13px', background: '#0b6b62', border: 'none', color: '#fff', borderRadius: 14, fontSize: 14, fontWeight: 700, cursor: 'pointer' }}
          >
            🧪 記録して、1型ラボの手帳にも残す
          </button>
        )}
        <p style={{ fontSize: 10, color: '#94A3B8', textAlign: 'center', margin: '10px 0 0' }}>記録はこの端末の中だけに保存されます</p>
      </div>
    </div>
  );
}
