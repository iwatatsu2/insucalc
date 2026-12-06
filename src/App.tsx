import { useState, useEffect } from 'react';
import FoodSelector from './components/FoodSelector';
import ResultDisplay from './components/ResultDisplay';
import SettingsPanel from './components/SettingsPanel';
import HistoryPanel from './components/HistoryPanel';
import GuidePage from './components/GuidePage';
import AboutPage from './components/AboutPage';
import DrawerMenu from './components/DrawerMenu';
import HypoPanel from './components/HypoPanel';
import ConsentScreen, { CONSENT_VERSION } from './components/ConsentScreen';
import { useSettings } from './hooks/useSettings';
import { useHistory } from './hooks/useHistory';
import InstallBanner from './components/InstallBanner';
import { parseCarbHandoff, handoffToFood, clearHandoffParams, type CarbHandoff } from './handoff';
import InjectSheet from './components/InjectSheet';
import { isQuickLaunch, isLogLaunch, clearLaunchParams, labDoseHref, openedFromLab } from './log';
import { calcBolus, cirOf, roundToHalf, type MealTime } from './bolus';

const GAISHOKU_URL = 'https://gaishoku-carb.vercel.app';
const CARB_CHIPS = [10, 20, 30, 50];


function getMealTime(): MealTime {
  const h = new Date().getHours();
  if (h >= 5 && h <= 10) return 'morning';
  if (h >= 11 && h <= 16) return 'noon';
  return 'evening';
}

const MEAL_TIME_LABEL: Record<MealTime, string> = {
  morning: '朝',
  noon: '昼',
  evening: '夜',
};

type Page = 'home' | 'guide' | 'history' | 'settings' | 'about';

export default function App() {
  const { settings, saveSettings } = useSettings();
  const { history, addEntry, updateEntry, deleteEntry, clearHistory } = useHistory();

  const [consented, setConsented] = useState(() => {
    try { return JSON.parse(localStorage.getItem('insucalc_consent') ?? 'null')?.version === CONSENT_VERSION; } catch { return false; }
  });
  const [page, setPage] = useState<Page>('home');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [hypoOpen, setHypoOpen] = useState(false);
  const [showTerms, setShowTerms] = useState(false);

  // 外食カーボ手帖から渡されたカーボ（初回だけ）
  // リンクの値は誰でも作れるので、本人が「入れる」を押すまで計算に入れない
  const [pendingHandoff, setPendingHandoff] = useState(() => parseCarbHandoff(window.location.search));
  const [handoff, setHandoff] = useState<CarbHandoff | null>(null);
  useEffect(() => { clearHandoffParams(); }, []);

  // ホーム画面のショートカット（?quick=1）から開いたら、炭水化物を直接打つ画面で始める
  const [quick, setQuick] = useState(() => isQuickLaunch(window.location.search));
  const [injectOpen, setInjectOpen] = useState(() => isLogLaunch(window.location.search));
  useEffect(() => { clearLaunchParams(); }, []);

  const [totalCarbs, setTotalCarbs] = useState(0);
  const [foodSummary, setFoodSummary] = useState<string[]>([]);
  const [currentBg, setCurrentBg] = useState<string>('');
  const [saved, setSaved] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [mealTime, setMealTime] = useState<MealTime>(getMealTime());
  const [bannerDismissed, setBannerDismissed] = useState(() => !!localStorage.getItem('insucalc_banner_confirmed'));

  const cir = cirOf(settings, mealTime);

  const bg = parseFloat(currentBg) || 0;
  // 計算は src/bolus.ts（主治医の指示の確認と必要な設定がそろった時だけ・公知の式の四則演算）
  const result = calcBolus(settings, totalCarbs, bg, mealTime);
  const mealBolus = result.ok ? result.meal : 0;
  const correctionBolus = result.ok ? result.correction : 0;
  const totalBolus = result.ok ? result.total : 0;

  let warning: string | null = null;
  if (bg > 0 && bg < 50) warning = '低血糖の可能性があります（血糖 < 50）。直ちに補食してください。';
  else if (bg > 400) warning = '血糖値が非常に高い（> 400）。緊急の対応が必要な可能性があります。';

  const canSave = (totalCarbs > 0 || bg > 0) && result.ok;

  // 「打った」単位を記録（計算なしで単位だけの記録もここ）
  const handleRecord = (units: number, memo: string) => {
    const now = new Date();
    addEntry({
      date: now.toLocaleDateString('ja-JP'),
      time: now.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' }),
      at: now.toISOString(),
      mealTime,
      foods: canSave ? foodSummary : [],
      totalCarbs: canSave ? totalCarbs : 0,
      currentBg: canSave ? bg : 0,
      mealBolus: canSave ? roundToHalf(mealBolus) : 0,
      correctionBolus: canSave ? roundToHalf(correctionBolus) : 0,
      totalBolus: canSave ? totalBolus : 0,
      actualBolus: units,
      injected: true,
      ...(memo ? { memo } : {}),
    });
    setInjectOpen(false);
    handleReset();
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const setDirectCarbs = (n: number) => {
    const c = Math.min(300, Math.max(0, Math.round(n)));
    setTotalCarbs(c);
    setFoodSummary(c > 0 ? [`炭水化物 ${c}g（直接入力）`] : []);
  };

  const handleReset = () => {
    setTotalCarbs(0);
    setFoodSummary([]);
    setCurrentBg('');
    setHandoff(null);
    setPendingHandoff(null);
    setResetKey(k => k + 1);
  };

  const acceptHandoff = () => {
    if (!pendingHandoff) return;
    setHandoff(pendingHandoff);
    setPendingHandoff(null);
    setTotalCarbs(pendingHandoff.carbs);
    setFoodSummary([handoffToFood(pendingHandoff).name]);
    setResetKey(k => k + 1);
  };

  if (!consented) return <ConsentScreen onAccept={() => setConsented(true)} />;

  // ガイド・About・設定・履歴はページとして表示
  if (page === 'guide') return (
    <PageWrapper>
      <DrawerMenu isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} onNavigate={setPage} onShowTerms={() => setShowTerms(true)} currentPage="guide" />
      <GuidePage onClose={() => setPage('home')} />
    </PageWrapper>
  );
  if (page === 'about') return (
    <PageWrapper>
      <DrawerMenu isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} onNavigate={setPage} onShowTerms={() => setShowTerms(true)} currentPage="about" />
      <AboutPage onClose={() => setPage('home')} />
    </PageWrapper>
  );

  return (
    <div style={{ background: '#DAE3F5', minHeight: '100vh', color: '#1E293B', fontFamily: "'Hiragino Sans', 'Noto Sans JP', -apple-system, sans-serif", maxWidth: 480, margin: '0 auto', overflowX: 'hidden' }}>

      <DrawerMenu isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} onNavigate={setPage} onShowTerms={() => setShowTerms(true)} currentPage={page} />

      {/* ヘッダー */}
      <header style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        padding: '0 16px', height: 56,
        borderBottom: '1px solid rgba(148,163,184,0.25)',
        position: 'sticky', top: 0,
        background: 'rgba(255,255,255,0.85)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
        zIndex: 100,
      }}>
        {/* ハンバーガー＋ロゴ */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            onClick={() => setDrawerOpen(true)}
            style={{
              background: '#F1F5F9', border: '1px solid #E2E8F0', borderRadius: 10,
              width: 36, height: 36, cursor: 'pointer',
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4,
            }}
          >
            {[0, 1, 2].map(i => (
              <span key={i} style={{ display: 'block', width: 16, height: 2, background: '#475569', borderRadius: 1 }} />
            ))}
          </button>
          <div>
            <span style={{ fontSize: 17, fontWeight: 900, color: '#1E293B', letterSpacing: '-0.3px' }}>Insu</span>
            <span style={{ fontSize: 17, fontWeight: 900, color: '#2563EB' }}>Calc</span>
          </div>
        </div>
        <button onClick={() => setHypoOpen(true)} style={{
          background: '#FEF2F2', border: '1.5px solid #FECACA', borderRadius: 10,
          padding: '6px 10px', cursor: 'pointer',
          fontSize: 12, fontWeight: 800, color: '#DC2626',
          display: 'flex', alignItems: 'center', gap: 4,
        }}>
          🍬 低血糖？
        </button>
      </header>

      {/* 注意バナー */}
      {!bannerDismissed && (
        <div style={{
          background: '#FEF2F2', borderBottom: '2px solid #FECACA',
          padding: '12px 16px', display: 'flex', alignItems: 'flex-start', gap: 10,
        }}>
          <span style={{ fontSize: 18, lineHeight: 1, flexShrink: 0, marginTop: 1 }}>⚠️</span>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: '#991B1B', marginBottom: 4 }}>
              ご利用前に必ずご確認ください
            </div>
            <div style={{ fontSize: 11, color: '#7F1D1D', lineHeight: 1.7 }}>
              このアプリは<strong>1型糖尿病の方</strong>がカーボカウントに基づくインスリン量を計算するためのツールです。
              <strong>CIR（カーボ比）</strong>は炭水化物何gに対しインスリン1単位かを示す値、<strong>ISF（インスリン効果値）</strong>はインスリン1単位で血糖値が何mg/dL下がるかを示す値です。
              これらは<strong>個人ごとに異なり</strong>、誤った設定のまま使用すると<strong>重大な低血糖や高血糖の原因</strong>になります。
              設定画面の値が自分に合っているか、<strong>必ず主治医と一緒に確認</strong>してからご利用ください。
            </div>
          </div>
          <button
            onClick={() => { setBannerDismissed(true); localStorage.setItem('insucalc_banner_confirmed', '1'); }}
            style={{
              background: '#991B1B', color: '#fff', border: 'none', cursor: 'pointer',
              borderRadius: 8, padding: '6px 12px', fontSize: 11, fontWeight: 700,
              flexShrink: 0, whiteSpace: 'nowrap',
            }}
          >
            確認しました
          </button>
        </div>
      )}

      <div style={{ padding: '16px 16px 100px' }}>
        {/* 時間帯セレクター */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 12, background: '#fff', borderRadius: 14, padding: 4, boxShadow: '0 2px 6px rgba(0,0,0,0.07)' }}>
          {(['morning', 'noon', 'evening'] as MealTime[]).map(t => (
            <button
              key={t}
              onClick={() => setMealTime(t)}
              style={{
                flex: 1, padding: '8px 4px', borderRadius: 10, border: 'none', cursor: 'pointer',
                background: mealTime === t ? '#2563EB' : 'transparent',
                color: mealTime === t ? '#fff' : '#64748B',
                fontSize: 12, fontWeight: 700,
                transition: 'all 0.15s',
              }}
            >
              {MEAL_TIME_LABEL[t]}
            </button>
          ))}
        </div>

        {/* パラメータ表示 */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          {[
            { label: `CIR（${MEAL_TIME_LABEL[mealTime]}）`, value: cir ?? '—', color: '#2563EB' },
            { label: 'ISF', value: settings.isf ?? '—', color: '#7C3AED' },
            { label: '目標血糖', value: settings.targetBg ?? '—', color: '#0EA5E9' },
          ].map(item => (
            <div key={item.label} style={{
              flex: 1, background: '#fff', border: '1.5px solid #E2E8F0',
              borderRadius: 12, padding: '8px 10px', textAlign: 'center',
              boxShadow: '0 2px 6px rgba(0,0,0,0.07)',
            }}>
              <div style={{ color: '#94A3B8', fontSize: 10, fontWeight: 600, marginBottom: 2 }}>{item.label}</div>
              <div style={{ color: item.color, fontWeight: 800, fontSize: 14 }}>{item.value}</div>
            </div>
          ))}
        </div>

        {/* ①食事入力 */}
        <section style={{ marginBottom: 20 }}>
          <h2 style={{ fontSize: 13, fontWeight: 700, color: '#475569', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ background: '#2563EB', color: '#fff', borderRadius: '50%', width: 20, height: 20, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 900, flexShrink: 0 }}>1</span>
            食事を入力
          </h2>
          {pendingHandoff && (
            <div role="dialog" aria-label="リンクで受け取ったカーボ量" style={{ background: '#FFF7ED', border: '1.5px solid #FDBA74', borderRadius: 14, padding: '12px', marginBottom: 10, fontSize: 12, lineHeight: 1.6, color: '#7C2D12' }}>
              <div style={{ fontWeight: 700, fontSize: 13 }}>🥢 リンクで「{pendingHandoff.name}」{pendingHandoff.carbs}g を受け取りました</div>
              <div>外食カーボ手帖などから開いた場合の目安の値です。この量で入れますか？</div>
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <button onClick={acceptHandoff} style={{ flex: 2, padding: '10px', borderRadius: 10, border: 'none', background: '#EA580C', color: '#fff', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>{pendingHandoff.carbs}g を入れる</button>
                <button onClick={() => setPendingHandoff(null)} style={{ flex: 1, padding: '10px', borderRadius: 10, border: '1.5px solid #FDBA74', background: '#fff', color: '#7C2D12', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>入れない</button>
              </div>
            </div>
          )}
          {handoff && (
            <div role="status" style={{ background: '#FFF7ED', border: '1.5px solid #FDBA74', borderRadius: 14, padding: '10px 12px', marginBottom: 10, fontSize: 12, lineHeight: 1.6, color: '#7C2D12' }}>
              <div style={{ fontWeight: 700 }}>🥢「{handoff.name}」{handoff.carbs}g を入れました</div>
              <div>目安の値です。お店の公式値も確認し、主食やおかずを足す場合はこの下で追加してください。</div>
            </div>
          )}
          {quick && !handoff ? (
            <div style={{ background: '#fff', borderRadius: 16, padding: 14, boxShadow: '0 2px 6px rgba(0,0,0,0.07)' }}>
              <div style={{ fontSize: 11, color: '#64748B', fontWeight: 700, marginBottom: 8 }}>⚡ 炭水化物を直接入力</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <input
                  key={resetKey}
                  aria-label="炭水化物（g）"
                  type="number" inputMode="numeric" autoFocus
                  value={totalCarbs || ''}
                  onChange={e => setDirectCarbs(parseFloat(e.target.value) || 0)}
                  placeholder="例: 60"
                  style={{ flex: 1, minWidth: 0, padding: '14px', borderRadius: 14, border: '1.5px solid #CBD5E1', fontSize: 26, fontWeight: 800, textAlign: 'center', outline: 'none', color: '#1E293B', boxSizing: 'border-box' }}
                />
                <span style={{ fontSize: 14, color: '#94A3B8', flexShrink: 0 }}>g</span>
              </div>
              <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                {CARB_CHIPS.map(c => (
                  <button key={c} onClick={() => setDirectCarbs(totalCarbs + c)} style={{ flex: 1, padding: '8px 0', borderRadius: 10, border: '1px solid #BFDBFE', background: '#EFF6FF', color: '#2563EB', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>+{c}</button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <button onClick={() => { setQuick(false); setTotalCarbs(0); setFoodSummary([]); setResetKey(k => k + 1); }} style={{ flex: 1, padding: '10px', borderRadius: 10, border: '1.5px solid #E2E8F0', background: '#F8FAFC', color: '#475569', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>🍙 食べ物から選ぶ</button>
                <a href={GAISHOKU_URL} target="_blank" rel="noopener noreferrer" style={{ flex: 1, padding: '10px', borderRadius: 10, border: '1.5px solid #FDBA74', background: '#FFF7ED', color: '#9A3412', fontSize: 12, fontWeight: 700, textAlign: 'center', textDecoration: 'none' }}>🥢 外食カーボ手帖</a>
              </div>
            </div>
          ) : (
            <>
              <FoodSelector
                key={resetKey}
                initialSides={handoff ? [handoffToFood(handoff)] : undefined}
                onChange={(carbs, summary) => { setTotalCarbs(carbs); setFoodSummary(summary); }}
              />
              <button onClick={() => { setQuick(true); setHandoff(null); setTotalCarbs(0); setFoodSummary([]); setResetKey(k => k + 1); }} style={{ marginTop: 8, width: '100%', padding: '9px', borderRadius: 10, border: '1px dashed #93C5FD', background: 'transparent', color: '#2563EB', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>⚡ 炭水化物の量を直接入れる</button>
            </>
          )}
        </section>

        {/* ②血糖入力 */}
        <section style={{ marginBottom: 20 }}>
          <h2 style={{ fontSize: 13, fontWeight: 700, color: '#475569', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ background: '#2563EB', color: '#fff', borderRadius: '50%', width: 20, height: 20, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 900, flexShrink: 0 }}>2</span>
            現在の血糖値
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <input
              type="number"
              value={currentBg}
              onChange={e => setCurrentBg(e.target.value)}
              placeholder="例: 180"
              inputMode="numeric"
              style={{
                flex: 1, minWidth: 0, padding: '16px', borderRadius: 14,
                border: `1.5px solid ${bg > 400 || (bg < 70 && bg > 0) ? '#EF4444' : '#CBD5E1'}`,
                background: '#fff', color: '#1E293B', fontSize: 22, fontWeight: 700,
                outline: 'none', textAlign: 'center',
                boxShadow: '0 2px 6px rgba(0,0,0,0.07)',
                boxSizing: 'border-box' as const,
              }}
            />
            <span style={{ fontSize: 14, color: '#94A3B8', flexShrink: 0 }}>mg/dL</span>
          </div>
        </section>

        {/* ③計算結果 */}
        {(totalCarbs > 0 || bg > 0) && (
          <section style={{ marginBottom: 20 }}>
            <h2 style={{ fontSize: 13, fontWeight: 700, color: '#475569', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ background: '#2563EB', color: '#fff', borderRadius: '50%', width: 20, height: 20, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 900, flexShrink: 0 }}>3</span>
              計算結果
            </h2>
            {result.ok ? (
              <ResultDisplay
                mealBolus={roundToHalf(mealBolus)}
                correctionBolus={roundToHalf(correctionBolus)}
                totalBolus={totalBolus}
                currentBg={bg}
                warning={warning}
                lines={result.lines}
                onHypoGuide={() => setHypoOpen(true)}
              />
            ) : (
              <div style={{ background: '#fff', border: '1.5px solid #E2E8F0', borderRadius: 20, padding: '16px', fontSize: 13, color: '#475569', lineHeight: 1.7 }} data-testid="calc-missing">
                <div>「{result.missing.join('・')}」がまだなので、計算できません。</div>
                <button onClick={() => setPage('settings')} style={{ marginTop: 10, width: '100%', padding: '12px', borderRadius: 12, border: 'none', background: '#2563EB', color: '#fff', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>⚙️ 主治医から指示された値を入れる</button>
              </div>
            )}
          </section>
        )}
        {/* 免責事項 */}
        <section style={{
          background: '#FEF9C3', border: '1px solid #FDE68A',
          borderRadius: 16, padding: '14px 16px', marginTop: 4,
        }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: '#92400E', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
            <span>⚠️</span> 免責事項・重要なお知らせ
          </div>
          <ul style={{ margin: 0, padding: '0 0 0 16px', fontSize: 11, color: '#78350F', lineHeight: 2.0 }}>
            <li>本アプリは<strong>医療機器ではありません</strong>。計算結果は参考値であり、医療行為を構成するものではありません。</li>
            <li>実際のインスリン投与量は、<strong>必ず担当医師の指示に従って</strong>決定してください。</li>
            <li>CIR・ISF・目標血糖値は個人差が大きく、体調・運動・ストレス等により変動します。定期的に担当医と見直してください。</li>
            <li>低血糖（&lt;70 mg/dL）時はインスリンを打たず、まず炭水化物を補食してください。</li>
            <li>本アプリの利用により生じたいかなる健康被害についても、開発者は責任を負いません。</li>
          </ul>
        </section>

        {/* T1Life セクション */}
        <div style={{ marginTop: 24 }}>
          {/* セクション見出し */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <div style={{ flex: 1, height: 1, background: '#E2E8F0' }} />
            <span style={{ fontSize: 11, fontWeight: 700, color: '#94A3B8', letterSpacing: '0.08em', whiteSpace: 'nowrap' }}>1型糖尿病コミュニティ</span>
            <div style={{ flex: 1, height: 1, background: '#E2E8F0' }} />
          </div>

          <a
            href="https://t1life.vercel.app"
            target="_blank"
            rel="noopener noreferrer"
            style={{ display: 'block', textDecoration: 'none' }}
          >
            <div style={{
              background: '#fff',
              border: '1.5px solid #E2E8F0',
              borderRadius: 18,
              padding: '16px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
              display: 'flex', alignItems: 'center', gap: 14,
            }}>
              {/* T1ロゴ */}
              <div style={{ position: 'relative', width: 44, height: 44, flexShrink: 0 }}>
                <div style={{
                  position: 'absolute', inset: 0,
                  background: '#2563EB', borderRadius: 12,
                  transform: 'rotate(6deg)', opacity: 0.25,
                }} />
                <div style={{
                  position: 'relative', width: 44, height: 44,
                  background: 'linear-gradient(135deg, #3B82F6, #4F46E5)',
                  borderRadius: 12,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  boxShadow: '0 4px 12px rgba(37,99,235,0.3)',
                }}>
                  <span style={{ color: '#fff', fontSize: 12, fontWeight: 900, letterSpacing: '-0.5px' }}>T1</span>
                </div>
              </div>

              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 15, fontWeight: 900, color: '#1E293B', letterSpacing: '-0.2px' }}>
                  T1<span style={{ color: '#2563EB' }}>Life</span>
                </div>
                <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>1型糖尿病の仲間とつながるコミュニティ</div>
              </div>

              <span style={{ fontSize: 16, color: '#CBD5E1' }}>↗</span>
            </div>
          </a>
        </div>

      </div>

      {/* 下部ボタン */}
      <div style={{
        position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)',
        width: '100%', maxWidth: 480, padding: '12px 16px 34px',
        background: 'linear-gradient(transparent, #DAE3F5 30%)',
        display: 'flex', gap: 10,
      }}>
        <button onClick={handleReset} style={{
          flex: 1, padding: '14px', background: '#fff',
          border: '1.5px solid #CBD5E1', color: '#64748B',
          borderRadius: 14, fontSize: 15, fontWeight: 700, cursor: 'pointer',
          boxShadow: '0 2px 6px rgba(0,0,0,0.07)',
        }}>
          リセット
        </button>
        <button
          onClick={() => setInjectOpen(true)}
          disabled={saved}
          style={{
            flex: 2, padding: '14px', borderRadius: 14, fontSize: 15, fontWeight: 700, cursor: 'pointer',
            border: canSave || saved ? 'none' : '1.5px solid #93C5FD',
            background: saved ? '#DCFCE7' : canSave ? '#2563EB' : '#fff',
            color: saved ? '#16A34A' : canSave ? '#fff' : '#2563EB',
            transition: 'all 0.2s',
            boxShadow: canSave && !saved ? '0 4px 14px rgba(37,99,235,0.35)' : 'none',
          }}
        >
          {saved ? '✓ 記録しました' : canSave ? '💉 打った → 記録' : '💉 単位だけ記録'}
        </button>
      </div>

      {/* 設定・履歴はオーバーレイパネル */}
      {page === 'settings' && (
        <SettingsPanel settings={settings} onSave={saveSettings} onClose={() => setPage('home')} />
      )}
      {page === 'history' && (
        <HistoryPanel history={history} onLogUnits={() => { setPage('home'); handleReset(); setInjectOpen(true); }} onUpdate={updateEntry} onDelete={deleteEntry} onClear={clearHistory} onClose={() => setPage('home')} />
      )}
      {injectOpen && (
        <InjectSheet
          suggested={canSave ? totalBolus : null}
          summary={canSave ? [totalCarbs > 0 ? `炭水化物 ${totalCarbs}g` : '', bg > 0 ? `血糖 ${bg}` : ''].filter(Boolean).join('・') : undefined}
          onRecord={handleRecord}
          onClose={() => setInjectOpen(false)}
          toLab={openedFromLab() ? units => labDoseHref(units, canSave ? totalCarbs : 0, canSave ? foodSummary : []) : undefined}
        />
      )}
      {hypoOpen && <HypoPanel onClose={() => setHypoOpen(false)} />}
      {showTerms && <ConsentScreen onAccept={() => setShowTerms(false)} viewOnly />}
      <InstallBanner />
    </div>
  );
}

function PageWrapper({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ maxWidth: 480, margin: '0 auto' }}>
      {children}
    </div>
  );
}
