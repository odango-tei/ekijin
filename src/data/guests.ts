import { type ItemId } from "../game/items";
import { KONOMI_IMAGE } from "./konomi";

// ゲスト駅に現れるゲストキャラクター達。
// 選べる選択肢はキャラごとに違う(子どもからお金を取る、みたいな無理筋はしない)。
// 画像は生成せず、絵文字をSVGアバターにしたデータURIで表示する。
export type GuestEffect =
  | { kind: "money"; min: number; max: number }
  | { kind: "stamina"; min: number; max: number }
  | { kind: "item"; id: ItemId }
  | { kind: "card" }
  | { kind: "nothing" };

export interface GuestOption {
  label: string;
  sub: string;
  effect: GuestEffect;
}

export interface Guest {
  name: string;
  emoji: string;
  color: string;
  line: string;
  image: string;
  options: GuestOption[];
  prefs?: string[]; // 登場する都道府県を限定する場合の県コード
  special?: "konomi";
}

function avatar(emoji: string, color: string): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">` +
    `<circle cx="48" cy="48" r="46" fill="${color}" stroke="#ffffff" stroke-width="4"/>` +
    `<text x="48" y="62" font-size="44" text-anchor="middle">${emoji}</text>` +
    `</svg>`;
  return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
}

const STAMINA_OPT = (label: string, min: number, max: number): GuestOption => ({
  label,
  sub: `体力+${min}〜${max}`,
  effect: { kind: "stamina", min, max },
});

export const GUESTS: Guest[] = [
  {
    name: "旅の僧侶",
    emoji: "🧘",
    color: "#d6c9a8",
    line: "「ほっほっほ。旅の安全を祈っておるよ」",
    image: avatar("🧘", "#d6c9a8"),
    options: [STAMINA_OPT("お祈りしてもらう", 15, 25), STAMINA_OPT("説法を聞く", 10, 20)],
  },
  {
    name: "駅長さん",
    emoji: "👨‍✈️",
    color: "#a8c8e8",
    line: "「よく来たな。今日はいいことあるぞ」",
    image: avatar("👨‍✈️", "#a8c8e8"),
    options: [
      { label: "駅長手当を分けてもらう", sub: "3,000〜12,000円", effect: { kind: "money", min: 3000, max: 12000 } },
      { label: "忘れ物のカードをもらう", sub: "落とし物のカード1枚", effect: { kind: "card" } },
      STAMINA_OPT("激励してもらう", 10, 20),
    ],
  },
  {
    name: "町の子ども",
    emoji: "🧒",
    color: "#f5d76e",
    line: "「おにいちゃん、これあげる！」",
    image: avatar("🧒", "#f5d76e"),
    options: [
      STAMINA_OPT("元気をもらう", 10, 25),
      { label: "お菓子を分けてもらう", sub: "おにぎり1個", effect: { kind: "item", id: "onigiri" } },
    ],
  },
  {
    name: "白い犬",
    emoji: "🐕",
    color: "#f0e8e0",
    line: "「わん！」……なぜか懐かれた",
    image: avatar("🐕", "#f0e8e0"),
    options: [STAMINA_OPT("なでる", 12, 22), STAMINA_OPT("一緒に走る", 15, 25)],
  },
  {
    name: "謎のロボット",
    emoji: "🤖",
    color: "#d0c8e8",
    line: "「ピポー。プレゼントデス」",
    image: avatar("🤖", "#d0c8e8"),
    options: [
      { label: "アイテムを出してもらう", sub: "ランダムなカード1枚", effect: { kind: "card" } },
      STAMINA_OPT("充電してもらう", 15, 25),
      { label: "現金を印刷してもらう", sub: "5,000〜20,000円", effect: { kind: "money", min: 5000, max: 20000 } },
    ],
  },
  {
    name: "行商人",
    emoji: "🧺",
    color: "#f0b880",
    line: "「今日だけだぞ、安くしとくよ」",
    image: avatar("🧺", "#f0b880"),
    options: [
      { label: "売り物のカードをまけてもらう", sub: "ランダムなカード1枚", effect: { kind: "card" } },
      { label: "売上の一部を分けてもらう", sub: "2,000〜8,000円", effect: { kind: "money", min: 2000, max: 8000 } },
      STAMINA_OPT("元気を分けてもらう", 10, 20),
    ],
  },
  {
    name: "猫の駅長",
    emoji: "🐈",
    color: "#f2c8d0",
    line: "「にゃーん」……気まぐれに寄ってきた",
    image: avatar("🐈", "#f2c8d0"),
    options: [
      STAMINA_OPT("なでる", 10, 20),
      { label: "猫まねきにあやかる", sub: "1,000〜5,000円", effect: { kind: "money", min: 1000, max: 5000 } },
    ],
  },
];

// 地方限定キャラ: 山田コノミ(北海道・東北のゲスト駅にときどき登場)
export const KONOMI_GUEST: Guest = {
  name: "山田コノミ",
  emoji: "🥛",
  color: "#d8e8f8",
  line: "「牛乳、飲む？ それとも……おいしいとこ、連れてってあげよっか」",
  image: KONOMI_IMAGE,
  options: [], // konomiEvent 側で専用の2択を出す
  prefs: ["01", "02", "03", "04", "05", "06", "07"],
  special: "konomi",
};

export function isKonomiArea(pref: string): boolean {
  return KONOMI_GUEST.prefs!.includes(pref);
}
