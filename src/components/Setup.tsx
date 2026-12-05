import { useState } from "react";
import type { GameConfig } from "../game/engine";
import { PLAYER_STYLES, SEASONS } from "../game/engine";
import { ST, LN } from "../data/stations";

function Choice<T extends string | number>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { v: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={String(o.v)}
          onClick={() => onChange(o.v)}
          className={`rounded-lg border-2 px-3 py-2 text-sm font-bold transition ${
            value === o.v ? "border-sky-600 bg-sky-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:border-sky-400"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default function Setup({ onStart, onOnline }: { onStart: (cfg: GameConfig) => void; onOnline: () => void }) {
  const [mode, setMode] = useState<"solo" | "hotseat">("solo");
  const [cpuCount, setCpuCount] = useState(3); // CPU1〜31人まで選択可
  const [rounds, setRounds] = useState(15);
  const [minutes, setMinutes] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [startMonth, setStartMonth] = useState<number>(6); // 開始する季節(デフォルト夏=6月)

  return (
    <div className="min-h-full overflow-y-auto bg-gradient-to-br from-slate-900 via-slate-800 to-sky-900 px-4 py-8 text-white">
      <div className="mx-auto grid w-full max-w-5xl gap-6 lg:grid-cols-[1.1fr_1fr]">
        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap gap-1.5">
            {PLAYER_STYLES.slice(0, mode === "hotseat" ? 4 : 1 + cpuCount).map((p) => (
              <span key={p.colorName} className="h-2 w-12 rounded-full" style={{ background: p.color }} />
            ))}
          </div>
          <h1 className="text-4xl font-black leading-tight tracking-wide sm:text-5xl">日本鉄道すごろく</h1>
          <p className="mt-1 text-xl font-bold text-sky-200">陣取り駅ものがたり</p>
          <p className="mt-4 text-sm leading-7 text-slate-200">
            日本全国の鉄道路線網を舞台にした、4人対戦の陣取りすごろく。サイコロで駅を進み、通過した駅と停止した駅を自分の色に塗っていく。
            1周(全員が1回ずつ行動)で1日進み、開始月から1日ずつ進む。規定ラウンドまたは制限時間の終了時に、最も多くの駅を塗っていた人が勝利する。
          </p>
          <div className="mt-5 rounded-2xl bg-white/10 p-4 text-sm leading-7 text-slate-100">
            <div className="mb-1 font-bold text-sky-200">遊び方</div>
            <ul className="list-disc space-y-0.5 pl-5">
              <li>通過した駅も停止した駅も、すべて自分の色になる。他人の駅も上書きできる。</li>
              <li>分岐のある駅では、進む方向を自分で選べる。</li>
              <li>労働駅で稼ぎ、アイテム駅でカードを買い、観光駅で体力を回復する。</li>
              <li>無人駅では次の移動力が半分になる。体力が尽きると1回休む。</li>
              <li>天候は偏西風で西から東へ流れる。大雨の地域では地上路線が運転見合わせになることがある。地下鉄は影響を受けない。</li>
            </ul>
          </div>
          <div className="mt-3 text-xs text-slate-300">
            収録: 全国 {ST.length}駅 / {LN.filter((l) => !l.transfer).length}路線(JR・私鉄・地下鉄・新幹線)
          </div>
        </div>

        <div className="min-w-0 rounded-2xl bg-white p-5 text-slate-800 shadow-2xl">
          <div className="space-y-5">
            <div>
              <div className="mb-2 text-sm font-bold">対戦方法</div>
              <Choice
                value={mode}
                onChange={setMode}
                options={[
                  { v: "solo", label: "人間1人 と CPU" },
                  { v: "hotseat", label: "4人交代制" },
                ]}
              />
              <button
                onClick={onOnline}
                className="mt-2 w-full rounded-lg border-2 border-emerald-600 bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-700 hover:bg-emerald-100"
              >
                オンライン対戦(ルーム / フリー)
              </button>
            </div>
            {mode === "solo" && (
              <div>
                <div className="mb-2 text-sm font-bold">CPUの人数</div>
                <Choice
                  value={cpuCount}
                  onChange={setCpuCount}
                  options={Array.from({ length: 31 }, (_, i) => ({ v: i + 1, label: `CPU${i + 1}` }))}
                />
                <div className="mt-1 text-xs text-slate-500">CPU1〜CPU31まで選べる(32人対戦はCPU31)</div>
              </div>
            )}
            <div>
              <div className="mb-2 text-sm font-bold">開始する季節(開始月)</div>
              <Choice
                value={startMonth}
                onChange={setStartMonth}
                options={SEASONS.map((sn) => ({ v: sn.m, label: `${sn.name}(${sn.m}月〜)` }))}
              />
            </div>
            <div>
              <div className="mb-2 text-sm font-bold">規定ラウンド数</div>
              <Choice
                value={rounds}
                onChange={setRounds}
                options={[
                  { v: 8, label: "8" },
                  { v: 15, label: "15" },
                  { v: 25, label: "25" },
                  { v: 40, label: "40" },
                ]}
              />
              <div className="mt-1 text-xs text-slate-500">全員が1回ずつ行動すると1ラウンドが進む。</div>
            </div>
            <div>
              <div className="mb-2 text-sm font-bold">制限時間</div>
              <Choice
                value={minutes}
                onChange={setMinutes}
                options={[
                  { v: 0, label: "なし" },
                  { v: 5, label: "5分" },
                  { v: 10, label: "10分" },
                  { v: 20, label: "20分" },
                ]}
              />
            </div>
            <div>
              <div className="mb-2 text-sm font-bold">進行速度</div>
              <Choice
                value={speed}
                onChange={setSpeed}
                options={[
                  { v: 1, label: "標準" },
                  { v: 2, label: "速い" },
                  { v: 4, label: "最速" },
                  { v: 8, label: "8倍" },
                  { v: 16, label: "16倍" },
                ]}
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {PLAYER_STYLES.slice(0, mode === "hotseat" ? 4 : 1 + cpuCount).map((p, i) => (
                <span key={p.colorName} className="flex items-center gap-1 rounded-full bg-slate-100 px-2 py-1 font-bold">
                  <span className="inline-block h-3 w-3 rounded-full" style={{ background: p.color }} />
                  {mode === "hotseat" ? `P${i + 1}` : i === 0 ? "あなた" : `CPU${i}`}
                </span>
              ))}
            </div>
            <button
              onClick={() => onStart({ mode, rounds, minutes, speed, startMonth, cpuCount: mode === "solo" ? cpuCount : undefined })}
              className="w-full rounded-xl bg-sky-600 py-3.5 text-lg font-black text-white shadow-lg transition hover:bg-sky-500 active:scale-[0.99]"
            >
              ゲームを始める
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
