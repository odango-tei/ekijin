import { KONOMI_IMAGE } from "./konomi";

// ゲスト駅に現れるゲストキャラクター達
// 画像は生成せず、絵文字をSVGアバターにしたデータURIで表示する
export interface Guest {
  name: string;
  emoji: string;
  color: string; // アバター背景色
  line: string; // セリフ
  image: string; // charaモーダル用アバター画像(data URI)
  prefs?: string[]; // 登場する都道府県を限定する場合の県コード
  special?: "konomi"; // 特別な効果を持つキャラ
}

function avatar(emoji: string, color: string): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">` +
    `<circle cx="48" cy="48" r="46" fill="${color}" stroke="#ffffff" stroke-width="4"/>` +
    `<text x="48" y="62" font-size="44" text-anchor="middle">${emoji}</text>` +
    `</svg>`;
  return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
}

export const GUESTS: Guest[] = [
  { name: "旅の僧侶", emoji: "🧘", color: "#d6c9a8", line: "「ほっほっほ。旅の安全を祈っておるよ」", image: "" },
  { name: "駅長さん", emoji: "👨‍✈️", color: "#a8c8e8", line: "「よく来たな。今日はいいことあるぞ」", image: "" },
  { name: "町の子ども", emoji: "🧒", color: "#f5d76e", line: "「おにいちゃん、これあげる！」", image: "" },
  { name: "白い犬", emoji: "🐕", color: "#f0e8e0", line: "「わん！」……なぜか置いていった", image: "" },
  { name: "謎のロボット", emoji: "🤖", color: "#d0c8e8", line: "「ピポー。プレゼントデス」", image: "" },
  { name: "行商人", emoji: "🧺", color: "#f0b880", line: "「今日だけだぞ、安くしとくよ」", image: "" },
  { name: "猫の駅長", emoji: "🐈", color: "#f2c8d0", line: "「にゃーん」……気まぐれで去っていった", image: "" },
].map((g) => ({ ...g, image: avatar(g.emoji, g.color) }));

// 地方限定キャラ: 山田コノミ(北海道・東北6県のゲスト駅にだけ登場)
export const KONOMI_GUEST: Guest = {
  name: "山田コノミ",
  emoji: "🥛",
  color: "#d8e8f8",
  line: "「牛乳、飲む？ それとも……おいしいとこ、連れてってあげよっか」",
  image: KONOMI_IMAGE,
  prefs: ["01", "02", "03", "04", "05", "06", "07"], // 北海道・青森・岩手・宮城・秋田・山形・福島
  special: "konomi",
};
