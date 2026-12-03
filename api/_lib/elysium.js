// Minimal Elysium (chain 99901) helpers: JSON-RPC, ABI decoding, token metadata.
// No dependencies, so the Vercel functions stay small and fast.

export const CHAIN_ID = 99901;
export const RPC_URL = process.env.ELYSIUM_RPC || "https://rpc.elysium.kinetiq.xyz";
export const EXPLORER = "https://elysium.kinetiq.xyz/explorer";

export const WHYPE = "0xba876237b0f021a6c6d852d6c26e107997cc5e81";
export const USDC = "0xb47c4c8f73f009cc0c0d3f92b388d13e293f0b65";
export const BASES = new Set([WHYPE, USDC]);

export const TOPIC = {
  transfer: "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
  swapV2: "0xd78ad95fa46c994b6551d0da85fc275fe613ce37657fb8d5e3d130840159d822",
  swapV3: "0xc42079f94a6350d7e6235f29174924f928cc2ac818eb64fed8004e115fbcca67",
};

export const SEL = {
  name: "0x06fdde03",
  symbol: "0x95d89b41",
  decimals: "0x313ce567",
  totalSupply: "0x18160ddd",
  balanceOf: "0x70a08231",
  owner: "0x8da5cb5b",
  getOwner: "0x893d20e8",
  token0: "0x0dfe1681",
  token1: "0xd21220a7",
  transfer: "0xa9059cbb",
};

export const ZERO = "0x0000000000000000000000000000000000000000";
export const DEAD = "0x000000000000000000000000000000000000dead";
export const BURN = new Set([ZERO, DEAD]);

let nextId = 1;

const RPC_KEY = process.env.ELYSIUM_RPC_KEY || "";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const RATE_LIMITED = -32017;

async function post(body) {
  const headers = { "content-type": "application/json", "user-agent": "rentium/1.0" };
  if (RPC_KEY) headers["x-accesskey"] = RPC_KEY;
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(RPC_URL, { method: "POST", headers, body: JSON.stringify(body) });
    if (res.status === 429 && attempt < 4) { await sleep(300 * (attempt + 1)); continue; }
    if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
    const d = await res.json();
    if (!Array.isArray(d) && d.error && d.error.code === RATE_LIMITED && attempt < 4) { await sleep(300 * (attempt + 1)); continue; }
    return d;
  }
}

export async function rpc(method, params = []) {
  const d = await post({ jsonrpc: "2.0", id: nextId++, method, params });
  if (d.error) {
    const e = new Error(d.error.message || "RPC error");
    e.code = d.error.code;
    throw e;
  }
  return d.result;
}

/**
 * Batch JSON-RPC. Returns results in order; calls that fail come back as null.
 * The public Elysium RPC rate-limits bursts, so batches are small, run a few at a
 * time, and rate-limited items are retried with backoff.
 */
export async function batch(calls, size = RPC_KEY ? 50 : 5, concurrency = RPC_KEY ? 6 : 2) {
  const out = new Array(calls.length).fill(null);
  let pending = calls.map((_, i) => i);
  for (let attempt = 0; attempt < 6 && pending.length; attempt++) {
    if (attempt) await sleep(250 * attempt);
    const retry = [];
    const chunks = [];
    for (let i = 0; i < pending.length; i += size) chunks.push(pending.slice(i, i + size));
    let next = 0;
    async function worker() {
      while (next < chunks.length) {
        const ids = chunks[next++];
        let res;
        try {
          res = await post(ids.map((id) => ({ jsonrpc: "2.0", id, method: calls[id].method, params: calls[id].params })));
        } catch {
          retry.push(...ids);
          continue;
        }
        const seen = new Set();
        for (const r of Array.isArray(res) ? res : [res]) {
          if (!r || typeof r.id !== "number") continue;
          seen.add(r.id);
          if (r.error && r.error.code === RATE_LIMITED) retry.push(r.id);
          else if (!r.error) out[r.id] = r.result;
        }
        for (const id of ids) if (!seen.has(id)) retry.push(id);
      }
    }
    await Promise.all(Array.from({ length: concurrency }, worker));
    pending = retry;
  }
  return out;
}

export const call = (to, data, block = "latest") => rpc("eth_call", [{ to, data }, block]);
export const ethCall = (to, data, from) => ({ method: "eth_call", params: [from ? { from, to, data } : { to, data }, "latest"] });

/* ---------- ABI helpers ---------- */
export const pad = (hex) => hex.replace(/^0x/, "").toLowerCase().padStart(64, "0");
export const encAddr = (a) => pad(a);
export const encUint = (n) => pad(BigInt(n).toString(16));
export const word = (hex, i) => (hex || "0x").slice(2 + 64 * i, 2 + 64 * (i + 1));
export const toBig = (hex) => (hex && hex !== "0x" ? BigInt("0x" + hex.replace(/^0x/, "").slice(0, 64)) : 0n);
export const toAddr = (hex) => (hex && hex.length >= 42 ? "0x" + hex.replace(/^0x/, "").slice(-40).toLowerCase() : null);
export const topicAddr = (t) => "0x" + t.slice(-40).toLowerCase();
export function toInt256(hex) {
  const v = BigInt("0x" + hex);
  return v >= 1n << 255n ? v - (1n << 256n) : v;
}
export function decodeString(hex) {
  if (!hex || hex === "0x") return null;
  const h = hex.slice(2);
  try {
    if (h.length >= 128) {
      const off = Number(BigInt("0x" + h.slice(0, 64))) * 2;
      const len = Number(BigInt("0x" + h.slice(off, off + 64)));
      if (len > 0 && len < 200) return clean(Buffer.from(h.slice(off + 64, off + 64 + len * 2), "hex").toString("utf8"));
    }
    // bytes32 style
    return clean(Buffer.from(h.slice(0, 64), "hex").toString("utf8").replace(/\0+$/, ""));
  } catch {
    return null;
  }
}
const clean = (s) => s.replace(/[^\x20-\x7E]/g, "").trim() || null;

export const isAddress = (a) => typeof a === "string" && /^0x[0-9a-fA-F]{40}$/.test(a);

/** Format a bigint amount with decimals into a JS number (fine for display). */
export function units(v, decimals = 18) {
  const d = 10n ** BigInt(decimals);
  return Number(v / d) + Number(v % d) / Number(d);
}

/* ---------- token metadata (cached per warm instance) ---------- */
const metaCache = new Map();

export async function tokenMeta(addresses) {
  const need = [...new Set(addresses.map((a) => a.toLowerCase()))].filter((a) => !metaCache.has(a));
  if (need.length) {
    const calls = need.flatMap((a) => [ethCall(a, SEL.symbol), ethCall(a, SEL.decimals), ethCall(a, SEL.name)]);
    const res = await batch(calls);
    need.forEach((a, i) => {
      metaCache.set(a, {
        address: a,
        symbol: decodeString(res[i * 3]) || "?",
        decimals: res[i * 3 + 1] ? Number(toBig(res[i * 3 + 1])) : 18,
        name: decodeString(res[i * 3 + 2]),
      });
    });
  }
  return Object.fromEntries(addresses.map((a) => [a.toLowerCase(), metaCache.get(a.toLowerCase())]));
}

const pairCache = new Map();
/** token0/token1 for pool addresses (null when the address is not a pool). */
export async function poolTokens(pools) {
  const need = [...new Set(pools.map((p) => p.toLowerCase()))].filter((p) => !pairCache.has(p));
  if (need.length) {
    const res = await batch(need.flatMap((p) => [ethCall(p, SEL.token0), ethCall(p, SEL.token1)]));
    need.forEach((p, i) => {
      const t0 = toAddr(res[i * 2]), t1 = toAddr(res[i * 2 + 1]);
      pairCache.set(p, t0 && t1 && t0 !== ZERO && t1 !== ZERO ? [t0, t1] : null);
    });
  }
  return Object.fromEntries(pools.map((p) => [p.toLowerCase(), pairCache.get(p.toLowerCase())]));
}

/** Price of 1 HYPE in USDC, read from the most liquid USDC/WHYPE pool balances. */
let priceCache = { t: 0, v: null };
export const USDC_WHYPE_POOLS = ["0xd329b88ba62483918c3f6c9421178345cf9eebc2", "0x97796d80b6a1db78632f7451196b04f307329eb6"];
export async function hypePriceUsd() {
  if (Date.now() - priceCache.t < 60_000 && priceCache.v) return priceCache.v;
  const calls = USDC_WHYPE_POOLS.flatMap((p) => [ethCall(USDC, SEL.balanceOf + encAddr(p)), ethCall(WHYPE, SEL.balanceOf + encAddr(p))]);
  const r = await batch(calls);
  let usdc = 0, hype = 0;
  for (let i = 0; i < USDC_WHYPE_POOLS.length; i++) {
    usdc += units(toBig(r[i * 2]), 6);
    hype += units(toBig(r[i * 2 + 1]), 18);
  }
  const v = hype > 0 ? usdc / hype : null;
  priceCache = { t: Date.now(), v };
  return v;
}

/** Average block time in seconds over the last `span` blocks. */
let btCache = { t: 0, v: 0.11, head: 0 };
export async function blockClock(span = 2000) {
  if (Date.now() - btCache.t < 30_000) return btCache;
  const head = Number(BigInt(await rpc("eth_blockNumber")));
  const [b1, b0] = await batch([
    { method: "eth_getBlockByNumber", params: ["0x" + head.toString(16), false] },
    { method: "eth_getBlockByNumber", params: ["0x" + (head - span).toString(16), false] },
  ]);
  const dt = b1 && b0 ? Number(BigInt(b1.timestamp) - BigInt(b0.timestamp)) / span : 0.11;
  btCache = { t: Date.now(), v: dt > 0 ? dt : 0.11, head, ts: b1 ? Number(BigInt(b1.timestamp)) : Math.floor(Date.now() / 1000) };
  return btCache;
}

/** eth_getLogs over a block range, split into parallel chunks and bisected when a chunk hits the provider's log cap. */
export async function getLogs(filter, from, to, chunk = 10000, budget = { calls: 60 }) {
  const ranges = [];
  for (let s = from; s <= to; s += chunk) ranges.push([s, Math.min(to, s + chunk - 1)]);
  const out = [];
  async function fetchRange(a, b) {
    if (budget.calls-- <= 0) throw new Error("log query budget exceeded");
    try {
      const logs = await rpc("eth_getLogs", [{ ...filter, fromBlock: "0x" + a.toString(16), toBlock: "0x" + b.toString(16) }]);
      out.push(...logs);
    } catch (e) {
      if (e.code === -32005 && b > a) {
        const m = Math.floor((a + b) / 2);
        await Promise.all([fetchRange(a, m), fetchRange(m + 1, b)]);
      } else throw e;
    }
  }
  await Promise.all(ranges.map(([a, b]) => fetchRange(a, b)));
  return out;
}

/* ---------- HTTP helpers for Vercel functions ---------- */
export function send(res, status, body, cacheSeconds = 0) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("access-control-allow-origin", "*");
  if (cacheSeconds > 0) res.setHeader("cache-control", `public, s-maxage=${cacheSeconds}, stale-while-revalidate=${cacheSeconds * 3}`);
  else res.setHeader("cache-control", "no-store");
  res.end(JSON.stringify(body, (_, v) => (typeof v === "bigint" ? v.toString() : v)));
}
