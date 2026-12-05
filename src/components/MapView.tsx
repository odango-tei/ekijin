import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ADJ, EDGES, LN, PREFS, PREF_CENTER, PREF_INDEX, ST, TYPE_INFO, WORLD, stationByName } from "../data/stations";
import { LAND as LAND_POLYS } from "../data/geo";
import { WEATHER_NAMES, lineNamesOf, type Game } from "../game/engine";

interface Props {
  game: Game;
  v: number;
  children?: ReactNode;
}

// 天候ごとの陸地ティント
const WEATHER_TINT = ["#f2eddb", "#dfe0dc", "#c4d1df", "#9cadc2", "#eef4fb"]; // 雪は白青
const ZONE_NAMES = { core: "都心", suburb: "郊外", remote: "遠隔地" };

interface View {
  cx: number;
  cy: number;
  k: number;
}

// エッジの実長(地図座標)をキャッシュ。画面上で短すぎる線は省いて軽くする
const EDGE_LEN = new WeakMap<object, number>();
function edgeLen(e: { pts: [number, number][] }): number {
  let v = EDGE_LEN.get(e);
  if (v === undefined) {
    v = 0;
    for (let i = 1; i < e.pts.length; i++) v += Math.hypot(e.pts[i][0] - e.pts[i - 1][0], e.pts[i][1] - e.pts[i - 1][1]);
    EDGE_LEN.set(e, v);
  }
  return v;
}

function polyPath(pts: [number, number][]): string {
  return pts.map((p, i) => `${i ? "L" : "M"}${p[0]} ${p[1]}`).join(" ") + " Z";
}

export default function MapView({ game, v, children }: Props) {
  const s = game.s;
  const boxRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 900, h: 600 });
  const tokyo = ST[stationByName("東京")];
  const [view, setView] = useState<View>({ cx: tokyo.x - 20, cy: tokyo.y + 20, k: 0.8 });
  const viewRef = useRef(view);
  viewRef.current = view;
  const [selected, setSelected] = useState<number | null>(null);
  // ピン留めした駅(端末に保存される)
  const [pins, setPins] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem("ekijin.pins");
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return arr.filter((x) => typeof x === "number" && ST[x]);
      }
    } catch {
      /* 保存データが壊れていたら無視 */
    }
    return [];
  });
  useEffect(() => {
    try {
      localStorage.setItem("ekijin.pins", JSON.stringify(pins));
    } catch {
      /* 保存できない環境でも動く */
    }
  }, [pins]);
  const togglePin = (id: number) =>
    setPins((ps) => (ps.includes(id) ? ps.filter((x) => x !== id) : [...ps, id].slice(-10)));
  const animRef = useRef<number | null>(null);
  const movedRef = useRef(false);
  // ズーム倍率の範囲。kが大きいほど広い範囲が見える(ズームアウト)。
  // 固定上限だと画面サイズによっては全体が見えないので、全関東が収まる値を動的に使う
  const MIN_K = 0.03; // かなり寄れるまでズームイン可能
  const fitK = Math.max(WORLD.w / size.w, WORLD.h / size.h) * 1.08;
  const maxKRef = useRef(8);
  maxKRef.current = fitK;
  const clampK = (k: number) => Math.min(maxKRef.current, Math.max(MIN_K, k));

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  const cancelAnim = () => {
    if (animRef.current !== null) cancelAnimationFrame(animRef.current);
    animRef.current = null;
  };

  const flyTo = useCallback((x: number, y: number, k?: number) => {
    cancelAnim();
    const from = viewRef.current;
    const to = { cx: x, cy: y, k: k ?? from.k };
    const t0 = performance.now();
    const dur = 420;
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - t, 3);
      setView({
        cx: from.cx + (to.cx - from.cx) * e,
        cy: from.cy + (to.cy - from.cy) * e,
        k: from.k + (to.k - from.k) * e,
      });
      animRef.current = t < 1 ? requestAnimationFrame(step) : null;
    };
    animRef.current = requestAnimationFrame(step);
  }, []);

  const focusN = s.focus?.n;
  const focusId = s.focus?.id;
  useEffect(() => {
    if (focusId === undefined) return;
    const st = ST[focusId];
    flyTo(st.x, st.y);
  }, [focusN, focusId, flyTo]);

  // ホイールズーム
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      cancelAnim();
      const cur = viewRef.current;
      // Ctrl(⌘)+ホイール / ピンチはズーム
      if (e.ctrlKey || e.metaKey) {
        const rect = el.getBoundingClientRect();
        const mx = e.clientX - rect.left - rect.width / 2;
        const my = e.clientY - rect.top - rect.height / 2;
        // deltaYを制限しないとトラックパッドの慣性で一気に最大/最小まで飛ぶ
        const dy = Math.max(-360, Math.min(360, e.deltaY));
        const nk = clampK(cur.k * Math.pow(1.0055, dy));
        const wx = cur.cx + mx * cur.k;
        const wy = cur.cy + my * cur.k;
        setView({ cx: wx - mx * nk, cy: wy - my * nk, k: nk });
        return;
      }
      // 通常のホイールは地図をスクロール(Shift+ホイールで横方向)
      const dx = e.shiftKey ? e.deltaY : e.deltaX;
      const dy = e.shiftKey ? 0 : e.deltaY;
      if (!dx && !dy) return;
      setView({ cx: cur.cx + dx * cur.k, cy: cur.cy + dy * cur.k, k: cur.k });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    // 矢印キーでもスクロールできる
    const onKey = (ev: KeyboardEvent) => {
      const t = ev.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      const step = 140;
      const cur = viewRef.current;
      let dx = 0;
      let dy = 0;
      if (ev.key === "ArrowLeft") dx = -step;
      else if (ev.key === "ArrowRight") dx = step;
      else if (ev.key === "ArrowUp") dy = -step;
      else if (ev.key === "ArrowDown") dy = step;
      else return;
      ev.preventDefault();
      cancelAnim();
      setView({ cx: cur.cx + dx * cur.k, cy: cur.cy + dy * cur.k, k: cur.k });
    };
    window.addEventListener("keydown", onKey);
    return () => {
      el.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ d0: number; k0: number } | null>(null);

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    cancelAnim();
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    movedRef.current = false;
    if (pointersRef.current.size === 2) {
      // 2本指: ピンチズーム開始
      const [a, b] = [...pointersRef.current.values()];
      pinchRef.current = { d0: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), k0: viewRef.current.k };
    }
    const move = (ev: PointerEvent) => {
      if (!pointersRef.current.has(ev.pointerId)) return;
      pointersRef.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) > 5) movedRef.current = true;
      const pinch = pinchRef.current;
      if (pinch && pointersRef.current.size === 2) {
        // ピンチ: 指を広げるとズームイン(k減少)、閉じるとズームアウト
        const [a, b] = [...pointersRef.current.values()];
        const d = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
        const rect = boxRef.current?.getBoundingClientRect();
        if (!rect) return;
        const mx = (a.x + b.x) / 2 - rect.left - rect.width / 2;
        const my = (a.y + b.y) / 2 - rect.top - rect.height / 2;
        const cur = viewRef.current;
        const nk = clampK(pinch.k0 * (pinch.d0 / d));
        const wx = cur.cx + mx * cur.k;
        const wy = cur.cy + my * cur.k;
        setView({ cx: wx - mx * nk, cy: wy - my * nk, k: nk });
        return;
      }
      if (pointersRef.current.size === 1 && movedRef.current) {
        const prev = pointersRef.current.get(ev.pointerId)!;
        const dx = ev.clientX - prev.x;
        const dy = ev.clientY - prev.y;
        const cur = viewRef.current;
        setView({ cx: cur.cx - dx * cur.k, cy: cur.cy - dy * cur.k, k: cur.k });
      }
    };
    const up = (ev: PointerEvent) => {
      pointersRef.current.delete(ev.pointerId);
      if (pointersRef.current.size < 2) pinchRef.current = null;
      if (pointersRef.current.size === 0) {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  const zoomBy = (f: number) => {
    const cur = viewRef.current;
    flyTo(cur.cx, cur.cy, clampK(cur.k * f));
  };

  const k = view.k;
  const vbW = size.w * k;
  const vbH = size.h * k;
  // 表示範囲外の駅・路線は描画しない(全国データ対応の軽量化)
  const vx0 = view.cx - vbW / 2 - 80;
  const vx1 = view.cx + vbW / 2 + 80;
  const vy0 = view.cy - vbH / 2 - 80;
  const vy1 = view.cy + vbH / 2 + 80;
  const inView = (x: number, y: number) => x >= vx0 && x <= vx1 && y >= vy0 && y <= vy1;
  const candidates = s.pending && s.pending.kind === "station" ? s.pending.options.map((o) => o.id) : null;
  const candKey = candidates ? candidates.join(",") : "";

  const onStationClick = (id: number) => {
    if (movedRef.current) return;
    if (candidates && candidates.includes(id)) {
      game.answer(id);
      return;
    }
    setSelected(id);
  };

  // 駅の点は「いる駅・移動で行ける駅」だけ描くので、何もない所をタップしたら一番近い駅を選ぶ
  const onMapClick = (ev: React.MouseEvent) => {
    if (movedRef.current) return;
    const rect = boxRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cur = viewRef.current;
    const wx = cur.cx + (ev.clientX - rect.left - rect.width / 2) * cur.k;
    const wy = cur.cy + (ev.clientY - rect.top - rect.height / 2) * cur.k;
    const lim = 22 * cur.k;
    let best = -1;
    let bd = Infinity;
    for (const st of ST) {
      if (!inView(st.x, st.y)) continue;
      const d = Math.hypot(st.x - wx, st.y - wy);
      if (d < bd) {
        bd = d;
        best = st.id;
      }
    }
    if (best >= 0 && bd <= lim) onStationClick(best);
  };

  const weatherKey = s.weather.join("");
  const land = useMemo(() => {
    const w = weatherKey.split("").map(Number);
    // 実際の地図(県別ポリゴン)を描画。海は背景の水色。
    const clipDefs = PREFS.map((pf) => (
      <clipPath id={`cp-${pf.id}`} key={pf.id}>
        {LAND_POLYS.filter((l) => l.pref === pf.id).flatMap((l) => l.polys.map((poly, i) => <path key={i} d={polyPath(poly)} />))}
      </clipPath>
    ));
    const base = LAND_POLYS.map((l) => (
      <g key={l.pref} fill="#ecead9" stroke="#c6bfa2" strokeWidth={1.4} strokeLinejoin="round">
        {l.polys.map((poly, i) => (
          <path key={i} d={polyPath(poly)} />
        ))}
      </g>
    ));
    // 天候ティントは関東7都県のみ
    const fills = PREFS.map((pf, i) => {
      const polys = LAND_POLYS.filter((l) => l.pref === pf.id).flatMap((l) => l.polys);
      if (!polys.length) return null;
      return (
        <g key={pf.id} fill={WEATHER_TINT[w[i]]} opacity={0.55} pointerEvents="none">
          {polys.map((poly, j) => (
            <path key={j} d={polyPath(poly)} />
          ))}
        </g>
      );
    });
    const rain = PREFS.map((pf, i) =>
      w[i] >= 2 ? (
        <rect
          key={pf.id}
          x={-100}
          y={-100}
          width={WORLD.w + 200}
          height={WORLD.h + 200}
          clipPath={`url(#cp-${pf.id})`}
          fill={w[i] === 4 ? "url(#snow)" : w[i] === 3 ? "url(#rain3)" : "url(#rain2)"}
        />
      ) : null,
    );
    return { clipDefs, base, fills, rain };
  }, [weatherKey]);

  const suspKey = s.suspensions.map((x) => `${x.line}${x.pref}`).join(",");
  const viewKey = `${view.cx.toFixed(1)},${view.cy.toFixed(1)},${k},${size.w},${size.h}`;
  const edges = useMemo(() => {
    const far = k > 2.5; // 日本全体が見えるくらいまで引いた状態
    const mid = k > 1.2;
    const edgeEls = EDGES.filter((e) => {
      let mnx = Infinity, mxx = -Infinity, mny = Infinity, mxy = -Infinity;
      for (const p of e.pts) { if (p[0] < mnx) mnx = p[0]; if (p[0] > mxx) mxx = p[0]; if (p[1] < mny) mny = p[1]; if (p[1] > mxy) mxy = p[1]; }
      if (!(mxx >= vx0 && mnx <= vx1 && mxy >= vy0 && mny <= vy1)) return false;
      // 画面上でほぼ点にしかならない短い線は描かない
      if (edgeLen(e) / k < (far ? 0.9 : mid ? 0.9 : 0.4)) return false;
      // ズームアウト時は主要路線(駅数の多い路線)だけ残す
      if (far && !e.lines.some((l) => !LN[l].transfer && LN[l].stations.length >= 40)) return false;
      return true;
    }).map((e, idx) => {
      const d = e.pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
      const real = e.lines.filter((l) => !LN[l].transfer);
      const suspended = real.length > 0 && real.every((l) => game.blocked(l, e.a, e.b));
      if (real.length === 0) {
        return (
          <path key={idx} d={d} fill="none" stroke="#6b7280" strokeWidth={2} strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
        );
      }
      if (mid) {
        // 引いた状態では路線を1本の線だけで描く(要素数を大幅に減らす)
        const l = real[0];
        return (
          <path key={idx} d={d} fill="none" stroke={LN[l].color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        );
      }
      const widths = [5, 3, 1.6];
      return (
        <g key={idx}>
          <path d={d} fill="none" stroke="#ffffff" strokeOpacity={0.75} strokeWidth={widths[0] + 3} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          {real.slice(0, 3).map((l, j) => (
            <path key={l} d={d} fill="none" stroke={LN[l].color} strokeWidth={widths[j]} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          ))}
          {real.some((l) => LN[l].underground) && (
            <path d={d} fill="none" stroke="#ffffff" strokeWidth={1.3} strokeDasharray="3 5" vectorEffect="non-scaling-stroke" />
          )}
          {suspended && (
            <path d={d} fill="none" stroke="#ff1f1f" strokeWidth={8} strokeOpacity={0.6} strokeDasharray="6 6" vectorEffect="non-scaling-stroke" />
          )}
        </g>
      );
    });

    return edgeEls;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suspKey, viewKey]);

  // 所有駅や駒の位置が変わった時だけ駅レイヤーを作り直す(毎tickの再生成を避けて軽くする)
  const ownerSig = useMemo(() => {
    let h = 0;
    for (const o of s.owner) h = (h * 31 + o) | 0;
    return h;
  }, [v]); // eslint-disable-line react-hooks/exhaustive-deps
  const posKey = s.players.map((p) => p.pos).join(",");

  const layers = useMemo(() => {
    const cand = new Set(candKey ? candKey.split(",").map(Number) : []);
    const prefLabels = PREFS.filter((pf) => inView(...PREF_CENTER[pf.id])).map((pf) => {
      const ii = PREFS.indexOf(pf);
      const [x, y] = PREF_CENTER[pf.id];
      return (
        <g key={pf.id} transform={`translate(${x} ${y}) scale(${k})`} pointerEvents="none">
          <text textAnchor="middle" fontSize={16} fontWeight={700} fill="#2b3a4d" opacity={0.5} y={-4}>
            {pf.name}
          </text>
          <text textAnchor="middle" fontSize={13} fontWeight={700} fill={s.weather[ii] >= 2 ? "#1f3b6b" : "#6b5a2b"} opacity={0.6} y={12}>
            {WEATHER_NAMES[s.weather[ii]]}
          </text>
        </g>
      );
    });

    const suspMarks = s.suspensions.flatMap((sp) =>
      EDGES.filter(
        (e) => e.lines.includes(sp.line) && (ST[e.a].pref === sp.pref || ST[e.b].pref === sp.pref) && e.lines.filter((l) => !LN[l].transfer).every((l) => game.blocked(l, e.a, e.b)),
      ).map((e, i) => {
        const mid = e.pts[Math.floor(e.pts.length / 2)];
        return (
          <g key={`${sp.line}-${sp.pref}-${i}`} transform={`translate(${mid[0]} ${mid[1]}) scale(${k})`} pointerEvents="none">
            <rect x={-26} y={-8} width={52} height={16} rx={3} fill="#c81e1e" />
            <text textAnchor="middle" y={4} fontSize={10} fontWeight={700} fill="#fff">
              見合わせ
            </text>
          </g>
        );
      }),
    );

    // 駅と名前
    // 遠くから見ている時は「いる駅・移動で行ける駅」だけにして軽くし、
    // 近くまで寄った時はその範囲の駅をきちんと表示する
    const occupied = new Set<string>();
    const playerPos = new Set(s.players.map((p) => p.pos));
    const mustShow = (id: number) => cand.has(id) || playerPos.has(id) || id === selected;
    const closeUp = k <= 0.9; // 画面に収まる範囲が狭いとき(寄っているとき)
    const MAX_ST = 260; // 一度に描く駅の上限(超えた分は後回し)
    const inViewSt = ST.filter((st) => inView(st.x, st.y));
    const must = inViewSt.filter((st) => mustShow(st.id));
    let order = must;
    if (closeUp) {
      const rest = inViewSt
        .filter((st) => !mustShow(st.id))
        .map((st) => ({ st, d: Math.hypot(st.x - view.cx, st.y - view.cy) }))
        .sort((a, b) => a.d - b.d)
        .map((x) => x.st);
      order = [...must, ...rest.slice(0, Math.max(0, MAX_ST - must.length))];
    }
    // 名前は寄っている時だけ、重ならないように間引いて出す
    const labelSet = new Set<number>();
    for (const st of order) {
      const important = mustShow(st.id);
      if (!important && k > 0.5) continue;
      const bx = Math.floor(st.x / (58 * k));
      const by = Math.floor(st.y / (15 * k));
      const wide = st.name.length >= 5 ? 1 : 0;
      const keys = [`${bx},${by}`, ...(wide ? [`${bx + 1},${by}`] : [])];
      if (!important && keys.some((kk) => occupied.has(kk))) continue;
      keys.forEach((kk) => occupied.add(kk));
      labelSet.add(st.id);
    }

    const stations = order.map((st) => {
      const owner = s.owner[st.id];
      const hub = st.lines.filter((l) => !LN[l].transfer).length >= 2;
      const r = hub ? 6.5 : 5;
      const col = owner >= 0 ? s.players[owner].color : "#ffffff";
      const isCand = cand.has(st.id);
      return (
        <g key={st.id} transform={`translate(${st.x} ${st.y}) scale(${k})`}>
          {owner >= 0 && <circle r={r + 4.5} fill={col} opacity={0.4} />}
          <circle r={r} fill={col} stroke={TYPE_INFO[st.type].color} strokeWidth={2.6} />
          {st.type === "tourism" && st.airport && <circle r={2} fill="#fff" />}
          {isCand && <circle r={13} fill="none" stroke="#ff7a00" strokeWidth={3} className="pulse-ring" />}
          {labelSet.has(st.id) && (
            <text
              y={-10}
              textAnchor="middle"
              fontSize={11}
              fontWeight={600}
              fill="#111827"
              stroke="#ffffff"
              strokeWidth={3}
              paintOrder="stroke"
              strokeLinejoin="round"
              pointerEvents="none"
            >
              {st.name}
            </text>
          )}
          <circle
            r={11}
            fill="transparent"
            style={{ cursor: "pointer" }}
            onClick={(e) => {
              e.stopPropagation();
              onStationClick(st.id);
            }}
          />
        </g>
      );
    });

    return { prefLabels, suspMarks, stations };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerSig, posKey, k, candKey, viewKey, selected]);

  // プレイヤー駒
  const tokens = (() => {
    const groups = new Map<number, number[]>();
    s.players.forEach((p) => groups.set(p.pos, [...(groups.get(p.pos) ?? []), p.id]));
    const list = [...s.players].sort((a, b) => (a.id === s.current ? 1 : 0) - (b.id === s.current ? 1 : 0));
    return list.map((p) => {
      const st = ST[p.pos];
      const g = groups.get(p.pos)!;
      const idx = g.indexOf(p.id);
      const ox = (idx - (g.length - 1) / 2) * 13;
      const cur = p.id === s.current && s.phase === "playing";
      return (
        <g key={p.id} style={{ transform: `translate(${st.x}px, ${st.y}px)`, transition: "transform 0.28s ease" }} pointerEvents="none">
          <g transform={`scale(${k})`}>
            <g transform={`translate(${ox} -14)`}>
              {cur && <circle r={13} fill="none" stroke={p.color} strokeWidth={3} className="pulse-ring" />}
              <path d="M0 14 L-6 5 L6 5 Z" fill={p.color} stroke="#fff" strokeWidth={1.5} />
              <circle r={9} fill={p.color} stroke="#fff" strokeWidth={2.5} />
              <text textAnchor="middle" y={4} fontSize={11} fontWeight={800} fill={p.text}>
                {p.id + 1}
              </text>
            </g>
          </g>
        </g>
      );
    });
  })();

  const selSt = selected !== null ? ST[selected] : null;

  return (
    <div ref={boxRef} className="relative h-full w-full select-none overflow-hidden bg-sky-200" style={{ touchAction: "none" }}>
      <svg
        width={size.w}
        height={size.h}
        onClick={onMapClick}
        viewBox={`${view.cx - vbW / 2} ${view.cy - vbH / 2} ${vbW} ${vbH}`} onPointerDown={onPointerDown} className="block" style={{ cursor: "grab" }}>
        <defs>
          {land.clipDefs}
          <pattern id="rain2" width="46" height="62" patternUnits="userSpaceOnUse" patternTransform="rotate(14)">
            <line x1="8" y1="0" x2="8" y2="13" stroke="#4d6f9f" strokeWidth="1.5" opacity="0.65" />
            <line x1="31" y1="30" x2="31" y2="43" stroke="#4d6f9f" strokeWidth="1.5" opacity="0.65" />
            <animateTransform attributeName="patternTransform" type="translate" from="0 0" to="0 62" dur="0.7s" repeatCount="indefinite" additive="sum" />
          </pattern>
          <pattern id="rain3" width="26" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(18)">
            <line x1="5" y1="0" x2="5" y2="16" stroke="#243f6b" strokeWidth="1.8" opacity="0.8" />
            <line x1="18" y1="18" x2="18" y2="34" stroke="#243f6b" strokeWidth="1.8" opacity="0.8" />
            <animateTransform attributeName="patternTransform" type="translate" from="0 0" to="0 40" dur="0.4s" repeatCount="indefinite" additive="sum" />
          </pattern>
          <pattern id="snow" width="34" height="46" patternUnits="userSpaceOnUse">
            <circle cx="8" cy="10" r="2.2" fill="#ffffff" opacity="0.9" />
            <circle cx="24" cy="30" r="1.8" fill="#ffffff" opacity="0.85" />
            <circle cx="16" cy="40" r="1.4" fill="#ffffff" opacity="0.8" />
            <animateTransform attributeName="patternTransform" type="translate" from="0 0" to="3 46" dur="1.6s" repeatCount="indefinite" />
          </pattern>
        </defs>
        <rect x={-400} y={-400} width={WORLD.w + 800} height={WORLD.h + 800} fill="#b7d8e8" />
        {land.base}
        {land.fills}
        {land.rain}
        {layers.prefLabels}
        {edges}
        {layers.suspMarks}
        {layers.stations}
        {pins.map((id) => {
          const pin = ST[id];
          if (!inView(pin.x, pin.y)) return null;
          return (
            <g key={`pin-${id}`} transform={`translate(${pin.x} ${pin.y}) scale(${k})`} pointerEvents="none">
              <line x1={0} y1={2} x2={0} y2={-14} stroke="#dc2626" strokeWidth={2.6} strokeLinecap="round" />
              <circle cx={0} cy={-20} r={9} fill="#dc2626" stroke="#ffffff" strokeWidth={2.6} />
              <circle cx={0} cy={-20} r={3} fill="#ffffff" />
            </g>
          );
        })}
        {tokens}
      </svg>

      {/* 操作ボタン */}
      <div className="absolute right-3 top-3 flex flex-col gap-1.5">
        <button className="h-9 w-9 rounded-lg bg-white/90 text-lg font-bold shadow hover:bg-white" onClick={() => zoomBy(1 / 2.2)} aria-label="拡大">
          +
        </button>
        <button className="h-9 w-9 rounded-lg bg-white/90 text-lg font-bold shadow hover:bg-white" onClick={() => zoomBy(2.2)} aria-label="縮小">
          -
        </button>
        <button
          className="rounded-lg bg-white/90 px-2 py-2 text-xs font-bold shadow hover:bg-white"
          onClick={() => {
            // soloでは「あなた」の現在地へ(hotseatは手番の人)。ズームアウトしすぎていたら寄る
            const p = game.cfg.mode === "online" ? s.players[game.mySeat] : game.cfg.mode === "solo" ? s.players[0] : s.players[s.current];
            const st = ST[p.pos];
            const cur = viewRef.current;
            flyTo(st.x, st.y, Math.min(cur.k, 0.6));
          }}
        >
          現在地
        </button>
        <button
          className="rounded-lg bg-white/90 px-2 py-2 text-xs font-bold shadow hover:bg-white"
          onClick={() => {
            // 全体表示。ズームアウト中は主要駅のみ描画するので軽い
            flyTo(WORLD.w * 0.5, WORLD.h * 0.5, Math.max(WORLD.w / size.w, WORLD.h / size.h) * 1.02);
          }}
        >
          全体
        </button>
        {pins.length > 0 && (
          <button
            className="rounded-lg bg-rose-500 px-2 py-2 text-xs font-bold text-white shadow hover:bg-rose-400"
            onClick={() => {
              // ピン留めした駅がすべて入る位置・倍率へ
              let x0 = Infinity;
              let x1 = -Infinity;
              let y0 = Infinity;
              let y1 = -Infinity;
              for (const id of pins) {
                const pin = ST[id];
                x0 = Math.min(x0, pin.x);
                x1 = Math.max(x1, pin.x);
                y0 = Math.min(y0, pin.y);
                y1 = Math.max(y1, pin.y);
              }
              const pinK = clampK(Math.max((x1 - x0) / size.w, (y1 - y0) / size.h, 0.2) * 1.8);
              flyTo((x0 + x1) / 2, (y0 + y1) / 2, pinK);
            }}
          >
            📌 ピン{pins.length}
          </button>
        )}
      </div>

      {/* 凡例 */}
      <div className="pointer-events-none absolute bottom-2 left-2 hidden rounded-lg bg-white/85 px-2.5 py-2 text-[11px] leading-5 shadow sm:block">
        {Object.entries(TYPE_INFO).map(([key, t]) => (
          <div key={key} className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-full border-[3px] bg-white" style={{ borderColor: t.color }} />
            <span className="font-semibold">{t.name}</span>
          </div>
        ))}
        <div className="mt-0.5 flex items-center gap-1.5">
          <span className="inline-block h-0 w-4 border-t-2 border-dashed border-white" style={{ boxShadow: "0 0 0 2px #e85298" }} />
          <span>地下路線</span>
        </div>
      </div>

      {/* ピン留めした駅(タップで移動) */}
      {pins.length > 0 && (
        <div className="absolute bottom-2 right-2 z-10 w-36 rounded-lg bg-white/90 p-1.5 text-[11px] shadow">
          <div className="mb-1 flex items-center justify-between font-bold text-slate-600">
            <span>📌 ピン {pins.length}</span>
            <button className="text-slate-400 hover:text-rose-600" onClick={() => setPins([])}>
              全解除
            </button>
          </div>
          <div className="thin-scroll max-h-24 space-y-0.5 overflow-y-auto pr-0.5">
            {pins.map((id) => (
              <div key={id} className="flex items-center gap-1">
                <button className="flex-1 truncate text-left font-semibold text-slate-700 hover:underline" onClick={() => flyTo(ST[id].x, ST[id].y, Math.min(viewRef.current.k, 0.45))}>
                  {ST[id].name}
                </button>
                <button className="shrink-0 text-slate-400 hover:text-rose-600" onClick={() => togglePin(id)}>
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 駅情報 */}
      {selSt && (
        <div className="pop-in absolute left-3 top-3 w-64 rounded-xl bg-white/95 p-3 text-sm shadow-lg">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-base font-bold">{selSt.name}</div>
              <div className="text-xs text-slate-500">
                {PREFS[PREF_INDEX[selSt.pref]].name} / {ZONE_NAMES[selSt.zone]} / {WEATHER_NAMES[s.weather[PREF_INDEX[selSt.pref]]]}
                {selSt.underground ? " / 地下" : ""}
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <button className="text-xs text-slate-500 hover:text-slate-800" onClick={() => setSelected(null)}>
                閉じる
              </button>
              <button
                className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${pins.includes(selSt.id) ? "bg-rose-500 text-white" : "bg-slate-200 text-slate-700 hover:bg-slate-300"}`}
                onClick={() => togglePin(selSt.id)}
              >
                {pins.includes(selSt.id) ? "📌 ピン解除" : "📌 ピン留め"}
              </button>
            </div>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {selSt.lines
              .filter((l) => !LN[l].transfer)
              .map((l) => (
                <span key={l} className="rounded px-1.5 py-0.5 text-[11px] font-bold" style={{ background: LN[l].color, color: LN[l].text }}>
                  {LN[l].name}
                </span>
              ))}
          </div>
          <div className="mt-1.5 flex items-center gap-1.5 text-xs">
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: TYPE_INFO[selSt.type].color }} />
            <span className="font-semibold">{TYPE_INFO[selSt.type].name}</span>
            <span className="text-slate-500">{selSt.airport ? "空港駅" : TYPE_INFO[selSt.type].desc}</span>
          </div>
          <div className="mt-1 text-xs">
            {s.owner[selSt.id] >= 0 ? `現在の所有: ${s.players[s.owner[selSt.id]].name}(${s.players[s.owner[selSt.id]].colorName})` : "まだ誰も塗っていない"}
          </div>
          <div className="mt-1.5 max-h-24 overflow-y-auto border-t pt-1 text-[11px] text-slate-600 thin-scroll">
            {Array.from(new Map(ADJ[selSt.id].map((e) => [e.to, e])).values()).map((e) => (
              <div key={e.to}>
                {ST[e.to].name} ({e.km.toFixed(1)}km) {lineNamesOf(ADJ[selSt.id].filter((x) => x.to === e.to).map((x) => x.line))}
              </div>
            ))}
          </div>
        </div>
      )}

      {children}
    </div>
  );
}
