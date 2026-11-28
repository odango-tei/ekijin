export type ItemId =
  | "tsukin"
  | "shinkansen"
  | "taxi"
  | "airport"
  | "rukei"
  | "social"
  | "zouzei"
  | "okane"
  | "raiokoshi"
  | "fig1"
  | "fig2"
  | "fig3"
  | "rand100";

export type ItemKind = "warp" | "attack" | "heal" | "figure" | "gain";

export interface ItemDef {
  id: ItemId;
  name: string;
  price: number;
  desc: string;
  kind: ItemKind;
}

export const ITEMS: Record<ItemId, ItemDef> = {
  tsukin: { id: "tsukin", name: "通勤乗車券", price: 20000, kind: "warp", desc: "半径15km以内の労働駅へ移動" },
  shinkansen: { id: "shinkansen", name: "新幹線乗車券", price: 30000, kind: "warp", desc: "新幹線の駅へ移動(新幹線に乗るだけ。通常移動では新幹線に乗れない)" },
  taxi: { id: "taxi", name: "タクシーカード", price: 8000, kind: "warp", desc: "半径5km以内の駅へ移動" },
  airport: { id: "airport", name: "空港カード", price: 25000, kind: "warp", desc: "空港駅へ直接移動" },
  rukei: { id: "rukei", name: "流罪カード", price: 30000, kind: "attack", desc: "指定した相手を全駅からランダムな駅へ飛ばす" },
  social: { id: "social", name: "ソーシャルディスタンスカード", price: 20000, kind: "attack", desc: "他の全員を現在地から5駅遠ざける" },
  zouzei: { id: "zouzei", name: "増税カード", price: 35000, kind: "attack", desc: "他の全員から所有駅数に応じた税を徴収" },
  okane: { id: "okane", name: "お金くれカード", price: 25000, kind: "attack", desc: "指定した相手の所持金の3割を奪う" },
  raiokoshi: { id: "raiokoshi", name: "雷おこし", price: 500, kind: "heal", desc: "使用すると体力+10(浅草限定)" },
  fig1: { id: "fig1", name: "ロボットフィギュア", price: 10000, kind: "figure", desc: "" },
  fig2: { id: "fig2", name: "怪獣フィギュア", price: 10000, kind: "figure", desc: "" },
  fig3: { id: "fig3", name: "魔法少女フィギュア", price: 10000, kind: "figure", desc: "" },
  rand100: { id: "rand100", name: "ランダム100駅ゲットカード", price: 0, kind: "gain", desc: "使用するとランダムな100駅を獲得する最強アイテム(田中現三郎からのみ入手)" },
};

export const CARD_IDS: ItemId[] = [
  "tsukin",
  "shinkansen",
  "taxi",
  "airport",
  "rukei",
  "social",
  "zouzei",
  "okane",
];

export const FIGURE_IDS: ItemId[] = ["fig1", "fig2", "fig3"];
export const MAX_ITEMS = 8;
