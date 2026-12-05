import { useEffect, useRef, useState } from "react";
import { Game, type GameConfig, type Prompt } from "../game/engine";
import {
  createRoom,
  findOpenRoom,
  getRoom,
  joinRoom,
  postAnswer,
  publishSnapshot,
  takeAnswer,
  updateRoom,
  type RoomRow,
} from "../net/online";

export interface OnlineSession {
  code: string;
  seat: number;
  host: boolean;
}

const DEFAULT_ROUNDS = 15;

function baseConfig(seat: number, host: boolean, names: string[], code: string): GameConfig {
  return {
    mode: "online",
    rounds: DEFAULT_ROUNDS,
    minutes: 0,
    speed: 1,
    startMonth: 6,
    online: { code, host, mySeat: seat, names },
  };
}

// ホスト側: 参加者の回答が届くまで待つ(届かなければ既定値で進める)
async function waitForAnswer(code: string, seat: number, nonce: string, prompt: Prompt): Promise<unknown> {
  const started = Date.now();
  while (Date.now() - started < 90_000) {
    try {
      const row = await takeAnswer(code, nonce);
      if (row && row.seat === seat) return row.payload;
    } catch {
      /* 通信エラーは無視してリトライ */
    }
    await new Promise((r) => setTimeout(r, 700));
  }
  // 時間切れ: 進められるように既定値を返す
  if (prompt.kind === "action") return { type: "roll" };
  if ("options" in prompt && Array.isArray(prompt.options) && prompt.options.length) return prompt.options[0].id;
  return null;
}

export function OnlineLobby({
  onCancel,
  onGame,
}: {
  onCancel: () => void;
  onGame: (game: Game, session: OnlineSession) => void;
}) {
  const [mode, setMode] = useState<"room" | "free">("room");
  const [name, setName] = useState("");
  const [seats, setSeats] = useState(4);
  const [joinCode, setJoinCode] = useState("");
  const [room, setRoom] = useState<RoomRow | null>(null);
  const [seat, setSeat] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const startedRef = useRef(false);

  const host = !!room && seat === 0;
  const players = room?.players ?? [];

  useEffect(() => {
    if (!name) setName(`プレイヤー${Math.floor(Math.random() * 90 + 10)}`);
  }, [name]);

  // 待機中はルームの状態を見に行く
  useEffect(() => {
    if (!room || startedRef.current) return;
    const iv = setInterval(async () => {
      try {
        const r = await getRoom(room.code);
        if (!r) return;
        setRoom(r);
        // ホスト: 満員になって status が playing になったら自動で開始
        if (r.status === "playing" && !r.snapshot && seat === 0 && !startedRef.current) {
          startedRef.current = true;
          const cfg = baseConfig(0, true, (r.players ?? []).map((p) => p.name), r.code);
          const g = new Game(cfg);
          g.onlineHost = {
            publish: (snap) => {
              void publishSnapshot(r.code, snap, Date.now()).catch(() => {});
            },
            askRemote: (pid, prompt, nonce) => waitForAnswer(r.code, pid, nonce, prompt),
          };
          onGame(g, { code: r.code, seat: 0, host: true });
          return;
        }
        if (r.status === "playing" && r.snapshot && seat > 0) {
          // 参加者側: 盤面を受け取って対戦画面へ
          startedRef.current = true;
          const g = new Game(baseConfig(seat, false, (r.players ?? []).map((p) => p.name), r.code));
          g.onlineAnswer = (nonce, payload) => {
            void postAnswer(r.code, nonce, seat, payload).catch(() => {});
          };
          g.applySnapshot(r.snapshot as Record<string, unknown>);
          onGame(g, { code: r.code, seat, host: false });
        }
      } catch {
        /* 通信エラーは無視 */
      }
    }, 1500);
    return () => clearInterval(iv);
  }, [room, seat, onGame]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "通信に失敗しました");
    } finally {
      setBusy(false);
    }
  };

  const create = () =>
    run(async () => {
      const r = await createRoom(mode, seats, name.trim() || "ホスト");
      setRoom(r);
      setSeat(0);
    });

  const join = (code?: string) =>
    run(async () => {
      const target = (code ?? joinCode).trim().toUpperCase();
      const r = await joinRoom(target, name.trim() || "ゲスト");
      setRoom(r.room);
      setSeat(r.seat);
    });

  const freeJoin = () =>
    run(async () => {
      const open = await findOpenRoom();
      if (open) {
        const r = await joinRoom(open.code, name.trim() || "ゲスト");
        setRoom(r.room);
        setSeat(r.seat);
        return;
      }
      const r = await createRoom("free", 4, name.trim() || "ホスト");
      setRoom(r);
      setSeat(0);
    });

  const startGame = () =>
    run(async () => {
      if (!room) return;
      const cfg = baseConfig(0, true, players.map((p) => p.name), room.code);
      const g = new Game(cfg);
      g.onlineHost = {
        publish: (snapshot) => {
          void publishSnapshot(room.code, snapshot, Date.now()).catch(() => {});
        },
        askRemote: (pid, prompt, nonce) => waitForAnswer(room.code, pid, nonce, prompt),
      };
      await updateRoom(room.code, { status: "playing" });
      startedRef.current = true;
      onGame(g, { code: room.code, seat: 0, host: true });
    });

  const box = "rounded-2xl bg-white/95 p-4 text-slate-800 shadow-2xl";
  const btn = "rounded-lg px-3 py-2 text-sm font-bold transition disabled:opacity-40";

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-gradient-to-br from-slate-900 via-slate-800 to-sky-900 px-3 py-6">
      <div className="mx-auto w-full max-w-md space-y-3">
        <div className="flex items-center justify-between text-white">
          <div className="text-lg font-black">オンライン対戦</div>
          <button className="rounded bg-white/15 px-2 py-1 text-xs font-bold" onClick={onCancel}>
            もどる
          </button>
        </div>

        {!room && (
          <div className={box}>
            <div className="mb-2 text-sm font-bold">名前</div>
            <input
              value={name}
              onChange={(e) => setName(e.target.value.slice(0, 10))}
              className="w-full rounded-lg border-2 border-slate-300 px-3 py-2 text-sm"
              placeholder="プレイヤー名"
            />
            <div className="mb-1 mt-4 flex gap-1.5">
              {(["room", "free"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={`${btn} flex-1 ${mode === m ? "bg-sky-600 text-white" : "bg-slate-200 text-slate-700"}`}
                >
                  {m === "room" ? "ルーム" : "フリー"}
                </button>
              ))}
            </div>
            <p className="mb-3 text-[11px] leading-5 text-slate-500">
              {mode === "room"
                ? "合言葉(5文字のコード)を友だちに伝えて集まる対戦。2〜4人。"
                : "いま待っている人と自動でマッチングする対戦。4人揃うまで待機します。"}
            </p>

            {mode === "room" ? (
              <div className="space-y-3">
                <div>
                  <div className="mb-1 text-xs font-bold text-slate-500">部屋の人数</div>
                  <div className="flex gap-1.5">
                    {[2, 3, 4].map((n) => (
                      <button
                        key={n}
                        onClick={() => setSeats(n)}
                        className={`${btn} flex-1 ${seats === n ? "bg-slate-800 text-white" : "bg-slate-200 text-slate-700"}`}
                      >
                        {n}人
                      </button>
                    ))}
                  </div>
                </div>
                <button onClick={create} disabled={busy} className={`${btn} w-full bg-sky-600 text-white`}>
                  部屋を作る
                </button>
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <span className="h-px flex-1 bg-slate-200" />
                  コードで参加
                  <span className="h-px flex-1 bg-slate-200" />
                </div>
                <div className="flex gap-1.5">
                  <input
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase().slice(0, 5))}
                    className="w-full rounded-lg border-2 border-slate-300 px-3 py-2 text-center text-lg font-black tracking-widest"
                    placeholder="ABC12"
                  />
                  <button onClick={() => join()} disabled={busy || joinCode.length < 4} className={`${btn} shrink-0 bg-emerald-600 text-white`}>
                    参加
                  </button>
                </div>
              </div>
            ) : (
              <button onClick={freeJoin} disabled={busy} className={`${btn} w-full bg-emerald-600 text-white`}>
                フリー対戦に参加
              </button>
            )}

            {error && <div className="mt-3 rounded bg-rose-50 px-2 py-1.5 text-xs font-semibold text-rose-700">{error}</div>}
          </div>
        )}

        {room && (
          <div className={box}>
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-slate-500">{mode === "room" ? "ルームコード" : "フリーマッチ"}</div>
              <div className="text-[11px] font-bold text-slate-400">{room.mode === "free" ? "フリー" : "ルーム"}</div>
            </div>
            {room.mode === "room" && (
              <div className="mt-1 flex items-center gap-2">
                <div className="rounded-lg bg-slate-900 px-4 py-2 text-2xl font-black tracking-[0.3em] text-white">{room.code}</div>
                <button
                  className="rounded bg-slate-200 px-2 py-1 text-xs font-bold"
                  onClick={() => navigator.clipboard?.writeText(room.code).catch(() => {})}
                >
                  コピー
                </button>
              </div>
            )}
            <div className="mb-1 mt-3 text-sm font-bold">
              参加者 {players.length}/{room.seats}
            </div>
            <div className="space-y-1">
              {players.map((p) => (
                <div key={p.id} className="flex items-center gap-2 rounded-lg bg-slate-100 px-2 py-1.5 text-sm font-semibold">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-700 text-[10px] font-black text-white">
                    {p.seat + 1}
                  </span>
                  {p.name}
                  {p.seat === 0 && <span className="rounded bg-amber-200 px-1 text-[10px] font-bold text-amber-800">ホスト</span>}
                  {p.seat === seat && <span className="rounded bg-sky-200 px-1 text-[10px] font-bold text-sky-800">あなた</span>}
                </div>
              ))}
              {Array.from({ length: Math.max(0, room.seats - players.length) }).map((_, i) => (
                <div key={i} className="rounded-lg border border-dashed border-slate-300 px-2 py-1.5 text-xs font-semibold text-slate-400">
                  待機中…
                </div>
              ))}
            </div>

            {host ? (
              <button
                onClick={startGame}
                disabled={busy || players.length < 2}
                className={`${btn} mt-3 w-full bg-emerald-600 text-white`}
              >
                {players.length < 2 ? "2人以上で開始できます" : "対戦を開始する"}
              </button>
            ) : (
              <div className="mt-3 rounded-lg bg-slate-100 px-3 py-2 text-center text-xs font-bold text-slate-600">
                ホストの開始待ち…
              </div>
            )}
            <button
              onClick={() => {
                setRoom(null);
                setError("");
              }}
              className={`${btn} mt-2 w-full bg-slate-200 text-slate-700`}
            >
              退出する
            </button>
          </div>
        )}

        <div className="text-center text-[11px] text-white/60">オンライン対戦は Supabase の公開ルーム機能を使っています</div>
      </div>
    </div>
  );
}
