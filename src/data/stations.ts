import { RAW_LINES, RAW_LINKS } from "./lines";
import { CARD_IDS, type ItemId } from "../game/items";

export type Pref = "G" | "N" | "K" | "S" | "T" | "C" | "I";
export type StationType = "labor" | "item" | "tourism" | "unmanned" | "event" | "eventmasu";
export type Zone = "core" | "suburb" | "remote";

// 偏西風で雲が流れる順序 (西から東)
export const PREFS: { id: Pref; name: string }[] = [
  { id: "G", name: "群馬県" },
  { id: "N", name: "神奈川県" },
  { id: "K", name: "東京都" },
  { id: "S", name: "埼玉県" },
  { id: "T", name: "栃木県" },
  { id: "C", name: "千葉県" },
  { id: "I", name: "茨城県" },
];
export const PREF_INDEX: Record<Pref, number> = { G: 0, N: 1, K: 2, S: 3, T: 4, C: 5, I: 6 };

export interface Station {
  id: number;
  name: string;
  lat: number;
  lon: number;
  pref: Pref;
  x: number;
  y: number;
  lines: number[];
  zone: Zone;
  type: StationType;
  stock: ItemId[];
  airport: boolean;
  underground: boolean;
}

export interface LineDef {
  id: number;
  key: string;
  name: string;
  color: string;
  text: string;
  code: string;
  underground: boolean;
  exposed: boolean;
  transfer: boolean;
  paid: boolean; // 有料路線(新幹線など)。通常移動では乗れず、専用カードでのみ移動できる
  loop: boolean;
  nos?: Record<string, string>;
  stations: number[];
}

export interface AdjEdge {
  to: number;
  line: number;
  km: number;
}

export interface EdgeDef {
  a: number;
  b: number;
  lines: number[];
  km: number;
  pts: [number, number][];
}

const LON0 = 138.9;
const LAT0 = 36.88;
const UNIT = 12; // 1km = 12 単位
const COSLAT = Math.cos((36 * Math.PI) / 180);

export function project(lat: number, lon: number): [number, number] {
  return [(lon - LON0) * 111.2 * COSLAT * UNIT, (LAT0 - lat) * 111.2 * UNIT];
}

export function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export const WORLD = { w: (140.85 - LON0) * 111.2 * COSLAT * UNIT, h: (LAT0 - 34.85) * 111.2 * UNIT };

// ---- 乱数 ----
function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- 駅種別の固定割り当て ----
const FIXED: Record<string, StationType> = {
  西馬込: "labor",
  馬込: "event",
  中延: "labor",
  戸越: "event",
  五反田: "labor",
  高輪台: "item",
  泉岳寺: "event",
  三田: "labor",
  大門: "item",
  新橋: "labor",
  東銀座: "tourism",
  宝町: "labor",
  日本橋: "item",
  人形町: "event",
  東日本橋: "labor",
  浅草橋: "item",
  蔵前: "event",
  浅草: "tourism",
  本所吾妻橋: "event",
  押上: "tourism",
  中野: "event",
  池袋: "event",
  新宿: "labor",
  品川: "labor",
  横浜: "labor",
  大手町: "labor",
};

export const TOURISM: Record<string, { desc: string; stamina: number; money: number }> = {
  東銀座: { desc: "歌舞伎座で観劇する", stamina: 10, money: -3000 },
  浅草: { desc: "浅草寺に参拝する", stamina: 5, money: 0 },
  押上: { desc: "東京スカイツリーに登る", stamina: 8, money: -2000 },
  秋葉原: { desc: "電気街を散策する", stamina: 4, money: 0 },
  東京: { desc: "丸の内を散策する", stamina: 5, money: 0 },
  上野: { desc: "上野動物園を訪れる", stamina: 10, money: -1500 },
  渋谷: { desc: "ハチ公前で待ち合わせる", stamina: 6, money: 0 },
  原宿: { desc: "竹下通りで買い物をする", stamina: 8, money: -5000 },
  桜木町: { desc: "みなとみらいの観覧車に乗る", stamina: 10, money: -3000 },
  鎌倉: { desc: "鎌倉大仏を見学する", stamina: 12, money: -1000 },
  片瀬江ノ島: { desc: "江の島を散策する", stamina: 10, money: -2000 },
  小田原: { desc: "小田原城を見学する", stamina: 10, money: -1000 },
  京成成田: { desc: "成田山新勝寺に参拝する", stamina: 10, money: -500 },
  舞浜: { desc: "テーマパークで一日遊ぶ", stamina: 20, money: -8000 },
  水戸: { desc: "偕楽園を散策する", stamina: 12, money: -500 },
  宇都宮: { desc: "餃子を食べる", stamina: 15, money: -1500 },
  高崎: { desc: "だるま市を見学する", stamina: 10, money: -500 },
  高尾: { desc: "高尾山に登る", stamina: 15, money: 0 },
  奥多摩: { desc: "渓谷でゆっくり過ごす", stamina: 20, money: 0 },
  館山: { desc: "海水浴を楽しむ", stamina: 15, money: -500 },
  安房鴨川: { desc: "水族館を訪れる", stamina: 12, money: -2500 },
  つくば: { desc: "宇宙センターを見学する", stamina: 8, money: -1000 },
  大宮: { desc: "鉄道博物館を見学する", stamina: 10, money: -1500 },
  羽田空港第3ターミナル: { desc: "展望デッキから飛行機を眺める", stamina: 8, money: 0 },
  "羽田空港第1・第2ターミナル": { desc: "展望デッキから飛行機を眺める", stamina: 8, money: 0 },
  成田空港: { desc: "展望デッキから飛行機を眺める", stamina: 8, money: 0 },
  空港第2ビル: { desc: "展望デッキから飛行機を眺める", stamina: 8, money: 0 },
  横須賀中央: { desc: "軍港めぐりに参加する", stamina: 10, money: -1500 },
  吉祥寺: { desc: "井の頭公園を散歩する", stamina: 10, money: -1000 },
  箱根湯本: { desc: "温泉に入る", stamina: 20, money: -2500 },
  強羅: { desc: "彫刻の森美術館を訪れる", stamina: 10, money: -2000 },
  東武日光: { desc: "日光東照宮を参拝する", stamina: 12, money: -1500 },
  足利: { desc: "フラワーパークを見学する", stamina: 10, money: -1000 },
  勝浦: { desc: "朝市を見て回る", stamina: 8, money: -1000 },
};

// 実際に無人の駅のみを無人駅にする(有人駅を無人駅にしない)。出典: Wikipedia/鉄道情報サイトの無人駅一覧
// 乗換駅(複数路線)・都心駅は対象外
const UNMANNED = new Set([
  // 内房線
  "竹岡", "安房勝山", "那古船形", "九重", "千歳", "和田浦", "太海",
  // 外房線
  "東浪見", "三門", "浪花", "鵜原", "行川アイランド", "安房天津",
  // 両毛線
  "思川", "大平下", "岩舟", "富田", "あしかがフラワーパーク", "山前", "小俣",
  // 青梅線
  "二俣尾", "軍畑", "沢井", "川井", "古里", "鳩ノ巣", "白丸",
  // 八高線
  "東福生", "毛呂", "北藤岡", "群馬藤岡",
  // 五日市線
  "熊川", "武蔵引田", "武蔵増戸",
  // 相模線・茅ヶ崎線
  "門沢橋", "社家", "入谷（神奈川）", "相武台下", "下溝", "番田", "上溝", "宮山", "倉見",
  // 東武伊勢崎線
  "鷲宮", "花崎", "南羽生",
  // 横須賀線
  "衣笠",
  // 小田急線(終端部)
  "渋沢", "開成", "栢山", "富水", "螢田", "足柄",
  // 久留里線
  "祇園", "横田", "東清川", "馬来田", "下郡", "小櫃", "上総久保", "上総中野", "上総松丘", "上総亀山",
]);

const AIRPORTS = new Set([
  "羽田空港第3ターミナル",
  "羽田空港第1・第2ターミナル",
  "成田空港",
  "空港第2ビル",
]);

// ---- 構築 ----
export const ST: Station[] = [];
export const LN: LineDef[] = [];
export const ADJ: AdjEdge[][] = [];
export const EDGES: EdgeDef[] = [];
export const STATION_BY_NAME = new Map<string, number>();
const STATION_BY_GID = new Map<string, number>();
const edgeMap = new Map<string, EdgeDef>();

function defineStation(key: string, name: string, lat: number, lon: number, pref: Pref): number {
  const [x, y] = project(lat, lon);
  const id = ST.length;
  ST.push({
    id, name, lat, lon, pref, x, y,
    lines: [], zone: "suburb", type: "event", stock: [], airport: false, underground: false,
  });
  ADJ.push([]);
  if (!STATION_BY_NAME.has(name)) STATION_BY_NAME.set(name, id);
  if (key.startsWith("g") || key.startsWith("c")) STATION_BY_GID.set(key, id);
  return id;
}

function ensure(token: string): number {
  const parts = token.split(":");
  if (parts[0].startsWith("g") || parts[0].startsWith("c")) {
    // c<駅ID>:駅名:緯度:経度:県コード 形式 (参照時は c<ID> だけでもよい)
    if (parts.length >= 5) {
      const existing = STATION_BY_GID.get(parts[0]);
      if (existing !== undefined) return existing;
      return defineStation(parts[0], parts[1], parseFloat(parts[2]), parseFloat(parts[3]), parts[4] as Pref);
    }
    const id = STATION_BY_GID.get(parts[0]);
    if (id === undefined) throw new Error("未定義の駅ID: " + parts[0]);
    return id;
  }
  const name = parts[0];
  if (parts.length >= 4) {
    const existing = STATION_BY_NAME.get(name);
    if (existing !== undefined) return existing;
    return defineStation(name, name, parseFloat(parts[1]), parseFloat(parts[2]), parts[3] as Pref);
  }
  const id = STATION_BY_NAME.get(name);
  if (id === undefined) throw new Error("未定義の駅: " + name);
  return id;
}

function polyKm(pts: { lat: number; lon: number }[]): number {
  let sum = 0;
  for (let i = 1; i < pts.length; i++) {
    sum += haversine(pts[i - 1].lat, pts[i - 1].lon, pts[i].lat, pts[i].lon);
  }
  return sum;
}

function addEdge(lineId: number, a: number, b: number, via: { lat: number; lon: number }[]) {
  if (a === b) return;
  const key = a < b ? `${a}-${b}` : `${b}-${a}`;
  const existing = edgeMap.get(key);
  if (existing) {
    if (!existing.lines.includes(lineId)) {
      existing.lines.push(lineId);
      ADJ[a].push({ to: b, line: lineId, km: existing.km });
      ADJ[b].push({ to: a, line: lineId, km: existing.km });
    }
    return;
  }
  const A = ST[a];
  const B = ST[b];
  const pts = [{ lat: A.lat, lon: A.lon }, ...via, { lat: B.lat, lon: B.lon }];
  let km = polyKm(pts);
  // 中間点のない長い区間はゆるやかに曲げて表現する
  let world: [number, number][];
  if (via.length === 0 && km > 7) {
    const [x1, y1] = [A.x, A.y];
    const [x2, y2] = [B.x, B.y];
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const sign = hashStr(A.name + B.name) % 2 === 0 ? 1 : -1;
    const off = len * 0.1 * sign;
    const cx = mx + (-dy / len) * off;
    const cy = my + (dx / len) * off;
    world = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      world.push([
        (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * cx + t * t * x2,
        (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * cy + t * t * y2,
      ]);
    }
    km *= 1.08;
  } else {
    world = pts.map((p) => project(p.lat, p.lon));
  }
  km = Math.max(0.4, Math.round(km * 10) / 10);
  const def: EdgeDef = { a, b, lines: [lineId], km, pts: world };
  edgeMap.set(key, def);
  EDGES.push(def);
  ADJ[a].push({ to: b, line: lineId, km });
  ADJ[b].push({ to: a, line: lineId, km });
}

function buildLine(
  key: string,
  name: string,
  color: string,
  text: string,
  code: string,
  ug: boolean,
  exposed: boolean,
  transfer: boolean,
  loop: boolean,
  nos: Record<string, string> | undefined,
  tokens: string[],
) {
  const lineId = LN.length;
  const stations: number[] = [];
  const viaPending: { lat: number; lon: number }[] = [];
  const segs: { a: number; b: number; via: { lat: number; lon: number }[] }[] = [];
  for (const tk of tokens) {
    if (tk.startsWith("~")) {
      const [la, lo] = tk.slice(1).split(":").map(parseFloat);
      viaPending.push({ lat: la, lon: lo });
      continue;
    }
    const id = ensure(tk);
    if (stations.length > 0) {
      segs.push({ a: stations[stations.length - 1], b: id, via: [...viaPending] });
    }
    viaPending.length = 0;
    stations.push(id);
  }
  if (loop && stations.length > 2) {
    segs.push({ a: stations[stations.length - 1], b: stations[0], via: [] });
  }
  LN.push({ id: lineId, key, name, color, text, code, underground: ug, exposed, transfer, paid: name.includes("新幹線"), loop, nos, stations });
  for (const sg of segs) addEdge(lineId, sg.a, sg.b, sg.via);
  for (const s of stations) {
    if (!ST[s].lines.includes(lineId)) ST[s].lines.push(lineId);
  }
}

for (const l of RAW_LINES) {
  buildLine(l.key, l.name, l.color, l.text ?? "#ffffff", l.code, !!l.ug, !!l.exposed, false, !!l.loop, l.nos, l.st.split(/\s+/));
}
for (const [a, b] of RAW_LINKS) {
  buildLine("link-" + a + "-" + b, "乗換連絡", "#8a8a8a", "#ffffff", "", true, false, true, false, undefined, [a, b]);
}

// ---- 駅種別・ゾーン決定 ----
const TOKYO = ST[STATION_BY_NAME.get("東京")!];
for (const s of ST) {
  const d = haversine(s.lat, s.lon, TOKYO.lat, TOKYO.lon);
  s.zone = d < 10 ? "core" : d < 35 ? "suburb" : "remote";
  s.airport = AIRPORTS.has(s.name);
  const realLines = s.lines.filter((l) => !LN[l].transfer);
  s.underground = realLines.length > 0 && realLines.every((l) => LN[l].underground);
  const rng = mulberry32(hashStr(s.name));
  let type: StationType;
  const hub = realLines.length >= 2;
  if (TOURISM[s.name]) type = "tourism";
  else if (FIXED[s.name]) type = FIXED[s.name];
  // 無人駅は「実際に無人の駅」だけ。有人駅を無人駅にしない
  else if (UNMANNED.has(s.name) && !hub && s.zone !== "core") type = "unmanned";
  else {
    const r = rng();
    // アイテムマスは減らし、イベントマスを新設する
    if (s.zone === "core") type = r < 0.48 ? "labor" : r < 0.58 ? "item" : r < 0.68 ? "eventmasu" : "event";
    else if (s.zone === "suburb") type = r < 0.45 ? "labor" : r < 0.55 ? "item" : r < 0.63 ? "eventmasu" : "event";
    else type = r < 0.3 ? "labor" : r < 0.35 ? "item" : r < 0.43 ? "eventmasu" : "event";
  }
  s.type = type;
  if (type === "item") {
    const pool = [...CARD_IDS];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    s.stock = pool.slice(0, 4);
    // おにぎり・パン・エナジードリンクなどもランダムで売る
    const foods: ItemId[] = ["onigiri", "pan", "energy"];
    for (const f of foods) if (rng() < 0.45) s.stock.push(f);
  }
}

export const TYPE_INFO: Record<StationType, { name: string; color: string; desc: string }> = {
  labor: { name: "労働駅", color: "#f59e0b", desc: "働いて給料を得る" },
  item: { name: "アイテム駅", color: "#8b5cf6", desc: "カードや食べ物を購入できる" },
  tourism: { name: "観光駅", color: "#ec4899", desc: "固有の効果や限定品がある" },
  unmanned: { name: "無人駅", color: "#6b7280", desc: "移動力が低下する" },
  event: { name: "イベント駅", color: "#0d9488", desc: "出来事が起こる" },
  eventmasu: { name: "イベントマス", color: "#ff6d00", desc: "出来事が起こる。0.5%で田中現三郎に会える" },
};

// 地域の中心 (天候ラベル用)
export const PREF_CENTER: Record<Pref, [number, number]> = (() => {
  const acc: Record<string, [number, number, number]> = {};
  for (const s of ST) {
    const a = acc[s.pref] ?? [0, 0, 0];
    a[0] += s.x;
    a[1] += s.y;
    a[2] += 1;
    acc[s.pref] = a;
  }
  const out = {} as Record<Pref, [number, number]>;
  for (const p of PREFS) {
    const a = acc[p.id];
    out[p.id] = [a[0] / a[2], a[1] / a[2]];
  }
  return out;
})();

export function stationCode(lineId: number, stationId: number): string {
  const l = LN[lineId];
  if (!l.code) return "";
  // 実際の駅ナンバリングが定義されていればそれを使う
  const no = l.nos?.[ST[stationId].name];
  if (no) return no;
  const idx = l.stations.indexOf(stationId);
  if (idx < 0) return l.code;
  return l.code + String(idx + 1).padStart(2, "0");
}

export function kmBetween(a: number, b: number): number {
  return haversine(ST[a].lat, ST[a].lon, ST[b].lat, ST[b].lon);
}
