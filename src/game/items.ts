export type ItemId =
  | "tsukin"
  | "shinkansen"
  | "taxi"
  | "supertaxi"
  | "airport"
  | "rukei"
  | "social"
  | "zouzei"
  | "okane"
  | "raiokoshi"
  | "fig1"
  | "fig2"
  | "fig3"
  | "rand100"
  | "onigiri"
  | "pan"
  | "energy"
  | "milk"
  | "coffee"
  | "green"
  | "express"
  | "randomwarp"
  | "swapcard"
  | "okinawa"
  | "mamorigami";

export type ItemKind = "warp" | "ride" | "attack" | "heal" | "figure" | "gain" | "boost" | "dice" | "trip" | "guard";

export interface ItemDef {
  id: ItemId;
  name: string;
  price: number;
  desc: string;
  kind: ItemKind;
  power?: number; // heal の回復量など
}

export const ITEMS: Record<ItemId, ItemDef> = {
  tsukin: { id: "tsukin", name: "通勤乗車券", price: 20000, kind: "warp", desc: "半径15km以内の労働駅へ移動" },
  shinkansen: { id: "shinkansen", name: "新幹線乗車券", price: 30000, kind: "ride", desc: "使用するとそのターンの移動で新幹線(有料路線)に乗れる(新幹線の駅へワープするのではなく、新幹線に乗って進む)" },
  taxi: { id: "taxi", name: "タクシーカード", price: 8000, kind: "warp", desc: "半径5km以内の駅へ移動" },
  supertaxi: { id: "supertaxi", name: "スーパータクシー券", price: 15000, kind: "warp", desc: "半径30km以内の駅へ移動" },
  airport: { id: "airport", name: "空港カード", price: 25000, kind: "warp", desc: "空港駅へ直接移動" },
  rukei: { id: "rukei", name: "流罪カード", price: 30000, kind: "attack", desc: "指定した相手を全駅からランダムな駅へ飛ばす" },
  social: { id: "social", name: "ソーシャルディスタンスカード", price: 20000, kind: "attack", desc: "他の全員を現在地から5駅遠ざける" },
  zouzei: { id: "zouzei", name: "増税カード", price: 35000, kind: "attack", desc: "他の全員から所有駅数に応じた税を徴収" },
  okane: { id: "okane", name: "お金くれカード", price: 25000, kind: "attack", desc: "指定した相手の所持金の3割を奪う" },
  raiokoshi: { id: "raiokoshi", name: "雷おこし", price: 500, kind: "heal", power: 10, desc: "使用すると体力+10(浅草限定)" },
  fig1: { id: "fig1", name: "ロボットフィギュア", price: 10000, kind: "figure", desc: "" },
  fig2: { id: "fig2", name: "怪獣フィギュア", price: 10000, kind: "figure", desc: "" },
  fig3: { id: "fig3", name: "魔法少女フィギュア", price: 10000, kind: "figure", desc: "" },
  rand100: { id: "rand100", name: "ランダム100駅ゲットカード", price: 0, kind: "gain", desc: "使用するとランダムな100駅を獲得する最強アイテム(田中現三郎からのみ入手)" },
  // アイテム駅(カード売場)でランダムに売られる食べ物・ドリンク
  onigiri: { id: "onigiri", name: "おにぎり", price: 1000, kind: "heal", power: 15, desc: "使用すると体力+15" },
  pan: { id: "pan", name: "パン", price: 2500, kind: "heal", power: 30, desc: "使用すると体力+30" },
  energy: { id: "energy", name: "エナジードリンク", price: 5000, kind: "boost", desc: "使用すると3ターンの間サイコロ+2" },
  // ゲスト「山田コノミ」からもらえる瓶入り牛乳(店では売っていない)
  milk: { id: "milk", name: "牛乳瓶", price: 800, kind: "heal", power: 20, desc: "使用すると体力+20(山田コノミからもらえる)" },
  coffee: { id: "coffee", name: "ホットコーヒー", price: 700, kind: "heal", power: 25, desc: "使用すると体力+25(冬の山田コノミからもらえる)" },
  green: { id: "green", name: "グリーン車乗車券", price: 12000, kind: "dice", power: 2, desc: "このターンのサイコロが2個になる(2個の合計だけ進める)" },
  express: { id: "express", name: "急行鉄道乗車券", price: 20000, kind: "dice", power: 3, desc: "このターンのサイコロが3個になる(3個の合計だけ進める)" },
  randomwarp: { id: "randomwarp", name: "ワープカード", price: 15000, kind: "warp", desc: "全国の駅からランダムに選ばれた駅へワープする" },
  swapcard: { id: "swapcard", name: "交換カード", price: 40000, kind: "attack", desc: "指定した相手と、現在地と所有駅をすべて入れ替える" },
  okinawa: { id: "okinawa", name: "沖縄旅行券", price: 30000, kind: "trip", desc: "那覇空港へワープして、3ターンだけ沖縄に滞在する(沖縄の駅では臨時収入がたくさん入る)" },
  // カード駅(カード売場)で売られる。値段は高いが、自陣を守れる
  mamorigami: { id: "mamorigami", name: "守神カード", price: 60000, kind: "guard", power: 2, desc: "2ターンの間、自陣のマスを踏まれても塗り替えられない" },
};

export const CARD_IDS: ItemId[] = [
  "green",
  "express",
  "randomwarp",
  "swapcard",
  "okinawa",
  "tsukin",
  "shinkansen",
  "taxi",
  "supertaxi",
  "airport",
  "rukei",
  "social",
  "zouzei",
  "okane",
  "mamorigami",
];

export const FIGURE_IDS: ItemId[] = ["fig1", "fig2", "fig3"];
export const MAX_ITEMS = 8;
