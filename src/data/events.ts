// イベント駅で起こる出来事。
// ノベルゲーム風の全画面シーンで表示するので、見出しと本文を持たせている。
export type EventEffect =
  | { kind: "money"; min: number; max: number }
  | { kind: "moneyLoss"; min: number; max: number }
  | { kind: "stamina"; min: number; max: number }
  | { kind: "slow" }
  | { kind: "card" }
  | { kind: "lottery"; prize: number; chance: number }
  | { kind: "nothing" };

export interface GameEvent {
  title: string;
  emoji: string;
  texts: string[];
  effect: EventEffect;
}

export const EVENTS: GameEvent[] = [
  {
    title: "臨時収入",
    emoji: "💴",
    texts: ["{nm}は改札の前で財布を拾った。持ち主が現れず、そのまま届け出たら自分のものになった。", "駅前のくじ引きで当たりが出た。{nm}は景品を換金した。"],
    effect: { kind: "money", min: 5000, max: 15000 },
  },
  {
    title: "落とし物",
    emoji: "👛",
    texts: ["{nm}はポケットを探って青ざめた。財布がない。", "切符を買おうとして、{nm}は小銭入れを落としたことに気づいた。"],
    effect: { kind: "moneyLoss", min: 3000, max: 8000 },
  },
  {
    title: "駅弁",
    emoji: "🍱",
    texts: ["{nm}は名物の駅弁を買った。蓋を開けると湯気が立った。", "ホームの売店で出来たての駅弁を手に入れた。ご飯がほかほかだ。"],
    effect: { kind: "stamina", min: 6, max: 12 },
  },
  {
    title: "遅延",
    emoji: "⏳",
    texts: ["線路内に人が立ち入ったらしく、{nm}は30分ホームに足止めされた。", "大雨の影響で列車が遅れ、{nm}はベンチで待ちぼうけを食った。"],
    effect: { kind: "stamina", min: -7, max: -3 },
  },
  {
    title: "落とし物を届ける",
    emoji: "🎒",
    texts: ["{nm}は忘れ物のリュックを駅員室に届けた。お礼に謝礼をもらった。", "ホームに置き去りの傘を交番へ届けたら、礼を言われて小銭を渡された。"],
    effect: { kind: "money", min: 2000, max: 4000 },
  },
  {
    title: "宝くじ",
    emoji: "🎫",
    texts: ["駅前の宝くじ売場で、{nm}はつい一枚買ってしまった。", "{nm}は鞄の底から古い宝くじを見つけた。当選番号を確かめる。"],
    effect: { kind: "lottery", prize: 30000, chance: 0.3 },
  },
  {
    title: "道に迷う",
    emoji: "🧭",
    texts: ["{nm}は駅前の再開発で道が変わっていて、出口を三度も間違えた。", "スマホの地図が古く、{nm}は同じ坂を二往復した。"],
    effect: { kind: "slow" },
  },
  {
    title: "足湯",
    emoji: "♨️",
    texts: ["駅の裏手に足湯があった。{nm}は靴を脱いでしばらく浸かった。", "観光案内所の横に足湯が設けられていた。旅の疲れがほどけていく。"],
    effect: { kind: "stamina", min: 10, max: 18 },
  },
  {
    title: "拾い物",
    emoji: "🎁",
    texts: ["ベンチの下に、誰かの忘れ物らしいカードが落ちていた。", "{nm}はホームの端で見慣れないカードを拾い上げた。"],
    effect: { kind: "card" },
  },
  {
    title: "ストリートミュージシャン",
    emoji: "🎸",
    texts: ["改札前でギターを弾く人がいた。{nm}は足を止めて最後まで聴いた。", "地下通路に歌声が響いていた。しばらく耳を澄ませてしまった。"],
    effect: { kind: "stamina", min: 4, max: 9 },
  },
  {
    title: "福引",
    emoji: "🎡",
    texts: ["売店の福引が引けるというので、{nm}はガラガラを回した。", "開業記念の福引に並んだ。列は短く、すぐ順番が来た。"],
    effect: { kind: "lottery", prize: 12000, chance: 0.45 },
  },
  {
    title: "ホームで居眠り",
    emoji: "😴",
    texts: ["待ち時間にベンチでうたた寝をしてしまった。目が覚めると体が軽い。", "日差しのあたるホームで、{nm}はつい目を閉じた。"],
    effect: { kind: "stamina", min: 8, max: 14 },
  },
  {
    title: "記念きっぷ",
    emoji: "🎟️",
    texts: ["開業百周年の記念きっぷが配られていた。{nm}は並んで一枚受け取った。", "駅員が記念入場券を配っていた。思わぬ土産ができた。"],
    effect: { kind: "money", min: 1500, max: 3500 },
  },
  {
    title: "線路点検",
    emoji: "🔧",
    texts: ["線路点検のため、この先の列車が止まっているらしい。", "保守作業の影響で、しばらく動けそうにない。"],
    effect: { kind: "slow" },
  },
  {
    title: "猫が寄ってきた",
    emoji: "🐈",
    texts: ["ホームの端で猫が丸くなっていた。{nm}がしゃがむと、膝に乗ってきた。", "改札の脇に段ボールの寝床があった。中から猫が顔を出す。"],
    effect: { kind: "stamina", min: 5, max: 11 },
  },
  {
    title: "何も起こらなかった",
    emoji: "🌿",
    texts: ["風が吹いて、電車が来て、人が降りて、また電車が出ていった。", "しばらくホームに立っていたが、特に何も起こらなかった。"],
    effect: { kind: "nothing" },
  },
];
