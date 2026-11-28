import type { CSSProperties } from "react";
import { LN, PREFS, PREF_INDEX, ST, stationCode } from "../data/stations";
import type { Game } from "../game/engine";

export function StationSign({ game }: { game: Game; v: number }) {
  const sg = game.s.sign;
  if (!sg) return null;
  const st = ST[sg.station];
  const lineId = LN[sg.line].transfer ? (st.lines.find((l) => !LN[l].transfer) ?? sg.line) : sg.line;
  const line = LN[lineId];
  const idx = line.stations.indexOf(sg.station);
  const n = line.stations.length;
  let prev: number | null = null;
  let next: number | null = null;
  if (idx >= 0) {
    prev = idx > 0 ? line.stations[idx - 1] : line.loop ? line.stations[n - 1] : null;
    next = idx < n - 1 ? line.stations[idx + 1] : line.loop ? line.stations[0] : null;
  }
  const code = stationCode(lineId, sg.station);
  const len = st.name.length;
  const fs = len <= 3 ? 64 : len <= 5 ? 48 : len <= 8 ? 34 : 24;
  const player = game.s.players[sg.pid];
  const dur = game.s.speed >= 2 ? 0.9 : 1.5;
  return (
    <div key={sg.key} className="stamp" style={{ ["--dur" as string]: `${dur}s` } as CSSProperties}>
      <div className="w-[400px] max-w-[92vw] overflow-hidden rounded-lg border-[6px] bg-white" style={{ borderColor: line.color }}>
        <div className="flex items-center justify-between px-4 py-1.5" style={{ background: line.color, color: line.text }}>
          <span className="text-sm font-bold tracking-wide">{line.name}</span>
          <span className="text-xs font-semibold opacity-90">{PREFS[PREF_INDEX[st.pref]].name}</span>
        </div>
        <div className="flex items-center gap-4 px-5 py-4">
          {code && (
            <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-xl border-4 bg-white leading-none" style={{ borderColor: line.color }}>
              <span className="text-[13px] font-bold" style={{ color: line.color === "#f2c200" || line.color === "#e8c000" ? "#555" : line.color }}>
                {code.replace(/\d+$/, "")}
              </span>
              <span className="mt-0.5 text-2xl font-black text-slate-800">{code.match(/\d+$/)?.[0]}</span>
            </div>
          )}
          <div className="min-w-0 flex-1 text-center font-black tracking-wider text-slate-900" style={{ fontSize: fs, lineHeight: 1.1 }}>
            {st.name}
          </div>
        </div>
        <div className="flex items-center justify-between border-t-2 border-slate-300 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-700">
          <span className="flex items-center gap-1.5">
            {prev !== null && (
              <svg width="14" height="14" viewBox="0 0 14 14">
                <polygon points="12,1 12,13 2,7" fill={line.color} />
              </svg>
            )}
            {prev !== null ? ST[prev].name : "起点"}
          </span>
          <span className="flex items-center gap-1.5">
            {next !== null ? ST[next].name : "終点"}
            {next !== null && (
              <svg width="14" height="14" viewBox="0 0 14 14">
                <polygon points="2,1 2,13 12,7" fill={line.color} />
              </svg>
            )}
          </span>
        </div>
        <div className="px-4 py-1 text-center text-xs font-bold" style={{ background: player.color, color: player.text }}>
          {player.name}({player.colorName})が停車
        </div>
      </div>
    </div>
  );
}

const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

export function MapOverlay({ game }: { game: Game; v: number }) {
  const s = game.s;
  const cur = s.players[s.current];
  return (
    <>
      <div className="pointer-events-none absolute left-1/2 top-3 z-20 flex -translate-x-1/2 flex-col items-center gap-2">
        {s.dice && (
          <div className="flex gap-2 rounded-2xl bg-black/35 p-2">
            {s.dice.values.map((d, i) => (
              <div
                key={i}
                className={`grid h-14 w-14 grid-cols-3 grid-rows-3 rounded-xl border border-slate-300 bg-white p-2 shadow-lg ${s.dice?.rolling ? "dice-rolling" : ""}`}
              >
                {Array.from({ length: 9 }, (_, c) => (
                  <div key={c} className="flex items-center justify-center">
                    {PIPS[d].includes(c) && <span className="h-2.5 w-2.5 rounded-full" style={{ background: d === 1 ? "#e11d48" : "#1f2937" }} />}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
        {s.moveLeft !== null && s.moveLeft > 0 && (
          <div className="rounded-full px-4 py-1 text-sm font-bold shadow" style={{ background: cur.color, color: cur.text }}>
            残り {s.moveLeft} 駅
          </div>
        )}
      </div>
      {s.msg && (
        <div className="pop-in pointer-events-none absolute bottom-4 left-1/2 z-20 max-w-[86%] -translate-x-1/2 rounded-xl bg-slate-900/90 px-5 py-3 text-center text-sm font-semibold leading-6 text-white shadow-xl">
          <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: cur.color }} />
          {s.msg}
        </div>
      )}
      <StationSign game={game} v={s.v} />
    </>
  );
}
