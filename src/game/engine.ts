import {
  ADJ,
  LN,
  PREFS,
  PREF_INDEX,
  ST,
  STATION_BY_NAME,
  TOURISM,
  kmBetween,
  type Pref,
} from "../data/stations";
import { CARD_IDS, FIGURE_IDS, ITEMS, MAX_ITEMS, type ItemId } from "./items";
import { TANAKA_IMAGE } from "../data/tanaka";
import { GUESTS, KONOMI_GUEST } from "../data/guests";
import { EVENTS } from "../data/events";

export type Weather = 0 | 1 | 2 | 3 | 4; // 0晴 1曇 2雨 3大雨 4雪
export const WEATHER_NAMES = ["晴れ", "曇り", "雨", "大雨", "雪"];

// 季節 (開始月). 1日=1周(全員が1手ずつ)で進むカレンダー
export const SEASONS = [
  { m: 3, name: "春" },
  { m: 6, name: "夏" },
  { m: 9, name: "秋" },
  { m: 12, name: "冬" },
] as const;
export function seasonOfMonth(m: number): string {
  if (m >= 3 && m <= 5) return "春";
  if (m >= 6 && m <= 8) return "夏";
  if (m >= 9 && m <= 11) return "秋";
  return "冬";
}
const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
export const START_YEAR = 2026;
export function dateOf(day: number, startMonth: number): Date {
  return new Date(START_YEAR, startMonth - 1, 1 + day);
}
export function fmtDate(day: number, startMonth: number): string {
  const d = dateOf(day, startMonth);
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日(${WEEKDAYS[d.getDay()]})`;
}

// 雪が降る地域(冬の北海道・東北・北陸・信越)
const SNOW_PREFS = new Set(["01", "02", "03", "04", "05", "06", "07", "15", "16", "17", "18", "20"]);
function snowAllowed(pref: Pref, month: number): boolean {
  return (month === 12 || month === 1 || month === 2) && SNOW_PREFS.has(pref);
}

// 月と地域に応じた天候サンプリング(実際の季節要素: 6月の梅雨は北海道を除く、冬の北国は雪、8-9月は台風)
export function sampleWeather(month: number, pref: Pref): Weather {
  const r = Math.random();
  if (month === 6 && pref !== "01") {
    // 梅雨: 北海道以外は雨が多い
    return (r < 0.1 ? 0 : r < 0.4 ? 1 : r < 0.8 ? 2 : 3) as Weather;
  }
  if (month === 8 || month === 9) {
    // 台風シーズン: 大雨が増える
    return (r < 0.3 ? 0 : r < 0.5 ? 1 : r < 0.75 ? 2 : 3) as Weather;
  }
  if (month === 12 || month === 1 || month === 2) {
    if (snowAllowed(pref, month)) {
      return (r < 0.15 ? 0 : r < 0.3 ? 1 : r < 0.55 ? 4 : r < 0.8 ? 2 : 3) as Weather;
    }
    return (r < 0.45 ? 0 : r < 0.75 ? 1 : r < 0.9 ? 2 : 3) as Weather;
  }
  if (month === 7) {
    // 真夏: 晴れが多い
    return (r < 0.55 ? 0 : r < 0.75 ? 1 : r < 0.9 ? 2 : 3) as Weather;
  }
  // 春(3-5月)・秋(10-11月)
  return (r < 0.45 ? 0 : r < 0.7 ? 1 : r < 0.9 ? 2 : 3) as Weather;
}

// 32人対戦まで対応できるよう、4色は固定 + 残りは黄金角で自動生成
const PLAYER_STYLES_BASE = [
  { colorName: "赤", color: "#e53935", text: "#ffffff" },
  { colorName: "青", color: "#1e88e5", text: "#ffffff" },
  { colorName: "緑", color: "#2e9e4a", text: "#ffffff" },
  { colorName: "黄", color: "#f9c80e", text: "#222222" },
];
export const PLAYER_STYLES: { colorName: string; color: string; text: string }[] = [
  ...PLAYER_STYLES_BASE,
  ...Array.from({ length: 28 }, (_, i) => {
    const hue = Math.round(((i + 4) * 137.508) % 360);
    return { colorName: `色${i + 5}`, color: `hsl(${hue}, 72%, 46%)`, text: "#ffffff" };
  }),
];

export interface Player {
  id: number;
  name: string;
  colorName: string;
  color: string;
  text: string;
  cpu: boolean;
  pos: number;
  prev: number;
  arrLine: number;
  money: number;
  stamina: number;
  items: ItemId[];
  remote?: boolean; // オンライン対戦で別端末から操作する人
  slow: boolean;
  skip: boolean;
  boost: number; // エナジードリンクなど: 残りターン数(サイコロ+n)
  boostPow?: number; // サイコロに足す数(未指定は+2)
  ride: boolean; // 新幹線乗車券使用中: このターンは新幹線(有料路線)に乗れる
  diceCount?: number; // グリーン車/急行券: このターンのサイコロの個数
  diceForce?: number; // 次に振るサイコロの目(占い師など)
  oki?: number; // 沖縄旅行券: 沖縄に滞在している残りターン数
  okiBack?: number; // 沖縄旅行から戻る駅
  guard?: number; // 守神カード: 自陣を塗り返されない残りターン数
}

export interface Suspension {
  line: number;
  pref: Pref;
  left: number;
}

export interface PromptOption {
  id: number;
  label: string;
  sub?: string;
}

export type Prompt =
  | { kind: "action"; pid: number }
  | { kind: "station"; pid: number; title: string; options: PromptOption[]; cancellable: boolean }
  | { kind: "player"; pid: number; title: string; options: PromptOption[]; cancellable: boolean }
  | { kind: "shop"; pid: number; title: string; stock: ItemId[] }
  | { kind: "chara"; pid: number; name: string; image: string; text: string; options: PromptOption[] }
  | { kind: "scene"; pid: number; title: string; emoji: string; text: string };

export type Act = { type: "roll" } | { type: "item"; id: ItemId };

export interface OnlineCfg {
  code: string;
  host: boolean;
  mySeat: number;
  names: string[]; // seat順のプレイヤー名
}

export interface GameConfig {
  mode: "solo" | "hotseat" | "online";
  cpuCount?: number; // solo時のCPU人数(1〜31)。未指定は3
  rounds: number;
  minutes: number;
  speed: number;
  startMonth?: number; // 開始する月(季節)。デフォルト6月(夏・梅雨)
  online?: OnlineCfg;
}

export interface GameState {
  v: number;
  phase: "playing" | "ended";
  round: number;
  maxRounds: number;
  current: number;
  owner: number[];
  players: Player[];
  weather: Weather[];
  suspensions: Suspension[];
  log: string[];
  pending: Prompt | null;
  pendingNonce?: string;
  sign: { key: number; station: number; line: number; pid: number } | null;
  dice: { values: number[]; rolling: boolean } | null;
  msg: string | null;
  moveLeft: number | null;
  focus: { id: number; n: number } | null;
  timeLeft: number | null;
  elapsed: number;
  timeUp: boolean;
  speed: number;
  windCount: number;
  day: number; // 0から始まる経過日数(1周=1日)
}

class Dead extends Error {}

interface NextOpt {
  to: number;
  line: number;
  lines: number[];
  km: number;
}

export const yen = (n: number) => `${Math.round(n).toLocaleString("ja-JP")}円`;
// 沖縄旅行券: 那覇空港へ飛び、3ターンだけ沖縄(ゆいレール)を巡る
export const OKI_PREF: Pref = "47";
export const NAHA_AIRPORT = STATION_BY_NAME.get("那覇空港") ?? -1;
export const OKI_TRIP_TURNS = 3;
const rint = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

export function lineNamesOf(lines: number[]): string {
  const real = lines.filter((l) => !LN[l].transfer);
  if (real.length === 0) return "乗換連絡";
  return real.map((l) => LN[l].name).join("・");
}

export class Game {
  s: GameState;
  cfg: GameConfig;
  onChange: (() => void) | null = null;
  private dead = false;
  private resolver: ((v: unknown) => void) | null = null;
  // オンライン対戦: ホスト側の通知先 / 参加者側の回答送信
  onlineHost?: {
    publish: (snapshot: unknown) => void;
    askRemote: (seat: number, prompt: Prompt, nonce: string) => Promise<unknown>;
  };
  onlineAnswer?: (nonce: string, payload: unknown) => void;
  private lastPublish = 0;
  private publishTimer: ReturnType<typeof setTimeout> | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private focusN = 0;
  private signN = 0;
  private lastWind = Date.now();

  constructor(cfg: GameConfig) {
    this.cfg = cfg;
    const cpuCount = Math.max(1, Math.min(31, cfg.cpuCount ?? 3));
    const onlineNames = cfg.online?.names ?? [];
    const nPlayers =
      cfg.mode === "online" ? Math.max(2, onlineNames.length) : cfg.mode === "hotseat" ? 4 : 1 + cpuCount; // CPU1〜CPU31まで選べる
    // スタート駅は全国の駅から完全ランダム(沖縄は本土の鉄道網と繋がっていないため除外)
    // 北海道を含む全47都道府県(沖縄以外)の駅が候補になる
    const startPool = ST.filter((x) => x.pref !== "47");
    for (let i = startPool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [startPool[i], startPool[j]] = [startPool[j], startPool[i]];
    }
    const starts: number[] = startPool.slice(0, nPlayers).map((x) => x.id);
    const players: Player[] = PLAYER_STYLES.slice(0, nPlayers).map((st, i) => ({
      id: i,
      name:
        cfg.mode === "online"
          ? i === 0
            ? onlineNames[0] || "ホスト"
            : onlineNames[i] || `プレイヤー${i + 1}`
          : cfg.mode === "hotseat"
            ? `プレイヤー${i + 1}`
            : i === 0
              ? "あなた"
              : `CPU${i}`,
      colorName: st.colorName,
      color: st.color,
      text: st.text,
      cpu: cfg.mode === "online" ? false : cfg.mode !== "hotseat" && i !== 0,
      remote: cfg.mode === "online" ? i !== 0 : false,
      pos: starts[i],
      prev: -1,
      arrLine:
        ST[starts[i]].lines.find((l) => !LN[l].transfer && !LN[l].paid) ??
        ST[starts[i]].lines.find((l) => !LN[l].transfer) ??
        ST[starts[i]].lines[0],
      money: 50000,
      stamina: 100,
      items: [],
      slow: false,
      skip: false,
      boost: 0,
      ride: false,
    }));
    const owner = new Array(ST.length).fill(-1);
    players.forEach((p) => (owner[p.pos] = p.id));
    const startMonth = cfg.startMonth ?? 6;
    const weather: Weather[] = PREFS.map((pf) => sampleWeather(startMonth, pf.id));
    this.s = {
      v: 0,
      phase: "playing",
      round: 1,
      maxRounds: cfg.rounds,
      current: 0,
      owner,
      players,
      weather,
      suspensions: [],
      log: ["ゲーム開始。各自の出発駅が塗られた。"],
      pending: null,
      sign: null,
      dice: null,
      msg: null,
      moveLeft: null,
      focus: { id: starts[0], n: 0 },
      timeLeft: cfg.minutes > 0 ? cfg.minutes * 60 : null,
      elapsed: 0,
      timeUp: false,
      speed: cfg.speed,
      windCount: 0,
      day: 0,
    };
  }

  // ---------- 基本ユーティリティ ----------
  emit() {
    this.s.v++;
    this.onChange?.();
    if (this.onlineHost) this.schedulePublish();
  }

  // 盤面の公開は最短500ms間隔にする(毎tick送らない)
  private schedulePublish() {
    if (this.publishTimer) return;
    const wait = Math.max(0, 500 - (Date.now() - this.lastPublish));
    this.publishTimer = setTimeout(() => {
      this.publishTimer = null;
      if (this.dead || !this.onlineHost) return;
      this.lastPublish = Date.now();
      try {
        this.onlineHost.publish(this.snapshot());
      } catch {
        /* 通信失敗は無視して次の機会に送る */
      }
    }, wait);
  }

  snapshot() {
    // 盤面の共有用データ(描画に必要な状態すべて)
    return {
      v: this.s.v,
      phase: this.s.phase,
      round: this.s.round,
      maxRounds: this.s.maxRounds,
      current: this.s.current,
      day: this.s.day,
      owner: this.s.owner,
      players: this.s.players,
      weather: this.s.weather,
      suspensions: this.s.suspensions,
      log: this.s.log,
      pending: this.s.pending,
      pendingNonce: this.s.pendingNonce,
      sign: this.s.sign,
      dice: this.s.dice,
      msg: this.s.msg,
      moveLeft: this.s.moveLeft,
      focus: this.s.focus,
      speed: this.s.speed,
      timeLeft: this.s.timeLeft,
      timeUp: this.s.timeUp,
      windCount: this.s.windCount,
    };
  }

  // 参加者側: ホストから受け取った盤面を反映する
  applySnapshot(snap: Record<string, unknown>) {
    if (!snap) return;
    this.s = { ...this.s, ...(snap as unknown as GameState) };
    this.onChange?.();
  }

  get mySeat() {
    return this.cfg.online?.mySeat ?? 0;
  }

  get isViewer() {
    return !!this.cfg.online && !this.cfg.online.host;
  }

  log(m: string) {
    this.s.log.unshift(m);
    if (this.s.log.length > 80) this.s.log.pop();
  }

  sleep(ms: number): Promise<void> {
    return new Promise((res, rej) => {
      setTimeout(() => (this.dead ? rej(new Dead()) : res()), ms / this.s.speed);
    });
  }

  async say(text: string, ms = 1400) {
    this.s.msg = text;
    this.log(text);
    this.emit();
    await this.sleep(ms);
    this.s.msg = null;
    this.emit();
  }

  ask<T>(p: Prompt): Promise<T> {
    this.s.pending = p;
    this.emit();
    if (this.onlineHost && this.s.players[p.pid]?.remote) {
      const nonce = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      this.s.pendingNonce = nonce;
      this.emit();
      return this.onlineHost.askRemote(p.pid, p, nonce).then((v) => {
        if (this.dead) throw new Dead();
        this.s.pending = null;
        this.s.pendingNonce = undefined;
        this.emit();
        return v as T;
      });
    }
    return new Promise<T>((res, rej) => {
      this.resolver = (v) => {
        if (this.dead) rej(new Dead());
        else res(v as T);
      };
    });
  }

  answer(v: unknown) {
    // オンラインの参加者: 自分の回答はホストへ送る
    if (this.cfg.online && !this.cfg.online.host) {
      const nonce = this.s.pendingNonce;
      if (nonce && this.onlineAnswer) this.onlineAnswer(nonce, v);
      this.s.pending = null;
      this.emit();
      return;
    }
    const r = this.resolver;
    this.resolver = null;
    this.s.pending = null;
    this.emit();
    r?.(v);
  }

  setSpeed(n: number) {
    this.s.speed = n;
    this.emit();
  }

  destroy() {
    this.dead = true;
    if (this.publishTimer) clearTimeout(this.publishTimer);
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    const r = this.resolver;
    this.resolver = null;
    r?.(null);
  }

  focus(id: number) {
    this.s.focus = { id, n: ++this.focusN };
  }

  count(pid: number): number {
    let c = 0;
    for (const o of this.s.owner) if (o === pid) c++;
    return c;
  }

  others(p: Player): Player[] {
    return this.s.players.filter((q) => q.id !== p.id);
  }

  paint(p: Player, id: number) {
    const cur = this.s.owner[id];
    // 守神カードを使っている人のマスは、踏まれても塗り替えられない
    if (cur >= 0 && cur !== p.id && (this.s.players[cur]?.guard ?? 0) > 0) return;
    this.s.owner[id] = p.id;
  }

  prefWeather(pref: Pref): Weather {
    return this.s.weather[PREF_INDEX[pref]];
  }

  currentMonth(): number {
    return dateOf(this.s.day, this.cfg.startMonth ?? 6).getMonth() + 1;
  }

  stationWeather(id: number): Weather {
    return this.prefWeather(ST[id].pref);
  }

  blocked(line: number, a: number, b: number): boolean {
    return this.s.suspensions.some(
      (sp) => sp.line === line && (ST[a].pref === sp.pref || ST[b].pref === sp.pref),
    );
  }

  nextOptions(pos: number, prev: number, allowPaid = false): NextOpt[] {
    const map = new Map<number, NextOpt>();
    for (const e of ADJ[pos]) {
      if (this.blocked(e.line, pos, e.to)) continue;
      // 新幹線などの有料路線は通常移動では乗れない(新幹線乗車券カードでのみ移動可)
      if (!LN[e.line].transfer && LN[e.line].paid && !allowPaid) continue;
      const ex = map.get(e.to);
      if (ex) {
        ex.lines.push(e.line);
        if (LN[ex.line].transfer && !LN[e.line].transfer) ex.line = e.line;
      } else map.set(e.to, { to: e.to, line: e.line, lines: [e.line], km: e.km });
    }
    const all = [...map.values()];
    const filtered = all.filter((o) => o.to !== prev);
    return filtered.length ? filtered : all;
  }

  // 周辺2km以内の別駅へは「1マス消費」で乗り換え(徒歩移動)できる
  transferHops(p: Player, exclude: Set<number>): { to: number; km: number }[] {
    const res: { to: number; km: number }[] = [];
    for (const st of ST) {
      if (st.id === p.pos || st.id === p.prev || exclude.has(st.id)) continue;
      const d = kmBetween(p.pos, st.id);
      if (d > 2) continue;
      res.push({ to: st.id, km: d });
    }
    return res.sort((a, b) => a.km - b.km).slice(0, 8);
  }

  bfs(from: number): number[] {
    const dist = new Array(ST.length).fill(-1);
    dist[from] = 0;
    const q = [from];
    for (let i = 0; i < q.length; i++) {
      const a = q[i];
      for (const e of ADJ[a]) {
        if (dist[e.to] < 0) {
          dist[e.to] = dist[a] + 1;
          q.push(e.to);
        }
      }
    }
    return dist;
  }

  defaultLine(id: number): number {
    const ls = ST[id].lines;
    return ls.find((l) => !LN[l].transfer && !LN[l].paid) ?? ls.find((l) => !LN[l].transfer) ?? ls[0];
  }

  // ---------- 進行 ----------
  async run() {
    try {
      this.timer = setInterval(() => {
        if (this.s.phase !== "playing") return;
        this.s.elapsed++;
        if (this.s.timeLeft !== null) {
          this.s.timeLeft = Math.max(0, this.s.timeLeft - 1);
          if (this.s.timeLeft === 0 && !this.s.timeUp) {
            this.s.timeUp = true;
            this.log("制限時間が終了した。この手番の終了後に集計する。");
          }
        }
        this.emit();
      }, 1000);
      await this.sleep(600);
      for (;;) {
        const p = this.s.players[this.s.current];
        await this.turn(p);
        this.emit();
        if (this.s.timeUp) break;
        this.s.current = (this.s.current + 1) % this.s.players.length;
        if (this.s.current === 0) {
          await this.endRound();
          this.s.day++; // 1周(全員が1手ずつ)=1日
          this.emit();
          if (this.s.round > this.s.maxRounds) break;
        }
      }
      this.finish();
    } catch (e) {
      if (!(e instanceof Dead)) throw e;
    }
  }

  finish() {
    this.s.phase = "ended";
    this.s.msg = null;
    this.s.sign = null;
    this.s.dice = null;
    this.s.moveLeft = null;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.log("ゲーム終了。");
    this.emit();
  }

  async endRound() {
    this.s.suspensions = this.s.suspensions
      .map((x) => ({ ...x, left: x.left - 1 }))
      .filter((x) => x.left > 0);
    this.windStep();
    this.s.round++;
    this.emit();
    if (this.s.round <= this.s.maxRounds) {
      await this.say(`第${this.s.round}ラウンド開始（${fmtDate(this.s.day, this.cfg.startMonth ?? 6)}）。偏西風で雲が東へ移動した。`, 1400);
    }
  }

  windStep() {
    const w = this.s.weather;
    const month = this.currentMonth();
    const nw: Weather[] = new Array(w.length) as Weather[];
    nw[0] = sampleWeather(month, PREFS[0].id);
    for (let i = 1; i < w.length; i++) {
      let v: number = w[i - 1];
      const q = Math.random();
      if (q < 0.2) v = Math.max(0, v - 1);
      else if (q > 0.9) v = Math.min(4, v + 1);
      // 季節に合わない天候(雪など)は補正する
      if (v === 4 && !snowAllowed(PREFS[i].id, month)) v = 3;
      if (Math.random() < 0.25) v = sampleWeather(month, PREFS[i].id); // 季節の天候を取り入れる
      if (v === 4 && !snowAllowed(PREFS[i].id, month)) v = 3;
      nw[i] = v as Weather;
    }
    this.s.weather = nw;
    this.s.windCount++;
    this.lastWind = Date.now();
    this.log("偏西風の影響で、天候が西から東へ移動した。");
    PREFS.forEach((pf, i) => {
      if (nw[i] !== 3 || Math.random() > 0.45) return;
      // 沖縄旅行中の人がいる間は、その県の路線を止めない(島から出られなくなるため)
      if (this.s.players.some((pl) => pl.oki !== undefined && ST[pl.pos].pref === pf.id)) return;
      const cands: { line: number; w: number }[] = [];
      for (const l of LN) {
        if (l.underground || l.transfer || l.paid) continue; // 新幹線は運休しない
        if (this.s.suspensions.some((x) => x.line === l.id && x.pref === pf.id)) continue;
        if (!l.stations.some((sid) => ST[sid].pref === pf.id)) continue;
        cands.push({ line: l.id, w: l.exposed ? 4 : 1 });
      }
      if (!cands.length) return;
      let acc = Math.random() * cands.reduce((a, c) => a + c.w, 0);
      let ch = cands[0];
      for (const c of cands) {
        acc -= c.w;
        if (acc <= 0) {
          ch = c;
          break;
        }
      }
      this.s.suspensions.push({ line: ch.line, pref: pf.id, left: 2 });
      this.log(`${pf.name}の大雨のため、${LN[ch.line].name}が運転見合わせとなった。`);
    });
  }

  async turn(p: Player) {
    const s = this.s;
    s.current = p.id;
    s.dice = null;
    if (Date.now() - this.lastWind > 75000) {
      this.windStep();
    }
    this.focus(p.pos);
    this.emit();
    await this.say(`${p.name}(${p.colorName})の手番`, 800);
    if (p.skip) {
      p.skip = false;
      p.stamina = Math.max(p.stamina, 40);
      await this.say(`${p.name}は体力が尽きたため休養した。体力が40まで回復した。`, 1500);
      return;
    }
    let guard = 0;
    for (;;) {
      guard++;
      let act: Act;
      if (p.cpu) {
        await this.sleep(500);
        act = guard > 10 ? { type: "roll" } : this.cpuAction(p);
      } else {
        act = (await this.ask<Act | null>({ kind: "action", pid: p.id })) ?? { type: "roll" };
      }
      if (act.type === "roll") break;
      const res = await this.useItem(p, act.id);
      if (res === "end") {
        await this.afterTurn(p);
        return;
      }
    }
    await this.rollAndMove(p);
    await this.afterTurn(p);
  }

  async rollAndMove(p: Player) {
    const s = this.s;
    const n = Math.max(1, Math.min(3, p.diceCount ?? 1)); // グリーン車=2個 / 急行=3個
    p.diceCount = undefined;
    const force = p.diceForce;
    p.diceForce = undefined;
    const rollOne = () => force ?? rint(1, 6);
    for (let k = 0; k < 8; k++) {
      s.dice = { values: Array.from({ length: n }, () => rollOne()), rolling: true };
      this.emit();
      await this.sleep(70);
    }
    const values = Array.from({ length: n }, () => rollOne());
    let total = values.reduce((a, b) => a + b, 0);
    s.dice = { values, rolling: false };
    this.emit();
    await this.sleep(500);
    const notes: string[] = [];
    if (p.slow) {
      total = Math.ceil(total / 2);
      p.slow = false;
      notes.push("移動力低下で半分");
    }
    if (p.boost > 0) {
      const add = p.boostPow ?? 2;
      total += add;
      notes.push(`移動力アップで+${add}`);
    }
    const here = ST[p.pos];
    if (this.stationWeather(p.pos) >= 3 && !here.underground && total > 6) {
      total = 6;
      notes.push(`${WEATHER_NAMES[this.stationWeather(p.pos)]}で移動制限(最大6)`);
    }
    this.log(`${p.name}のサイコロ: ${values.join("+")} = ${values.reduce((a, b) => a + b, 0)}${notes.length ? "(" + notes.join("、") + ")" : ""}`);
    s.msg = `${total}駅進む${notes.length ? "(" + notes.join("、") + ")" : ""}`;
    this.emit();
    await this.sleep(700);
    s.msg = null;
    await this.walk(p, total);
    s.dice = null;
    s.moveLeft = null;
    this.emit();
    await this.arrive(p);
  }

  async walk(p: Player, total: number) {
    const s = this.s;
    let left = total;
    p.prev = -1;
    s.moveLeft = left;
    this.emit();
    // いちいち1駅ずつアニメーションせず、経路を決めてから一気にワープする
    const path: number[] = [];
    let hops = 0;
    while (left > 0) {
      const opts = this.nextOptions(p.pos, p.prev, p.ride);
      // 周辺2km以内の駅への徒歩乗り換え(残り1マスを消費)
      const nearby = this.transferHops(p, new Set(opts.map((o) => o.to)));
      if (opts.length === 0 && nearby.length === 0) {
        const any = ADJ[p.pos].some(
          (e) => !this.blocked(e.line, p.pos, e.to) && (LN[e.line].transfer || !LN[e.line].paid),
        );
        await this.say(
          any ? "新幹線などの有料路線は新幹線乗車券がないと乗れない。" : "運転見合わせのため、これ以上進めない。",
          1600,
        );
        break;
      }
      let next = -1;
      let viaHop = false;
      if (p.cpu || opts.length === 0) {
        // CPUは路線の続きを優先し、行き止まりの時だけ乗り換える
        if (opts.length === 1) next = opts[0].to;
        else if (opts.length > 1) next = this.cpuPickNext(p, opts).to;
        else {
          next = nearby[0].to;
          viaHop = true;
        }
      } else if (opts.length + nearby.length === 1) {
        next = opts.length ? opts[0].to : nearby[0].to;
        viaHop = opts.length === 0;
      } else {
        // 路線の続き(通常の1マス)と、周辺2km以内の駅への乗り換え(1マス)を並べて選ばせる
        const pickId = await this.ask<number | null>({
          kind: "station",
          pid: p.id,
          title: `進む駅を選んでください(残り${left}駅)`,
          options: [
            ...opts.map((o) => ({
              id: o.to,
              label: ST[o.to].name,
              sub: `${lineNamesOf(o.lines)} ${o.km.toFixed(1)}km`,
            })),
            ...nearby.map((h) => ({
              id: -1 - h.to,
              label: `🚶 乗り換え: ${ST[h.to].name}`,
              sub: `周辺${h.km.toFixed(1)}km 徒歩(1コマ消費)`,
            })),
          ],
          cancellable: false,
        });
        if (pickId !== null && pickId < 0) {
          next = -1 - pickId;
          viaHop = true;
        } else {
          next = opts.find((o) => o.to === pickId)?.to ?? opts[0].to;
        }
      }
      p.prev = p.pos;
      p.pos = next;
      if (viaHop) {
        p.arrLine = this.defaultLine(next);
        hops++;
      } else {
        const chosen = opts.find((o) => o.to === next)!;
        p.arrLine = chosen.lines.includes(p.arrLine) && !LN[p.arrLine].transfer && !LN[p.arrLine].paid ? p.arrLine : chosen.line;
      }
      path.push(next);
      left--;
      s.moveLeft = left;
    }
    // 通過した駅をまとめて塗って、最後の駅まで一気にワープ
    for (const id of path) this.paint(p, id);
    s.moveLeft = null;
    if (path.length)
      this.log(
        `${p.name}は${path.length}駅進んで${ST[p.pos].name}へワープした。${hops ? `(うち${hops}回は周辺駅へ徒歩乗り換え)` : ""}`,
      );
    this.focus(p.pos);
    this.emit();
    await this.sleep(400);
  }

  async showSign(p: Player, withEffect: boolean) {
    const s = this.s;
    s.sign = { key: ++this.signN, station: p.pos, line: p.arrLine, pid: p.id };
    this.emit();
    await this.sleep(s.speed >= 2 ? 900 : 1500);
    s.sign = null;
    this.emit();
    if (withEffect) await this.stationEffect(p);
  }

  async arrive(p: Player) {
    await this.showSign(p, true);
  }

  async afterTurn(p: Player) {
    const s = this.s;
    s.dice = null;
    s.moveLeft = null;
    const w = this.stationWeather(p.pos);
    if (!ST[p.pos].underground && w >= 2) {
      const loss = w >= 3 ? 5 : 2;
      p.stamina = Math.max(0, p.stamina - loss);
      this.log(`${p.name}は${WEATHER_NAMES[w]}の中で体力が${loss}減った。`);
    }
    if (p.stamina <= 0) {
      p.skip = true;
      this.log(`${p.name}の体力が尽きた。次の手番は休養となる。`);
    }
    if (p.boost > 0) p.boost--;
    // 守神カード: 守りが切れるまでの残りターン
    if (p.guard && p.guard > 0) p.guard--;
    p.ride = false; // 新幹線乗車券の効力はそのターン限り
    // 沖縄旅行: 3ターン過ぎたら元の駅へ帰る
    if (p.oki !== undefined) {
      p.oki -= 1;
      if (p.oki <= 0) await this.okiReturn(p);
    }
    this.emit();
    await this.sleep(300);
  }

  // 沖縄旅行の終わり: 旅行券を使った駅へ戻る
  async okiReturn(p: Player) {
    const back = p.okiBack;
    p.oki = undefined;
    p.okiBack = undefined;
    if (back === undefined || back < 0 || ST[p.pos].pref !== OKI_PREF) {
      await this.say(`${p.name}は沖縄旅行を終えた。`, 1400);
      return;
    }
    p.prev = -1;
    p.pos = back;
    p.arrLine = this.defaultLine(back);
    this.focus(back);
    this.emit();
    await this.sleep(500);
    await this.say(`${p.name}は${OKI_TRIP_TURNS}ターンの沖縄旅行を終えて、${ST[back].name}へ帰ってきた。`, 1900);
    await this.showSign(p, false);
  }

  // ---------- 駅の効果 ----------
  changeStamina(p: Player, d: number) {
    p.stamina = Math.max(0, Math.min(100, p.stamina + d));
  }

  giveItem(p: Player, id: ItemId): boolean {
    if (p.items.length >= MAX_ITEMS) return false;
    p.items.push(id);
    return true;
  }

  figureCount(p: Player): number {
    return p.items.filter((i) => ITEMS[i].kind === "figure").length;
  }

  async stationEffect(p: Player) {
    const st = ST[p.pos];
    const nm = p.name;
    const base = st.name.replace(/（[^）]*）$/, "");
    // 沖縄旅行中は、沖縄の駅ならではの過ごし方になる
    if (p.oki !== undefined && st.pref === OKI_PREF) {
      await this.okinawaStation(p);
      return;
    }
    switch (st.type) {
      case "labor": {
        const tbl = {
          core: { m: 20000, s: 15, label: "都心" },
          suburb: { m: 14000, s: 8, label: "郊外" },
          remote: { m: 30000, s: 20, label: "遠隔地" },
        }[st.zone];
        if (p.stamina < tbl.s) {
          await this.say(`${nm}は体力が足りず、${st.name}で働けなかった。`);
        } else {
          p.money += tbl.m;
          this.changeStamina(p, -tbl.s);
          await this.say(`${nm}は${st.name}(${tbl.label})で働いた。給料${yen(tbl.m)}を得て、体力が${tbl.s}減った。`);
        }
        break;
      }
      case "item":
        await this.shop(p, st.stock, `${st.name}駅のカード売場`);
        break;
      case "tourism": {
        const t = TOURISM[base];
        if (t) {
          const pay = Math.min(p.money, -t.money);
          if (t.money < 0) p.money -= pay;
          this.changeStamina(p, t.stamina);
          await this.say(
            `${nm}は${st.name}で${t.desc}。体力+${t.stamina}${t.money < 0 ? `、${yen(pay)}を支払った` : ""}。`,
          );
        } else {
          // 全国の観光駅(定義なし)は一律: 観光して体力回復
          this.changeStamina(p, 12);
          await this.say(`${nm}は${st.name}を観光した。体力+12。`);
        }
        if (base === "浅草") {
          if (p.items.length < MAX_ITEMS && !p.items.includes("raiokoshi")) {
            this.giveItem(p, "raiokoshi");
            await this.say(`${nm}は浅草の名物、雷おこしを1個もらった。`);
          }
          await this.shop(p, ["raiokoshi"], "浅草の限定品売場");
        } else if (base === "秋葉原") {
          await this.shop(p, FIGURE_IDS, "秋葉原のフィギュア売場");
        }
        break;
      }
      case "unmanned":
        p.slow = true;
        await this.say(`${nm}は無人駅${st.name}で足止めされた。次の移動力が半分になる。`);
        break;
      case "event":
        // イベント駅はすべて同じ扱い(0.5%で田中現三郎)
        if (Math.random() < 0.005) await this.tanakaEvent(p);
        else await this.eventAt(p);
        break;
      case "guest":
        await this.guestAt(p);
        break;
    }
  }

  // 沖縄旅行中の駅: 旅先ではお金がたくさん入り、イベント駅では限定ショップが開く
  async okinawaStation(p: Player) {
    const st = ST[p.pos];
    const nm = p.name;
    const bonus = 50000; // 沖縄の駅はどこでも臨時収入が大きい
    p.money += bonus;
    this.changeStamina(p, 8);
    await this.say(
      `${nm}は沖縄の${st.name}を満喫した。旅先の臨時収入${yen(bonus)}、体力+8！`,
      1700,
    );
  }

  // イベント駅: ノベルゲーム風の全画面シーンで出来事を見せる
  async eventAt(p: Player) {
    const st = ST[p.pos];
    const nm = p.name;
    const base = st.name.replace(/（[^）]*）$/, "");
    // ごく一部の駅は土地柄の特別な出来事
    if (base === "泉岳寺") {
      this.changeStamina(p, 15);
      const pay = Math.min(p.money, 2000);
      p.money -= pay;
      await this.scene("義士祭", "🗡️", `${nm}は泉岳寺の義士祭に参加した。\n体が温まり、体力+15。賽銭として${yen(pay)}を納めた。`);
      return;
    }
    if (base === "中野") {
      const n = this.figureCount(p);
      if (n > 0) {
        const gain = n * 30000;
        p.items = p.items.filter((i) => ITEMS[i].kind !== "figure");
        p.money += gain;
        await this.scene("フィギュア買取", "🧸", `${nm}は中野の買取店にフィギュア${n}個を持ち込んだ。\n店員が目の色を変えて、${yen(gain)}で即決。`);
      } else {
        const pay = Math.min(p.money, 2000);
        p.money -= pay;
        this.changeStamina(p, 5);
        await this.scene("中野の街を歩く", "🏙️", `${nm}は中野をぶらぶら歩いた。\nフィギュアは持っていなかったので、収穫は体力+5だけ。${yen(pay)}を使った。`);
      }
      return;
    }
    if (base === "池袋") {
      const n = this.figureCount(p);
      if (n >= 3) {
        p.money += 100000;
        await this.scene("コレクター大会", "🏆", `${nm}は池袋のコレクター大会で優勝した！\n賞金${yen(100000)}を手に、会場は拍手に包まれた。`);
      } else if (n > 0) {
        p.money += n * 8000;
        await this.scene("コレクター大会", "🎖️", `${nm}は池袋のコレクター大会に参加した。\nフィギュア${n}個を出品して、参加賞${yen(n * 8000)}。`);
      } else {
        this.changeStamina(p, -3);
        await this.scene("コレクター大会", "💧", `${nm}は池袋のコレクター大会を覗いたが、出品できる物がなかった。\n足が疲れて体力-3。`);
      }
      return;
    }
    const ev = pick(EVENTS);
    const eff = ev.effect;
    let result = "";
    if (eff.kind === "money") {
      const m = Math.round(rint(eff.min, eff.max) / 100) * 100;
      p.money += m;
      result = `${yen(m)}を得た。`;
    } else if (eff.kind === "moneyLoss") {
      const m = Math.min(p.money, Math.round(rint(eff.min, eff.max) / 100) * 100);
      p.money -= m;
      result = `${yen(m)}を失った。`;
    } else if (eff.kind === "stamina") {
      const d = rint(eff.min, eff.max);
      this.changeStamina(p, d);
      result = d >= 0 ? `体力+${d}。` : `体力${d}。`;
    } else if (eff.kind === "slow") {
      p.slow = true;
      result = "次の移動力が半分になる。";
    } else if (eff.kind === "lottery") {
      if (Math.random() < eff.chance) {
        p.money += eff.prize;
        result = `なんと当選！ ${yen(eff.prize)}を手にした。`;
      } else {
        result = "残念、はずれだった。";
      }
    } else if (eff.kind === "card") {
      const id = pick(CARD_IDS.filter((c) => c !== "airport" && c !== "rukei"));
      if (this.giveItem(p, id)) result = `${ITEMS[id].name}を手に入れた。`;
      else result = "カードを拾ったが、持ち物がいっぱいで諦めた。";
    } else {
      result = "何事もなく、次の列車が来た。";
    }
    const text = pick(ev.texts).replace(/\{nm\}/g, nm);
    await this.scene(ev.title, ev.emoji, `${text}\n${result}`);
  }

  // ノベルゲーム風の全画面シーン(CPUの手番や高速時は自動で流す)
  async scene(title: string, emoji: string, text: string) {
    this.log(text.replace(/\n/g, " "));
    if (this.s.players[this.s.current]?.cpu || this.s.speed >= 8) {
      this.s.msg = `【${title}】${text.split("\n")[0]}`;
      this.emit();
      await this.sleep(1100);
      this.s.msg = null;
      this.emit();
      return;
    }
    await this.ask<null>({ kind: "scene", pid: this.s.current, title, emoji, text });
  }

  async tanakaEvent(p: Player) {
    const nm = p.name;
    await this.say("ホームのベンチに……白い猫が座っていた！", 1400);
    const choice = p.cpu
      ? pick([1, 2])
      : await this.ask<number>({
          kind: "chara",
          pid: p.id,
          name: "田中現三郎",
          image: TANAKA_IMAGE,
          text: `「にゃーん！${nm}、よう来たのう。わしは田中現三郎じゃ。ほしいもんを一つ選ぶがええぞ」`,
          options: [
            { id: 1, label: "最強アイテムがほしい", sub: "ランダム100駅ゲットカード(使用するとランダムな100駅を獲得)" },
            { id: 2, label: "現金がほしい", sub: "1,000,000円 をもらう" },
          ],
        });
    if (choice === 1) {
      if (this.giveItem(p, "rand100")) {
        await this.say(`田中現三郎「ほれ、これが最強のカードじゃ！」${nm}はランダム100駅ゲットカードを手に入れた！`, 2400);
      } else {
        await this.say(`田中現三郎「ほれカードじゃ」……しかし${nm}は所持品がいっぱいで受け取れなかった。`, 2200);
      }
    } else {
      p.money += 1000000;
      await this.say(`田中現三郎「現金か、現実主義じゃのう！」${nm}は${yen(1000000)}を受け取った！`, 2400);
    }
  }

  // ゲスト駅: ランダムなゲストキャラが現れてプレゼントをくれる(キャラクター画像つきモーダルで表示)
  async guestAt(p: Player) {
    const nm = p.name;
    const st = ST[p.pos];
    // ゲスト駅でも0.5%でイベントキャラ「田中現三郎」に会える
    if (Math.random() < 0.005) {
      await this.tanakaEvent(p);
      return;
    }
    // 地方限定キャラは該当県のゲスト駅でだけ登場する
    const pool = GUESTS.filter((x) => !x.prefs || x.prefs.includes(st.pref as string));
    if (KONOMI_GUEST.prefs!.includes(st.pref as string)) pool.push(KONOMI_GUEST);
    if (!pool.length) pool.push(...GUESTS);
    const g = pick(pool);
    await this.say(`${nm}は${st.name}駅で「${g.name}」に会った。`, 1400);
    if (g.special === "konomi") {
      await this.konomiEvent(p);
      return;
    }
    // そのキャラに頼めること(選択肢はキャラごとに違う)を選ばせる
    const opts = g.options;
    const pickIdx = p.cpu
      ? rint(0, opts.length - 1)
      : await this.ask<number>({
          kind: "chara",
          pid: p.id,
          name: g.name,
          image: g.image,
          text: g.line,
          options: opts.map((o, i) => ({ id: i, label: o.label, sub: o.sub })),
        });
    const opt = opts[pickIdx] ?? opts[0];
    const eff = opt.effect;
    switch (eff.kind) {
      case "money": {
        const m = Math.round(rint(eff.min, eff.max) / 100) * 100;
        p.money += m;
        await this.say(`${g.name}から${yen(m)}をもらった！`, 1800);
        break;
      }
      case "stamina": {
        const d = rint(eff.min, eff.max);
        this.changeStamina(p, d);
        await this.say(`${g.name}「${opt.label}」……${nm}は体力+${d}。`, 1800);
        break;
      }
      case "item": {
        if (this.giveItem(p, eff.id)) await this.say(`${g.name}から${ITEMS[eff.id].name}をもらった！`, 1800);
        else await this.say(`${g.name}から${ITEMS[eff.id].name}をもらったが、所持品がいっぱいだった。`, 1800);
        break;
      }
      case "card": {
        const id = pick(CARD_IDS.filter((c) => c !== "airport"));
        if (this.giveItem(p, id)) await this.say(`${g.name}から${ITEMS[id].name}をもらった！`, 1800);
        else await this.say(`${g.name}からカードをもらったが、所持品がいっぱいだった。`, 1800);
        break;
      }
      case "boost": {
        p.boost = eff.turns;
        p.boostPow = eff.power;
        await this.say(
          `${g.name}「${opt.label}」……${nm}は${eff.turns}ターンの間、サイコロ+${eff.power}になった！`,
          1900,
        );
        break;
      }
      case "dice": {
        p.diceCount = eff.power;
        await this.say(`${g.name}「${opt.label}」……次に振るサイコロは${eff.power}個になった！`, 1900);
        break;
      }
      case "paintNear": {
        const cands = ST.filter((s2) => this.s.owner[s2.id] !== p.id && s2.id !== p.pos && kmBetween(p.pos, s2.id) <= 15)
          .sort((a, b) => kmBetween(p.pos, a.id) - kmBetween(p.pos, b.id))
          .slice(0, eff.count);
        if (!cands.length) {
          await this.say(`${g.name}「近くに空いてる駅がないね」……何ももらえなかった。`, 1700);
          break;
        }
        for (const s2 of cands) this.paint(p, s2.id);
        await this.say(
          `${g.name}と${opt.label}……${cands.map((x) => ST[x.id].name).join("・")}を獲得した！`,
          1900,
        );
        this.focus(cands[0].id);
        this.emit();
        break;
      }
      case "sell": {
        const best = p.items
          .map((id, i) => ({ id, i }))
          .filter((x) => ITEMS[x.id].price > 0)
          .sort((a, b) => ITEMS[b.id].price - ITEMS[a.id].price)[0];
        if (!best) {
          await this.say(`${g.name}「買い取れる物がないねえ」`, 1600);
          break;
        }
        const price = ITEMS[best.id].price;
        p.items.splice(best.i, 1);
        p.money += price;
        await this.say(`${g.name}に${ITEMS[best.id].name}を${yen(price)}で買い取ってもらった！`, 1900);
        break;
      }
      case "fixedDice": {
        p.diceForce = eff.value;
        await this.say(`${g.name}「今日はいい日だよ」……次に振るサイコロの目は${eff.value}になった！`, 1900);
        break;
      }
      case "lottery": {
        if (p.money < eff.cost) {
          await this.say(`${g.name}「${yen(eff.cost)}いるよ」……${nm}は買えなかった。`, 1600);
          break;
        }
        p.money -= eff.cost;
        if (Math.random() < eff.chance) {
          p.money += eff.prize;
          await this.say(`${g.name}「おめでとう！」……宝くじが当たって${yen(eff.prize)}を手にした！`, 2000);
        } else {
          await this.say(`${g.name}「残念だったねえ」……宝くじははずれた。`, 1600);
        }
        break;
      }
      case "paintRandom": {
        const pool = ST.filter((s2) => this.s.owner[s2.id] !== p.id && s2.id !== p.pos);
        const got: number[] = [];
        for (let i = 0; i < eff.count && pool.length; i++) {
          const k = Math.floor(Math.random() * pool.length);
          const id = pool.splice(k, 1)[0].id;
          this.paint(p, id);
          got.push(id);
        }
        if (!got.length) {
          await this.say(`${g.name}「ごめんね、登録できる駅がなかった」`, 1600);
          break;
        }
        await this.say(
          `${g.name}が遠くの駅をスキャン……${got.map((id) => ST[id].name).join("・")}を獲得した！`,
          1900,
        );
        this.focus(got[0]);
        this.emit();
        break;
      }
      case "warpNear": {
        let dest = -1;
        let best = Infinity;
        for (const s2 of ST) {
          if (s2.type !== eff.target || s2.id === p.pos) continue;
          const d = kmBetween(p.pos, s2.id);
          if (d < best) {
            best = d;
            dest = s2.id;
          }
        }
        if (dest < 0) {
          await this.say(`${g.name}「いい場所、見つからなかったよ」`, 1600);
          break;
        }
        p.prev = -1;
        p.pos = dest;
        p.arrLine = this.defaultLine(dest);
        this.paint(p, dest);
        this.focus(dest);
        this.emit();
        await this.sleep(500);
        await this.say(`${g.name}に連れられて${ST[dest].name}へやってきた！`, 1700);
        await this.arrive(p);
        break;
      }
      case "warpRandom": {
        let dest = p.pos;
        while (dest === p.pos) dest = Math.floor(Math.random() * ST.length);
        p.prev = -1;
        p.pos = dest;
        p.arrLine = this.defaultLine(dest);
        this.paint(p, dest);
        this.focus(dest);
        this.emit();
        await this.say(`${g.name}を追いかけていたら……${ST[dest].name}まで来てしまった！`, 1900);
        await this.showSign(p, false);
        break;
      }
      case "buyFor": {
        if (p.money < eff.price) {
          await this.say(`${g.name}「${yen(eff.price)}だよ」……${nm}はお金が足りず買えなかった。`, 1700);
        } else if (p.items.length >= MAX_ITEMS) {
          await this.say(`${g.name}「持ち物がいっぱいだね」……買えなかった。`, 1700);
        } else {
          p.money -= eff.price;
          this.giveItem(p, eff.id);
          await this.say(`${g.name}から${ITEMS[eff.id].name}を${yen(eff.price)}で買った！(定価${yen(ITEMS[eff.id].price)})`, 1900);
        }
        break;
      }
      case "rest": {
        this.changeStamina(p, eff.stamina);
        p.skip = true;
        await this.say(
          `${g.name}と日向ぼっこして体力+${eff.stamina}。そのまま眠ってしまい、次の手番は休み。`,
          1900,
        );
        break;
      }
      default:
        await this.say(`${g.name}は満足そうに去っていった。`, 1500);
    }
  }

  // 地方限定キャラ「山田コノミ」: 近くのアイテムマスへ連れて行く or 牛乳瓶を1本くれる
  async konomiEvent(p: Player) {
    const nm = p.name;
    // 冬(12〜2月)はホットコーヒーを持ってきてくれる
    const month = this.currentMonth();
    const winter = month === 12 || month === 1 || month === 2;
    const opts = [
      { id: 1, label: "近くのアイテム駅に連れて行って", sub: "最寄りのアイテム駅へ連れて行ってもらい、その駅を獲得" },
      ...(winter
        ? [{ id: 2, label: "ホットコーヒーをもらう", sub: "冬限定。使用すると体力+25" }]
        : []),
      { id: 3, label: "牛乳瓶を1本もらう", sub: "使用すると体力+20" },
    ];
    const choice = p.cpu
      ? pick(opts).id
      : await this.ask<number>({
          kind: "chara",
          pid: p.id,
          name: "山田コノミ",
          image: KONOMI_GUEST.image,
          text: winter
            ? "「寒いねえ。ホットコーヒー、飲む？\nそれとも……おいしいとこ、連れてってあげよっか」"
            : `${KONOMI_GUEST.line}\n${nm}、どっちがいい？`,
          options: opts,
        });
    if (choice === 2 && winter) {
      if (this.giveItem(p, "coffee")) {
        await this.say(`山田コノミ「はい、ホットコーヒー。手が温まるよ」${nm}はホットコーヒーをもらった！`, 2000);
      } else {
        p.money += 700;
        await this.say(`山田コノミ「手がふさがってるね。じゃあ現金で」${nm}は${yen(700)}をもらった。`, 2000);
      }
      return;
    }
    if (choice === 3) {
      if (this.giveItem(p, "milk")) {
        await this.say(`山田コノミ「はい、牛乳瓶。北の牛乳は濃いんだよ」${nm}は牛乳瓶を1本もらった！`, 2000);
      } else {
        p.money += 800;
        await this.say(`山田コノミ「あれ、手がふさがってるね。じゃあ同じ値段で現金でいい？」${nm}は${yen(800)}をもらった。`, 2000);
      }
      return;
    }
    // 最寄りのアイテム駅を探して連れて行く
    let dest = -1;
    let best = Infinity;
    for (const s2 of ST) {
      if (s2.type !== "item" || s2.id === p.pos) continue;
      const d = kmBetween(p.pos, s2.id);
      if (d < best) {
        best = d;
        dest = s2.id;
      }
    }
    if (dest < 0) {
      if (this.giveItem(p, "milk")) await this.say(`山田コノミ「ごめん、近くにいいとこないわ」${nm}は牛乳瓶を1本もらった！`, 2000);
      return;
    }
    await this.say(`山田コノミ「${ST[dest].name}ならいいもの売ってるよ。行こ！」`, 1400);
    p.prev = -1;
    p.pos = dest;
    p.arrLine = this.defaultLine(dest);
    this.paint(p, dest);
    this.focus(dest);
    this.emit();
    await this.sleep(600);
    await this.say(`${nm}は山田コノミに連れられて${ST[dest].name}へやってきた！`, 1600);
    await this.arrive(p);
  }

  // ---------- 買い物 ----------
  async shop(p: Player, stock: ItemId[], title: string) {
    // 店頭在庫はこの来店限り。買った物は棚から消える(同じ物を連続で買い込めない)
    const list = [...stock];
    if (p.cpu) {
      let bought = 0;
      while (bought < 2) {
        const id = this.cpuBuy(p, list);
        if (!id) break;
        p.money -= ITEMS[id].price;
        p.items.push(id);
        list.splice(list.indexOf(id), 1);
        bought++;
        await this.say(`${p.name}は${ITEMS[id].name}を購入した。`, 900);
      }
      return;
    }
    for (;;) {
      const id = await this.ask<ItemId | null>({ kind: "shop", pid: p.id, title, stock: list });
      if (!id) break;
      const def = ITEMS[id];
      if (p.money < def.price || p.items.length >= MAX_ITEMS) continue;
      p.money -= def.price;
      p.items.push(id);
      list.splice(list.indexOf(id), 1);
      this.log(`${p.name}は${def.name}を${yen(def.price)}で購入した。`);
      this.emit();
    }
  }

  cpuBuy(p: Player, stock: ItemId[]): ItemId | null {
    if (p.items.length >= MAX_ITEMS) return null;
    const prio: ItemId[] = ["raiokoshi", "onigiri", "pan", "energy", "mamorigami", "okinawa", "shinkansen", "swapcard", "express", "green", "zouzei", "okane", "rukei", "tsukin", "social", "randomwarp", "taxi", "supertaxi", "airport", "fig1", "fig2", "fig3"];
    for (const id of prio) {
      if (!stock.includes(id)) continue;
      const def = ITEMS[id];
      if (def.kind === "figure" && (p.money < 40000 || Math.random() > 0.3 || this.figureCount(p) >= 3)) continue;
      if (def.kind === "heal" && p.stamina > 85) continue;
      if (def.kind === "boost" && p.boost > 0) continue;
      if (def.kind === "guard" && (p.guard ?? 0) > 0) continue;
      if (def.kind === "trip" && p.oki !== undefined) continue;
      if (p.items.filter((i) => i === id).length >= 2) continue;
      if (p.money - def.price < 12000) continue;
      if (Math.random() < 0.7) return id;
    }
    return null;
  }

  // ---------- アイテム使用 ----------
  warpTargets(p: Player, id: ItemId): number[] {
    const res: number[] = [];
    for (const st of ST) {
      if (st.id === p.pos) continue;
      const d = kmBetween(p.pos, st.id);
      if (id === "tsukin" && st.type === "labor" && d <= 15) res.push(st.id);
      else if (id === "taxi" && d <= 5) res.push(st.id);
      else if (id === "supertaxi" && d <= 30) res.push(st.id);
      else if (id === "airport" && st.airport) res.push(st.id);
    }
    return res.sort((a, b) => kmBetween(p.pos, a) - kmBetween(p.pos, b));
  }

  consume(p: Player, id: ItemId) {
    const i = p.items.indexOf(id);
    if (i >= 0) p.items.splice(i, 1);
  }

  async chooseStation(p: Player, title: string, ids: number[]): Promise<number | null> {
    if (p.cpu) {
      if (!ids.length) return null;
      return pick(ids);
    }
    return this.ask<number | null>({
      kind: "station",
      pid: p.id,
      title,
      options: ids.map((i) => ({
        id: i,
        label: ST[i].name,
        sub: `${kmBetween(p.pos, i).toFixed(1)}km ${ST[i].pref === "K" ? "東京都" : PREFS[PREF_INDEX[ST[i].pref]].name}`,
      })),
      cancellable: true,
    });
  }

  async choosePlayer(p: Player, title: string): Promise<number | null> {
    const others = this.others(p);
    if (p.cpu) return null;
    return this.ask<number | null>({
      kind: "player",
      pid: p.id,
      title,
      options: others.map((q) => ({ id: q.id, label: `${q.name}(${q.colorName})`, sub: `${this.count(q.id)}駅 / ${yen(q.money)}` })),
      cancellable: true,
    });
  }

  async useItem(p: Player, id: ItemId): Promise<"end" | "none" | "used"> {
    const def = ITEMS[id];
    const nm = p.name;
    if (!p.items.includes(id)) return "none";
    switch (def.kind) {
      case "heal":
        this.consume(p, id);
        this.changeStamina(p, def.power ?? 10);
        await this.say(`${nm}は${def.name}を食べた。体力+${def.power ?? 10}。`);
        return "used";
      case "dice":
        this.consume(p, id);
        p.diceCount = def.power ?? 2;
        await this.say(`${nm}は${def.name}を使った。このターンのサイコロは${p.diceCount}個！`, 1600);
        return "used";
      case "boost":
        this.consume(p, id);
        p.boost = 3;
        p.boostPow = 2;
        await this.say(`${nm}は${def.name}を飲んだ。3ターンの間サイコロ+2！`);
        return "used";
      case "guard":
        this.consume(p, id);
        // 使用したターンも数えて減るので+1しておく(実質2ターン分の守り)
        p.guard = (def.power ?? 2) + 1;
        await this.say(`${nm}は${def.name}を貼った。${def.power ?? 2}ターンの間、自陣のマスを踏まれても塗り替えられない！`, 1800);
        return "used";
      case "trip": {
        // 沖縄旅行券: 那覇空港へワープして、そこから3ターンだけ沖縄で過ごす
        if (NAHA_AIRPORT < 0) return "none";
        this.consume(p, id);
        p.okiBack = p.pos;
        p.oki = OKI_TRIP_TURNS;
        await this.say(`${nm}は${def.name}を使った！ 那覇空港へ飛び、${OKI_TRIP_TURNS}ターンの沖縄旅行が始まった！`, 2000);
        p.prev = -1;
        p.pos = NAHA_AIRPORT;
        p.arrLine = this.defaultLine(NAHA_AIRPORT);
        this.paint(p, NAHA_AIRPORT);
        this.focus(NAHA_AIRPORT);
        this.emit();
        await this.sleep(600);
        await this.arrive(p);
        return "end";
      }
      case "ride":
        this.consume(p, id);
        p.ride = true;
        await this.say(`${nm}は${def.name}を使い、新幹線に乗車した！このターンの移動で新幹線に乗れる。`, 1600);
        return "used";
      case "figure":
        return "none";
      case "gain": {
        this.consume(p, id);
        const ids = ST.map((x) => x.id);
        for (let i = ids.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [ids[i], ids[j]] = [ids[j], ids[i]];
        }
        const n = Math.min(100, ids.length);
        for (let i = 0; i < n; i++) this.paint(p, ids[i]);
        await this.say(`${nm}は${def.name}を使用した！なんとランダムな${n}駅を獲得した！`, 2400);
        return "used";
      }
      case "warp": {
        // ワープカードは行き先を選ばず、ランダムな駅へ飛ぶ
        if (id === "randomwarp") {
          this.consume(p, id);
          let dest = p.pos;
          while (dest === p.pos) dest = Math.floor(Math.random() * ST.length);
          await this.say(`${nm}は${def.name}を使った！ 行き先は……${ST[dest].name}だ！`, 1600);
          p.prev = -1;
          p.pos = dest;
          p.arrLine = this.defaultLine(dest);
          this.paint(p, dest);
          this.focus(dest);
          this.emit();
          await this.sleep(500);
          await this.arrive(p);
          return "end";
        }
        const targets = this.warpTargets(p, id);
        if (!targets.length) {
          await this.say("移動できる駅が範囲内にない。", 1200);
          return "none";
        }
        const title =
          id === "tsukin"
            ? "半径15km以内の労働駅から移動先を選択"
            : id === "taxi"
              ? "半径5km以内の駅から移動先を選択"
              : id === "supertaxi"
                ? "半径30km以内の駅から移動先を選択"
                : "移動先の空港駅を選択";
        const dest = await this.chooseStation(p, title, targets);
        if (dest === null) return "none";
        this.consume(p, id);
        await this.say(`${nm}は${def.name}を使用し、${ST[dest].name}へ移動した。`, 900);
        p.prev = -1;
        p.pos = dest;
        p.arrLine = this.defaultLine(dest);
        this.paint(p, dest);
        this.focus(dest);
        this.emit();
        await this.sleep(500);
        await this.arrive(p);
        return "end";
      }
      case "attack":
        return this.attackItem(p, id);
    }
  }

  async attackItem(p: Player, id: ItemId): Promise<"none" | "used"> {
    const def = ITEMS[id];
    const nm = p.name;
    if (id === "swapcard") {
      // 交換カード: 相手と現在地・所有駅をまるごと入れ替える
      let target: number | null;
      if (p.cpu) target = this.cpuTarget(p, id);
      else target = await this.choosePlayer(p, `${def.name}の対象を選択`);
      if (target === null) return "none";
      const t = this.s.players[target];
      this.consume(p, id);
      for (let i = 0; i < this.s.owner.length; i++) {
        if (this.s.owner[i] === p.id) this.s.owner[i] = t.id;
        else if (this.s.owner[i] === t.id) this.s.owner[i] = p.id;
      }
      const myPos = p.pos;
      p.pos = t.pos;
      t.pos = myPos;
      p.prev = -1;
      t.prev = -1;
      p.arrLine = this.defaultLine(p.pos);
      t.arrLine = this.defaultLine(t.pos);
      this.focus(p.pos);
      this.emit();
      await this.say(`${nm}は${def.name}を使った！ ${t.name}と現在地と所有駅をすべて入れ替えた！`, 2400);
      return "used";
    }
    if (id === "rukei" || id === "okane") {
      let target: number | null;
      if (p.cpu) target = this.cpuTarget(p, id);
      else target = await this.choosePlayer(p, `${def.name}の対象を選択`);
      if (target === null) return "none";
      const t = this.s.players[target];
      this.consume(p, id);
      if (id === "okane") {
        const amt = Math.min(t.money, Math.max(5000, Math.floor(t.money * 0.3)));
        t.money -= amt;
        p.money += amt;
        await this.say(`${nm}はお金くれカードを使用し、${t.name}から${yen(amt)}を奪った。`);
      } else {
        let dest = rint(0, ST.length - 1);
        if (dest === t.pos) dest = (dest + 1) % ST.length;
        await this.say(`${nm}は流罪カードを使用した。${t.name}は${ST[dest].name}へ飛ばされた。`, 1000);
        t.pos = dest;
        t.prev = -1;
        t.arrLine = this.defaultLine(dest);
        this.paint(t, dest);
        this.focus(dest);
        this.emit();
        await this.sleep(400);
        await this.showSign(t, false);
        this.focus(p.pos);
      }
      return "used";
    }
    if (id === "social") {
      this.consume(p, id);
      const dist = this.bfs(p.pos);
      for (const q of this.others(p)) {
        q.prev = -1;
        for (let i = 0; i < 5; i++) {
          const cands = ADJ[q.pos].map((e) => e.to).filter((t) => dist[t] > dist[q.pos]);
          if (!cands.length) break;
          q.pos = pick(cands);
        }
      }
      await this.say(`${nm}はソーシャルディスタンスカードを使用した。他の全員が遠ざけられた。`);
      return "used";
    }
    // zouzei
    this.consume(p, id);
    let total = 0;
    const detail: string[] = [];
    for (const q of this.others(p)) {
      const tax = Math.min(q.money, this.count(q.id) * 300);
      q.money -= tax;
      total += tax;
      detail.push(`${q.colorName}${yen(tax)}`);
    }
    p.money += total;
    await this.say(`${nm}は増税カードを使用した。合計${yen(total)}を徴収した(${detail.join("、")})。`, 1800);
    return "used";
  }

  // ---------- CPU思考 ----------
  cpuTarget(p: Player, id: ItemId): number | null {
    const others = this.others(p);
    if (id === "okane") {
      const rich = [...others].sort((a, b) => b.money - a.money)[0];
      return rich.money > 15000 ? rich.id : null;
    }
    const lead = [...others].sort((a, b) => this.count(b.id) - this.count(a.id))[0];
    return lead.id;
  }

  cpuAction(p: Player): Act {
    const has = (id: ItemId) => p.items.includes(id);
    const others = this.others(p);
    const mine = this.count(p.id);
    if (has("rand100")) return { type: "item", id: "rand100" };
    if (has("energy") && p.boost === 0) return { type: "item", id: "energy" };
    if (has("raiokoshi") && p.stamina < 60) return { type: "item", id: "raiokoshi" };
    if (has("milk") && p.stamina < 70) return { type: "item", id: "milk" };
    if (has("okane") && Math.random() < 0.6 && this.cpuTarget(p, "okane") !== null) return { type: "item", id: "okane" };
    if (has("zouzei") && Math.random() < 0.5) {
      const sum = others.reduce((a, q) => a + this.count(q.id), 0);
      if (sum > mine * 1.2) return { type: "item", id: "zouzei" };
    }
    if (has("rukei") && Math.random() < 0.5) {
      const lead = [...others].sort((a, b) => this.count(b.id) - this.count(a.id))[0];
      if (this.count(lead.id) >= mine) return { type: "item", id: "rukei" };
    }
    if (has("mamorigami") && (p.guard ?? 0) === 0 && mine >= 5 && Math.random() < 0.5) return { type: "item", id: "mamorigami" };
    if (has("okinawa") && p.oki === undefined && Math.random() < 0.35) return { type: "item", id: "okinawa" };
    if (has("swapcard") && Math.random() < 0.45) {
      const lead = [...others].sort((a, b) => this.count(b.id) - this.count(a.id))[0];
      if (this.count(lead.id) > mine) return { type: "item", id: "swapcard" };
    }
    if (has("express") && Math.random() < 0.5) return { type: "item", id: "express" };
    if (has("green") && Math.random() < 0.5) return { type: "item", id: "green" };
    if (has("randomwarp") && Math.random() < 0.2) return { type: "item", id: "randomwarp" };
    if (has("social") && Math.random() < 0.25) return { type: "item", id: "social" };
    if (has("tsukin") && p.money < 25000 && p.stamina > 45 && this.warpTargets(p, "tsukin").length) return { type: "item", id: "tsukin" };
    if (has("taxi") && Math.random() < 0.15 && this.warpTargets(p, "taxi").length) return { type: "item", id: "taxi" };
    if (has("supertaxi") && Math.random() < 0.15 && this.warpTargets(p, "supertaxi").length) return { type: "item", id: "supertaxi" };
    if (has("airport") && Math.random() < 0.1 && this.warpTargets(p, "airport").length) return { type: "item", id: "airport" };
    if (has("shinkansen") && Math.random() < 0.3) return { type: "item", id: "shinkansen" }; // 新幹線に乗って移動する
    return { type: "roll" };
  }

  cpuPickNext(p: Player, opts: NextOpt[]): NextOpt {
    let best = opts[0];
    let bs = -1e9;
    for (const o of opts) {
      let sc = Math.random() * 1.5;
      if (this.s.owner[o.to] !== p.id) sc += 3;
      for (const e of ADJ[o.to]) if (e.to !== p.pos && this.s.owner[e.to] !== p.id) sc += 0.6;
      const t = ST[o.to].type;
      if (t === "labor" && p.money < 20000) sc += 0.5;
      if (t === "unmanned") sc -= 0.5;
      if (sc > bs) {
        bs = sc;
        best = o;
      }
    }
    return best;
  }
}
