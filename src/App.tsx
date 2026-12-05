import { useEffect, useState } from "react";
import MapView from "./components/MapView";
import { MapOverlay } from "./components/Overlays";
import { ActionPanel, HeaderBar, LogPanel, PlayerCards, ShopModal, WeatherPanel } from "./components/Panels";
import Setup from "./components/Setup";
import { OnlineLobby, type OnlineSession } from "./components/Online";
import { getRoom, updateRoom } from "./net/online";
import { Game, yen, type GameConfig } from "./game/engine";

function Result({ game, onClose, onAgain }: { game: Game; onClose: () => void; onAgain: () => void }) {
  const s = game.s;
  const ranking = s.players
    .map((p) => ({ p, count: game.count(p.id) }))
    .sort((a, b) => b.count - a.count || b.p.money - a.p.money);
  const total = ranking.reduce((a, r) => a + r.count, 0) || 1;
  const top = ranking[0];
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3">
      <div className="pop-in thin-scroll max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl">
        <div className="text-center">
          <div className="text-xs font-bold text-slate-500">{s.timeUp ? "制限時間終了" : "規定ラウンド終了"}</div>
          <div className="mt-1 text-2xl font-black">
            <span style={{ color: top.p.color === "#f9c80e" ? "#b88a00" : top.p.color }}>{top.p.name}</span>の勝利
          </div>
          <div className="text-sm text-slate-600">{top.count}駅を塗り、最も広い領土を獲得した。</div>
        </div>
        <div className="thin-scroll mt-4 max-h-[52vh] space-y-2 overflow-y-auto pr-1">
          {ranking.map((r, i) => (
            <div key={r.p.id} className="rounded-xl bg-slate-50 p-2.5">
              <div className="flex items-center gap-2">
                <span className="w-6 text-center text-lg font-black text-slate-500">{i + 1}</span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full text-xs font-extrabold" style={{ background: r.p.color, color: r.p.text }}>
                  {r.p.id + 1}
                </span>
                <span className="flex-1 text-sm font-bold">{r.p.name}</span>
                <span className="text-sm font-black">{r.count}駅</span>
                <span className="w-24 text-right text-xs text-slate-500">{yen(r.p.money)}</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200">
                <div className="h-full rounded-full" style={{ width: `${(r.count / total) * 100}%`, background: r.p.color }} />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-5 flex gap-2">
          <button onClick={onClose} className="flex-1 rounded-lg bg-slate-200 py-2.5 text-sm font-bold hover:bg-slate-300">
            盤面を見る
          </button>
          <button onClick={onAgain} className="flex-1 rounded-lg bg-sky-600 py-2.5 text-sm font-bold text-white hover:bg-sky-500">
            設定に戻る
          </button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [game, setGame] = useState<Game | null>(null);
  const [v, setV] = useState(0);
  const [hideResult, setHideResult] = useState(false);
  const [onlineOpen, setOnlineOpen] = useState(false);
  const [session, setSession] = useState<OnlineSession | null>(null);

  useEffect(() => {
    return () => game?.destroy();
  }, [game]);

  const attach = (g: Game, s: OnlineSession | null) => {
    g.onChange = () => setV((x) => x + 1);
    setHideResult(false);
    setSession(s);
    setGame(g);
    // オンラインの参加者はホストの盤面を受け取るだけなので自分では進めない
    if (!s || s.host) void g.run();
  };

  const start = (cfg: GameConfig) => attach(new Game(cfg), null);

  // 参加者: ホストが公開している盤面を定期的に受け取る
  useEffect(() => {
    if (!game || !session || session.host) return;
    const iv = setInterval(async () => {
      try {
        const room = await getRoom(session.code);
        if (room?.snapshot) game.applySnapshot(room.snapshot as Record<string, unknown>);
        if (room?.status === "ended" && game.s.phase === "playing") {
          game.applySnapshot({ ...(room.snapshot as Record<string, unknown>), phase: "ended" });
        }
      } catch {
        /* 通信エラーは無視して次の周期で再試行 */
      }
    }, 1200);
    return () => clearInterval(iv);
  }, [game, session]);

  // ホスト: 終了したらルームの状態も終了にする
  useEffect(() => {
    if (!game || !session?.host || game.s.phase !== "ended") return;
    void updateRoom(session.code, { status: "ended" }).catch(() => {});
  }, [game, session, v]);

  const exit = () => {
    if (game && game.s.phase === "playing" && !window.confirm("ゲームを終了して設定画面に戻りますか。")) return;
    if (session?.host) void updateRoom(session.code, { status: "ended" }).catch(() => {});
    game?.destroy();
    setSession(null);
    setGame(null);
  };

  if (!game)
    return (
      <>
        <Setup onStart={start} onOnline={() => setOnlineOpen(true)} />
        {onlineOpen && (
          <OnlineLobby
            onCancel={() => setOnlineOpen(false)}
            onGame={(g, info) => {
              setOnlineOpen(false);
              attach(g, info);
            }}
          />
        )}
      </>
    );

  const s = game.s;
  return (
    <div
      className={`grid h-full bg-slate-100 lg:grid-cols-[1fr_390px] lg:grid-rows-1 ${
        s.players.length > 6 ? "grid-rows-[38%_62%]" : "grid-rows-[48%_52%]"
      }`}
    >
      <div className="relative min-h-0">
        <MapView game={game} v={v}>
          <MapOverlay game={game} v={v} />
        </MapView>
      </div>
      <aside className="flex min-h-0 flex-col bg-slate-100">
        <HeaderBar game={game} v={v} onExit={exit} />
        <div className="thin-scroll min-h-0 flex-1 space-y-2 overflow-y-auto p-2">
          <ActionPanel game={game} v={v} />
          <PlayerCards game={game} v={v} />
          <WeatherPanel game={game} v={v} />
          <LogPanel game={game} v={v} />
        </div>
      </aside>
      <ShopModal game={game} v={v} />
      {s.phase === "ended" && !hideResult && <Result game={game} onClose={() => setHideResult(true)} onAgain={() => setGame(null)} />}
    </div>
  );
}
