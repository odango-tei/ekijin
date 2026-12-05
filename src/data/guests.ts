import { type ItemId } from "../game/items";
import { KONOMI_IMAGE } from "./konomi";

// ゲスト駅に現れるゲストキャラクター達。
// 選べる選択肢はキャラごとに違う(子どもからお金を取る、みたいな無理筋はしない)。
// 画像は生成せず、絵文字をSVGアバターにしたデータURIで表示する。
// ゲストごとに「何が起きるか」の仕組みを変える(どれも同じ効果、にならないようにする)
export type GuestEffect =
  | { kind: "money"; min: number; max: number }
  | { kind: "stamina"; min: number; max: number }
  | { kind: "item"; id: ItemId }
  | { kind: "card" }
  | { kind: "boost"; power: number; turns: number } // 数ターンの間サイコロ+n
  | { kind: "dice"; power: number } // 次のサイコロの個数
  | { kind: "paintNear"; count: number } // 近くの駅をcount駅もらう
  | { kind: "paintRandom"; count: number } // 全国からランダムに駅をcount駅もらう
  | { kind: "warpNear"; target: "item" | "tourism" } // 最寄りの駅へ連れて行ってもらい、その駅を獲得
  | { kind: "warpRandom" } // ランダムな駅まで散歩
  | { kind: "buyFor"; id: ItemId; price: number } // 定価より安く売ってもらう
  | { kind: "sell" } // 手持ちの一番高いカードを買い取ってもらう
  | { kind: "fixedDice"; value: number } // 次に振るサイコロの目を固定する
  | { kind: "lottery"; cost: number; chance: number; prize: number } // くじを買う
  | { kind: "rest"; stamina: number } // 体力は回復するが次の手番は休み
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
    options: [
      { label: "ありがたい加持をしてもらう", sub: "2ターンの間サイコロ+3", effect: { kind: "boost", power: 3, turns: 2 } },
      STAMINA_OPT("説法を聞く", 20, 30),
    ],
  },
  {
    name: "駅前の占い師",
    emoji: "🔮",
    color: "#c8b8e8",
    line: "「今日の運勢、見てあげようか」",
    image: avatar("🔮", "#c8b8e8"),
    options: [
      { label: "今日の運勢を占ってもらう", sub: "次に振るサイコロの目が6になる", effect: { kind: "fixedDice", value: 6 } },
      { label: "当たるという宝くじを買う", sub: "1,000円で購入。3割の確率で30,000円", effect: { kind: "lottery", cost: 1000, chance: 0.3, prize: 30000 } },
      STAMINA_OPT("厄払いをしてもらう", 20, 30),
    ],
  },
  {
    name: "町の子ども",
    emoji: "🧒",
    color: "#f5d76e",
    line: "「おにいちゃん、スタンプラリーやらない？」",
    image: avatar("🧒", "#f5d76e"),
    options: [
      { label: "スタンプラリーにつきあう", sub: "近くの駅2つを獲得", effect: { kind: "paintNear", count: 2 } },
      STAMINA_OPT("元気をもらう", 15, 25),
    ],
  },
  {
    name: "白い犬",
    emoji: "🐕",
    color: "#f0e8e0",
    line: "「わん！」……なぜか懐かれた",
    image: avatar("🐕", "#f0e8e0"),
    options: [
      { label: "ボールを投げて追いかけさせる", sub: "犬について行って知らない駅へ", effect: { kind: "warpRandom" } },
      STAMINA_OPT("なでる", 12, 22),
    ],
  },
  {
    name: "謎のロボット",
    emoji: "🤖",
    color: "#d0c8e8",
    line: "「ピポー。プレゼントデス」",
    image: avatar("🤖", "#d0c8e8"),
    options: [
      { label: "アップデートしてもらう", sub: "次に振るサイコロが3個になる", effect: { kind: "dice", power: 3 } },
      { label: "遠くの駅をスキャンしてもらう", sub: "ランダムな駅1つを獲得", effect: { kind: "paintRandom", count: 1 } },
      STAMINA_OPT("充電してもらう", 15, 25),
    ],
  },
  {
    name: "行商人",
    emoji: "🧺",
    color: "#f0b880",
    line: "「今日だけだぞ、安くしとくよ」",
    image: avatar("🧺", "#f0b880"),
    options: [
      { label: "急行鉄道乗車券をまけてもらう", sub: "15,000円で購入(定価20,000円)", effect: { kind: "buyFor", id: "express", price: 15000 } },
      { label: "グリーン車乗車券をまけてもらう", sub: "9,000円で購入(定価12,000円)", effect: { kind: "buyFor", id: "green", price: 9000 } },
      { label: "使わないカードを買い取ってもらう", sub: "手持ちで一番高いカードを定価で買い取ってもらう", effect: { kind: "sell" } },
    ],
  },
  {
    name: "猫の駅長",
    emoji: "🐈",
    color: "#f2c8d0",
    line: "「にゃーん」……気まぐれに寄ってきた",
    image: avatar("🐈", "#f2c8d0"),
    options: [
      { label: "日向ぼっこにつきあう", sub: "体力+35 だが次の手番は休み", effect: { kind: "rest", stamina: 35 } },
      { label: "気まぐれについて行く", sub: "最寄りの観光駅へ連れて行ってもらい、その駅を獲得", effect: { kind: "warpNear", target: "tourism" } },
      { label: "猫まねきにあやかる", sub: "1,000〜6,000円", effect: { kind: "money", min: 1000, max: 6000 } },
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
