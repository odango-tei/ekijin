import { LN, PREFS, ST } from "../data/stations";
import { WEATHER_NAMES, fmtDate, seasonOfMonth, yen, type Game, type Player } from "../game/engine";
import { ITEMS, MAX_ITEMS, type ItemId } from "../game/items";

const WEATHER_STYLE = [
  "bg-amber-100 text-amber-800 border-amber-300",
  "bg-slate-200 text-slate-700 border-slate-300",
  "bg-sky-200 text-sky-900 border-sky-400",
  "bg-indigo-300 text-indigo-950 border-indigo-500",
  "bg-sky-50 text-sky-900 border-sky-300", // 雪
];

export function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function groupItems(items: ItemId[]): [ItemId, number][] {
  const m = new Map<ItemId, number>();
  items.forEach((i) => m.set(i, (m.get(i) ?? 0) + 1));
  return [...m.entries()];
}

export function HeaderBar({ game, onExit }: { game: Game; v: number; onExit: () => void }) {
  const s = game.s;
  return (
    <div className="flex items-center justify-between gap-2 bg-slate-800 px-3 py-2 text-white">
      <div>
        <div className="text-sm font-bold">
          {fmtDate(s.day, game.cfg.startMonth ?? 6)}（{seasonOfMonth(game.currentMonth())}）
        </div>
        <div className="text-[11px] text-slate-300">
          第 {Math.min(s.round, s.maxRounds)} / {s.maxRounds} ラウンド(1周=1日)
        </div>
        <div className="text-[11px] text-slate-300">
          {s.timeLeft !== null ? (
            <span className={s.timeLeft <= 60 ? "font-bold text-rose-300" : ""}>残り時間 {fmtTime(s.timeLeft)}</span>
          ) : (
            <span>経過 {fmtTime(s.elapsed)}</span>
          )}
          {s.timeUp && <span className="ml-1 font-bold text-rose-300">時間切れ</span>}
        </div>
      </div>
      <div className="flex items-center gap-1">
        {[1, 2, 4, 8, 16].map((n) => (
          <button
            key={n}
            onClick={() => game.setSpeed(n)}
            className={`rounded px-2 py-1 text-xs font-bold ${s.speed === n ? "bg-white text-slate-900" : "bg-slate-600 text-slate-100 hover:bg-slate-500"}`}
          >
            x{n}
          </button>
        ))}
        <button onClick={onExit} className="ml-1 rounded bg-rose-600 px-2 py-1 text-xs font-bold hover:bg-rose-500">
          終了
        </button>
      </div>
    </div>
  );
}

export function WeatherPanel({ game }: { game: Game; v: number }) {
  const s = game.s;
  return (
    <div className="rounded-xl bg-white p-2.5 shadow-sm">
      <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-slate-600">
        <span>天候(偏西風: 西から東へ移動)</span>
        <span className="text-slate-400">更新 {s.windCount}回</span>
      </div>
      <div className="thin-scroll flex gap-1 overflow-x-auto pb-1">
        {PREFS.map((pf, i) => (
          <div key={pf.id} className={`w-12 shrink-0 rounded-md border px-0.5 py-1 text-center ${WEATHER_STYLE[s.weather[i]]}`}>
            <div className="truncate text-[10px] font-semibold leading-tight">{pf.name.replace(/[都県府]$/, "")}</div>
            <div className="text-xs font-bold">{WEATHER_NAMES[s.weather[i]]}</div>
          </div>
        ))}
      </div>
      <div className="mt-1 flex items-center text-[10px] font-semibold text-slate-400">
        <span>西</span>
        <span className="mx-1 h-px flex-1 bg-slate-300" />
        <span>東</span>
      </div>
      <div className="mt-1 space-y-0.5">
        {s.suspensions.length === 0 ? (
          <div className="text-[11px] text-slate-500">運転見合わせの路線はない</div>
        ) : (
          s.suspensions.map((sp) => (
            <div key={sp.line + sp.pref} className="rounded bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
              運転見合わせ: {LN[sp.line].name}({PREFS.find((p) => p.id === sp.pref)?.name}) あと{sp.left}ラウンド
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function PlayerCard({ game, p }: { game: Game; p: Player }) {
  const s = game.s;
  const active = s.current === p.id && s.phase === "playing";
  const count = game.count(p.id);
  return (
    <div className={`rounded-xl border-2 bg-white p-2 shadow-sm ${active ? "" : "border-transparent"}`} style={active ? { borderColor: p.color } : undefined}>
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-extrabold" style={{ background: p.color, color: p.text }}>
          {p.id + 1}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-bold">
            {p.name}
            <span className="ml-1 text-xs font-normal text-slate-500">{p.colorName}</span>
            {p.slow && <span className="ml-1 rounded bg-amber-100 px-1 text-[10px] font-bold text-amber-700">移動力低下</span>}
            {p.skip && <span className="ml-1 rounded bg-rose-100 px-1 text-[10px] font-bold text-rose-700">休養</span>}
            {p.boost > 0 && <span className="ml-1 rounded bg-lime-100 px-1 text-[10px] font-bold text-lime-700">移動+{p.boostPow ?? 2} 残り{p.boost}T</span>}
            {p.oki !== undefined && <span className="ml-1 rounded bg-cyan-100 px-1 text-[10px] font-bold text-cyan-700">沖縄旅行 残り{p.oki}T</span>}
            {(p.guard ?? 0) > 0 && <span className="ml-1 rounded bg-indigo-100 px-1 text-[10px] font-bold text-indigo-700">守神 残り{p.guard}T</span>}
            {p.diceForce !== undefined && <span className="ml-1 rounded bg-fuchsia-100 px-1 text-[10px] font-bold text-fuchsia-700">次の目{p.diceForce}</span>}
          </div>
          <div className="text-[11px] text-slate-500">現在地: {ST[p.pos].name}</div>
        </div>
        <div className="text-right leading-none">
          <div className="text-xl font-extrabold">{count}</div>
          <div className="text-[10px] text-slate-500">駅</div>
        </div>
      </div>
      <div className="mt-1.5 flex items-center gap-2 text-xs">
        <span className="w-20 shrink-0 font-bold tabular-nums">{yen(p.money)}</span>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
          <div className="h-full rounded-full transition-all" style={{ width: `${p.stamina}%`, background: p.stamina < 25 ? "#e11d48" : p.stamina < 50 ? "#f59e0b" : "#22c55e" }} />
        </div>
        <span className="w-12 shrink-0 text-right text-[11px] text-slate-600">体力{p.stamina}</span>
      </div>
      <div className="mt-1 flex min-h-[20px] flex-wrap gap-1">
        {p.items.length === 0 ? (
          <span className="text-[11px] text-slate-400">アイテムなし</span>
        ) : (
          groupItems(p.items).map(([id, n]) => (
            <span key={id} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
              {ITEMS[id].name}
              {n > 1 ? ` x${n}` : ""}
            </span>
          ))
        )}
      </div>
    </div>
  );
}

export function PlayerCards({ game }: { game: Game; v: number }) {
  const s = game.s;
  const many = s.players.length > 6; // 人数が多い時は一覧をコンパクトにする
  const me = game.cfg.mode === "online" ? s.players[game.mySeat] : game.cfg.mode === "solo" ? s.players[0] : s.players[s.current];
  if (!many) {
    return (
      <div className="space-y-1.5">
        {s.players.map((p) => (
          <PlayerCard key={p.id} game={game} p={p} />
        ))}
      </div>
    );
  }
  const ranking = [...s.players].sort((a, b) => game.count(b.id) - game.count(a.id) || b.money - a.money);
  const rankOf = new Map(ranking.map((p, i) => [p.id, i + 1]));
  return (
    <div className="space-y-1.5">
      <PlayerCard game={game} p={me} />
      <div className="rounded-xl bg-white p-2 shadow-sm">
        <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-slate-600">
          <span>参加者 {s.players.length}人</span>
          <span className="font-normal text-slate-400">タップで地図がその駅へ</span>
        </div>
        <div className="thin-scroll grid max-h-44 grid-cols-2 gap-1 overflow-y-auto pr-1">
          {s.players.map((p) => {
            const active = p.id === s.current && s.phase === "playing";
            const isMe = p.id === me.id;
            return (
              <button
                key={p.id}
                onClick={() => game.focus(p.pos)}
                className={`flex items-center gap-1 rounded-md border px-1 py-1 text-left ${
                  active ? "border-slate-800 bg-slate-100" : isMe ? "border-sky-400 bg-sky-50" : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold" style={{ background: p.color, color: p.text }}>
                  {p.id + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[11px] font-bold leading-tight">{p.name}</span>
                  <span className="block truncate text-[10px] leading-tight text-slate-500">{ST[p.pos].name}</span>
                </span>
                <span className="shrink-0 text-right leading-none">
                  <span className="block text-[11px] font-black">{game.count(p.id)}</span>
                  <span className="block text-[9px] text-slate-400">{rankOf.get(p.id)}位</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function ActionPanel({ game }: { game: Game; v: number }) {
  const s = game.s;
  const pend = s.pending;
  const cur = s.players[s.current];
  const box = "rounded-xl border-2 bg-white p-3 shadow-md";
  const style = { borderColor: cur.color };

  if (s.phase === "ended") {
    return (
      <div className={box} style={style}>
        <div className="text-sm font-bold">ゲームは終了した</div>
      </div>
    );
  }

  if (!pend) {
    return (
      <div className={box} style={style}>
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-600">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full" style={{ background: cur.color }} />
          {cur.name}({cur.colorName})が行動中
        </div>
      </div>
    );
  }

  // オンライン対戦: 他の人の操作待ちのときは選択肢を出さない
  if (game.cfg.mode === "online" && pend.pid !== game.mySeat) {
    const who = s.players[pend.pid];
    return (
      <div className={box} style={style}>
        <div className="text-sm font-bold">{who?.name ?? "他の人"}さんの選択待ち…</div>
        <div className="mt-1 text-[11px] text-slate-500">相手の画面で選ぶと自動で進みます</div>
      </div>
    );
  }

  if (pend.kind === "action") {
    const grouped = groupItems(cur.items);
    return (
      <div className={box} style={style}>
        <div className="mb-2 flex items-center justify-between">
          <div className="text-sm font-bold">
            {cur.name}({cur.colorName})の手番
          </div>
          <div className="text-[11px] text-slate-500">所持 {cur.items.length}/{MAX_ITEMS}</div>
        </div>
        <button
          onClick={() => game.answer({ type: "roll" })}
          className="w-full rounded-lg py-3 text-base font-extrabold shadow transition hover:brightness-110 active:scale-[0.99]"
          style={{ background: cur.color, color: cur.text }}
        >
          サイコロを振る
        </button>
        {grouped.length > 0 && (
          <div className="mt-2">
            <div className="mb-1 text-[11px] font-bold text-slate-500">アイテムを使う(振る前に使用)</div>
            <div className="grid grid-cols-1 gap-1">
              {grouped.map(([id, n]) => {
                const def = ITEMS[id];
                const disabled =
                  def.kind === "figure" ||
                  (def.kind === "heal" && cur.stamina >= 100) ||
                  (def.kind === "boost" && cur.boost > 0) ||
                  (def.kind === "trip" && cur.oki !== undefined);
                return (
                  <button
                    key={id}
                    disabled={disabled}
                    onClick={() => game.answer({ type: "item", id })}
                    className="rounded-lg border border-slate-300 bg-slate-50 px-2 py-1.5 text-left hover:bg-slate-100 disabled:opacity-40"
                  >
                    <div className="flex justify-between text-xs font-bold">
                      <span>{def.name}</span>
                      {n > 1 && <span className="text-slate-500">x{n}</span>}
                    </div>
                    <div className="text-[11px] text-slate-500">{def.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (pend.kind === "station" || pend.kind === "player") {
    return (
      <div className={box} style={style}>
        <div className="mb-2 text-sm font-bold">{pend.title}</div>
        {pend.kind === "station" && <div className="mb-1 text-[11px] text-slate-500">地図上の光る駅をクリックしても選択できる</div>}
        <div className="thin-scroll max-h-56 space-y-1 overflow-y-auto pr-1">
          {pend.options.map((o) => (
            <button key={o.id} onClick={() => game.answer(o.id)} className="flex w-full items-center justify-between rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-left hover:border-orange-400 hover:bg-orange-50">
              <span className="text-sm font-bold">{o.label}</span>
              <span className="text-[11px] text-slate-500">{o.sub}</span>
            </button>
          ))}
        </div>
        {pend.cancellable && (
          <button onClick={() => game.answer(null)} className="mt-2 w-full rounded-lg bg-slate-200 py-1.5 text-xs font-bold hover:bg-slate-300">
            キャンセル
          </button>
        )}
      </div>
    );
  }

  // ゲスト・イベントキャラとの会話はノベルゲーム風の全画面で見せる
  if (pend.kind === "chara") {
    return (
      <div className="fixed inset-0 z-40 flex flex-col bg-slate-900">
        <div className="relative flex flex-1 items-end justify-center overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-b from-sky-800 via-slate-800 to-slate-950" />
          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-slate-950 to-transparent" />
          <img
            src={pend.image}
            alt={pend.name}
            className="pop-in relative mb-1 max-h-[46vh] max-w-[72vw] object-contain drop-shadow-2xl"
          />
        </div>
        <div className="relative px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <div className="mx-auto w-full max-w-2xl">
            <div className="inline-block rounded-t-lg border-2 border-b-0 border-amber-300 bg-slate-800 px-4 py-1 text-sm font-black tracking-wide text-amber-200">
              {pend.name}
            </div>
            <div className="rounded-lg rounded-tl-none border-2 border-amber-300 bg-slate-900/95 p-3.5 shadow-2xl">
              <p className="whitespace-pre-line text-[13px] leading-6 text-white sm:text-sm">{pend.text}</p>
            </div>
            <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
              {pend.options.map((o) => (
                <button
                  key={o.id}
                  onClick={() => game.answer(o.id)}
                  className="rounded-lg border-2 border-amber-300/80 bg-amber-50 px-3 py-2 text-left transition hover:border-amber-400 hover:bg-amber-100"
                >
                  <div className="text-[13px] font-bold text-slate-900">{o.label}</div>
                  {o.sub && <div className="text-[11px] text-slate-600">{o.sub}</div>}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // イベント駅の出来事も全画面のシーンで見せる
  if (pend.kind === "scene") {
    return (
      <div
        className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-slate-950/95 p-4"
        onClick={() => game.answer(null)}
      >
        <div className="pop-in w-full max-w-xl">
          <div className="text-center text-6xl drop-shadow-lg">{pend.emoji}</div>
          <div className="mt-4 rounded-2xl border-2 border-amber-300/70 bg-slate-900 p-5 shadow-2xl">
            <div className="text-[11px] font-black tracking-[0.2em] text-amber-300">{pend.title}</div>
            <p className="mt-2 whitespace-pre-line text-[13px] leading-7 text-white sm:text-sm">{pend.text}</p>
          </div>
          <button
            onClick={() => game.answer(null)}
            className="mt-3 w-full rounded-xl bg-amber-400 py-3 text-sm font-black text-slate-900 hover:bg-amber-300"
          >
            次へ ▸
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={box} style={style}>
      <div className="text-sm font-bold">売場を利用中</div>
    </div>
  );
}

export function LogPanel({ game }: { game: Game; v: number }) {
  return (
    <div className="rounded-xl bg-white p-2.5 shadow-sm">
      <div className="mb-1 text-xs font-bold text-slate-600">出来事の記録</div>
      <div className="thin-scroll max-h-44 space-y-0.5 overflow-y-auto pr-1 text-[11px] leading-5 text-slate-700">
        {game.s.log.slice(0, 40).map((l, i) => (
          <div key={game.s.log.length - i + l} className={i === 0 ? "font-bold text-slate-900" : ""}>
            {l}
          </div>
        ))}
      </div>
    </div>
  );
}

export function ShopModal({ game }: { game: Game; v: number }) {
  const pend = game.s.pending;
  if (!pend || pend.kind !== "shop") return null;
  const p = game.s.players[pend.pid];
  const full = p.items.length >= MAX_ITEMS;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3">
      <div className="pop-in w-full max-w-md rounded-2xl bg-white p-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="text-base font-bold">{pend.title}</div>
          <div className="text-right text-xs">
            <div className="font-bold">{p.name}(所持金 {yen(p.money)})</div>
            <div className="text-slate-500">所持品 {p.items.length}/{MAX_ITEMS}</div>
          </div>
        </div>
        <div className="mt-3 space-y-2">
          {pend.stock.map((id) => {
            const def = ITEMS[id];
            const can = p.money >= def.price && !full;
            return (
              <div key={id} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold">{def.name}</div>
                  <div className="text-[11px] leading-4 text-slate-500">{def.desc}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold tabular-nums">{yen(def.price)}</div>
                  <button disabled={!can} onClick={() => game.answer(id)} className="mt-1 rounded-lg bg-violet-600 px-3 py-1 text-xs font-bold text-white hover:bg-violet-500 disabled:bg-slate-300">
                    購入
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        {full && <div className="mt-2 text-xs font-semibold text-rose-600">所持品がいっぱいで購入できない</div>}
        <button onClick={() => game.answer(null)} className="mt-3 w-full rounded-lg bg-slate-800 py-2 text-sm font-bold text-white hover:bg-slate-700">
          売場を出る
        </button>
      </div>
    </div>
  );
}
