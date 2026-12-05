// Supabase を使ったオンライン対戦(ルーム / フリー)の通信まわり。
// ホストのブラウザがゲームを進行し、盤面(snapshot)を公開、参加者はそれを購読して操作を返す。
const SB_URL = "https://vqyiulwqdfqqpkkzunbe.supabase.co";
const SB_KEY = "sb_publishable_IvBLIFGBkq8Xf-8xXUCWyA_rOtiFhbx";

const H = {
  apikey: SB_KEY,
  Authorization: `Bearer ${SB_KEY}`,
  "Content-Type": "application/json",
};

export type RoomMode = "room" | "free";
export type RoomStatus = "waiting" | "playing" | "ended";

export interface RoomPlayer {
  id: string;
  name: string;
  seat: number;
}

export interface RoomRow {
  code: string;
  mode: RoomMode;
  status: RoomStatus;
  host_id: string;
  seats: number;
  players: RoomPlayer[];
  snapshot: unknown | null;
  version: number;
  updated_at: string;
}

async function rest(path: string, init: RequestInit = {}) {
  const res = await fetch(`${SB_URL}/rest/v1/${path}`, {
    ...init,
    headers: { ...H, ...(init.headers as Record<string, string> | undefined) },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Supabase ${res.status}: ${body.slice(0, 200)}`);
  }
  if (res.status === 204) return null;
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

export function myId(): string {
  const k = "ekijin.pid";
  let v = localStorage.getItem(k);
  if (!v) {
    v = Math.random().toString(36).slice(2, 10);
    localStorage.setItem(k, v);
  }
  return v;
}

export function makeCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 5; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

export async function createRoom(mode: RoomMode, seats: number, name: string): Promise<RoomRow> {
  const id = myId();
  const code = makeCode();
  const players: RoomPlayer[] = [{ id, name, seat: 0 }];
  const rows = (await rest("ekijin_rooms", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      code,
      mode,
      status: "waiting",
      host_id: id,
      seats,
      players,
      version: 0,
    }),
  })) as RoomRow[];
  return rows[0];
}

export async function getRoom(code: string): Promise<RoomRow | null> {
  const rows = (await rest(`ekijin_rooms?code=eq.${encodeURIComponent(code)}&select=*`)) as RoomRow[];
  return rows?.[0] ?? null;
}

export async function findOpenRoom(): Promise<RoomRow | null> {
  const since = new Date(Date.now() - 3 * 60 * 1000).toISOString();
  const rows = (await rest(
    `ekijin_rooms?mode=eq.free&status=eq.waiting&updated_at=gt.${encodeURIComponent(since)}&select=*&order=created_at.asc&limit=5`,
  )) as RoomRow[];
  return rows?.find((r) => (r.players?.length ?? 0) < r.seats) ?? null;
}

export async function joinRoom(code: string, name: string): Promise<{ room: RoomRow; seat: number }> {
  const room = await getRoom(code);
  if (!room) throw new Error("ルームが見つかりません");
  const id = myId();
  const players = room.players ?? [];
  const mine = players.find((p) => p.id === id);
  if (mine) return { room, seat: mine.seat };
  if (room.status !== "waiting") throw new Error("このルームはすでに開始しています");
  if (players.length >= room.seats) throw new Error("このルームは満員です");
  const seat = players.length;
  const next = [...players, { id, name, seat }];
  const patch: Record<string, unknown> = { players: next, updated_at: new Date().toISOString() };
  // 満員になったら開始(ホストが盤面を作って動かす)
  if (next.length >= room.seats) patch.status = "playing";
  await updateRoom(code, patch);
  return { room: { ...room, players: next }, seat };
}

export async function updateRoom(code: string, patch: Record<string, unknown>) {
  await rest(`ekijin_rooms?code=eq.${encodeURIComponent(code)}`, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ ...patch, updated_at: new Date().toISOString() }),
  });
}

export async function publishSnapshot(code: string, snapshot: unknown, version: number) {
  await updateRoom(code, { snapshot, version });
}

export async function postAnswer(code: string, nonce: string, seat: number, payload: unknown) {
  await rest("ekijin_answers", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ code, nonce, seat, payload }),
  });
}

export async function takeAnswer(
  code: string,
  nonce: string,
): Promise<{ id: number; seat: number; payload: unknown } | null> {
  const rows = (await rest(
    `ekijin_answers?code=eq.${encodeURIComponent(code)}&nonce=eq.${encodeURIComponent(nonce)}&select=id,seat,payload&order=id.asc&limit=1`,
  )) as { id: number; seat: number; payload: unknown }[];
  const row = rows?.[0];
  if (!row) return null;
  // 使用済みは消しておく(テーブルを肥大化させない)
  try {
    await rest(`ekijin_answers?id=eq.${row.id}`, { method: "DELETE" });
  } catch {
    /* 削除失敗は無視 */
  }
  return row;
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
