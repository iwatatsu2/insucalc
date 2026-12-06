// 設定は主治医が指示した値を本人が入れる。初期値なし（null＝未入力）・TDDなどからアプリが自動で決めない（src/bolus.ts）
export interface UserSettings {
  cirMorning: number | null; // 朝（5〜10時）の炭水化物/インスリン比
  cirNoon: number | null;    // 昼（11〜16時）の炭水化物/インスリン比
  cirEvening: number | null; // 夜（17〜翌4時）の炭水化物/インスリン比
  isf: number | null;        // インスリン効果値
  targetBg: number | null;   // 目標血糖 mg/dL
  confirmedAt?: string;      // 「主治医から指示された値です」を確認した日時
}

export interface HistoryEntry {
  id: string;
  date: string;
  time: string;
  foods: string[];
  totalCarbs: number;
  currentBg: number;
  mealBolus: number;
  correctionBolus: number;
  totalBolus: number;
  actualBolus?: number; // 実際に打った単位（修正後）
  memo?: string;
  at?: string;          // 記録した日時（ISO）。CGMの波と突き合わせる用
  mealTime?: 'morning' | 'noon' | 'evening';
  injected?: boolean;   // 「打った」で記録したもの
}
