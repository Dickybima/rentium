// Minimal Robinhood Chain (chain 4663) helpers: JSON-RPC, ABI decoding, token metadata, prices.
// No dependencies, so the Vercel functions stay small and fast.
import { keccak256 } from "./keccak.js";

export const CHAIN = "robinhood";
export const CHAIN_NAME = "Robinhood Chain";
export const CHAIN_ID = 4663;
export const RPC_URL = process.env.ROBINHOOD_RPC || "https://rpc.mainnet.chain.robinhood.com";
export const EXPLORER = "https://robinhoodchain.blockscout.com";

export const NATIVE = "0x0000000000000000000000000000000000000000"; // ETH in Uniswap V4 pool keys
export const WETH = "0x0bd7d308f8e1639fab988df18a8011f41eacad73";
export const USDG = "0x5fc5360d0400a0fd4f2af552add042d716f1d168";
export const BASES = new Set([WETH, USDG]);
export const BASE_DECIMALS = { [WETH]: 18, [USDG]: 6, [NATIVE]: 18 };

// Uniswap V4 singleton: every V4 pool's tokens sit in this one contract.
export const POOL_MANAGER = "0x8366a39cc670b4001a1121b8f6a443a643e40951";
// Deepest WETH/USDG V3 pool, used for the ETH price.
export const ETH_USD_POOL = "0x52e65b17fb6e5ba00ed806f37afcd2daa50271ca";

export const TOPIC = {
  transfer: "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
  swapV2: "0xd78ad95fa46c994b6551d0da85fc275fe613ce37657fb8d5e3d130840159d822",
  swapV3: "0xc42079f94a6350d7e6235f29174924f928cc2ac818eb64fed8004e115fbcca67",
  swapV4: "0x40e9cecb9f5f1f1c5b9c97dec2917b7ee92e57ba5563708daca94dd84ad7112f",
  initV4: "0xdd466e674ea557f56295e2d0218a125ea4b4f0f6f3307b95f85e6110838d6438",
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
  slot0: "0x3850c7bd",
  extsload: "0x1e2eaeaf",
};

export const ZERO = "0x0000000000000000000000000000000000000000";
export const DEAD = "0x000000000000000000000000000000000000dead";
export const BURN = new Set([ZERO, DEAD]);

let nextId = 1;

const RPC_KEY = process.env.ROBINHOOD_RPC_KEY || "";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isRateLimited = (err) => !!err && (err.code === 429 || err.code === -32017 || err.code === -32005 && /rate|too many/i.test(err.message || ""));
/** The node refuses log queries that match too many logs or span too many blocks: split those. */
export const isTooBig = (err) => !!err && /exceeds limit|query spans|too many|range|-32005/i.test(`${err.message || ""} ${err.code}`) && !/Too Many Requests/i.test(err.message || "");

// The public RPC answers fast but rate-limits bursts: keep a few requests in flight at most.
const MAX_INFLIGHT = RPC_KEY ? 12 : 6;
let inflight = 0;
const waiting = [];
async function slot() {
  if (inflight < MAX_INFLIGHT) { inflight++; return; }
  await new Promise((r) => waiting.push(r));
}
function release() {
  const next = waiting.shift();
  if (next) next(); else inflight--;
}

async function post(body) {
  await slot();
  try { return await postNow(body); } finally { release(); }
}

async function postNow(body) {
  const headers = { "content-type": "application/json", "user-agent": "rentium/1.0" };
  if (RPC_KEY) headers["x-accesskey"] = RPC_KEY;
  for (let attempt = 0; ; attempt++) {
    let res;
    try {
      res = await fetch(RPC_URL, { method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(12_000) });
    } catch (e) {
      if (attempt < 2) { await sleep(400); continue; }
      throw Object.assign(new Error("RPC request timed out"), { code: -32000 });
    }
    if (res.status === 429 && attempt < 8) { await sleep(500 * (attempt + 1) + Math.random() * 500); continue; }
    if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
    const d = await res.json();
    if (!Array.isArray(d) && isRateLimited(d.error) && attempt < 8) { await sleep(300 * (attempt + 1) + Math.random() * 300); continue; }
    return d;
  }
}

export async function rpc(method, params = []) {
  const d = await post({ jsonrpc: "2.0", id: nextId++, method, params });
  if (d.error) {
    const e = new Error(d.error.message || "RPC error");
    e.code = d.error.code;
    e.tooBig = isTooBig(d.error);
    throw e;
  }
  return d.result;
}

/**
 * Batch JSON-RPC. Returns results in order; calls that fail come back as null.
 * The public RPC rate-limits bursts, so batches are small, run a few at a
 * time, and rate-limited items are retried with backoff.
 */
export async function batch(calls, size = RPC_KEY ? 50 : 20, concurrency = RPC_KEY ? 6 : 3) {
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
          if (r.error && isRateLimited(r.error)) retry.push(r.id);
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

/* ---------- Multicall3: many read calls in one eth_call ---------- */
export const MULTICALL3 = "0xca11bde05977b3631167028862be2a173976ca11";
const hexWord = (n) => BigInt(n).toString(16).padStart(64, "0");
function encodeAggregate3(calls) {
  // aggregate3((address target, bool allowFailure, bytes callData)[])
  const tuples = calls.map(({ to, data }) => {
    const d = data.replace(/^0x/, "");
    const padded = d.padEnd(Math.ceil(d.length / 64) * 64, "0");
    return to.replace(/^0x/, "").toLowerCase().padStart(64, "0") + hexWord(1) + hexWord(0x60) + hexWord(d.length / 2) + padded;
  });
  let head = "", body = "", off = calls.length * 32;
  for (const t of tuples) { head += hexWord(off); body += t; off += t.length / 2; }
  return "0x82ad56cb" + hexWord(0x20) + hexWord(calls.length) + head + body;
}
function decodeAggregate3(hex, n) {
  const h = hex.replace(/^0x/, "");
  const at = (byte) => Number(BigInt("0x" + h.slice(byte * 2, byte * 2 + 64)));
  const arr = at(0); // offset of the array
  const base = arr + 32;
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = base + at(base + i * 32);
    const ok = at(t) === 1;
    const b = t + at(t + 32);
    const len = at(b);
    out.push(ok ? "0x" + h.slice((b + 32) * 2, (b + 32 + len) * 2) : null);
  }
  return out;
}
/** Run read-only calls through Multicall3 in groups; failed calls come back as null. */
export async function multicall(calls, group = 150) {
  const groups = [];
  for (let i = 0; i < calls.length; i += group) groups.push(calls.slice(i, i + group));
  const res = await batch(groups.map((g) => ethCall(MULTICALL3, encodeAggregate3(g))), 4, 6);
  return groups.flatMap((g, i) => {
    if (!res[i]) return g.map(() => null);
    try { return decodeAggregate3(res[i], g.length).map((r) => (r === "0x" ? null : r)); } catch { return g.map(() => null); }
  });
}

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
    const res = await multicall(need.flatMap((a) => [{ to: a, data: SEL.symbol }, { to: a, data: SEL.decimals }, { to: a, data: SEL.name }]));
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
    const res = await multicall(need.flatMap((p) => [{ to: p, data: SEL.token0 }, { to: p, data: SEL.token1 }]));
    need.forEach((p, i) => {
      const t0 = toAddr(res[i * 2]), t1 = toAddr(res[i * 2 + 1]);
      pairCache.set(p, t0 && t1 && t0 !== ZERO && t1 !== ZERO ? [t0, t1] : null);
    });
  }
  return Object.fromEntries(pools.map((p) => [p.toLowerCase(), pairCache.get(p.toLowerCase())]));
}

/** Price of 1 ETH in USD, from the WETH/USDG V3 pool's current price (token0 = WETH, token1 = USDG). */
let priceCache = { t: 0, v: null };
export async function ethPriceUsd() {
  if (Date.now() - priceCache.t < 60_000 && priceCache.v) return priceCache.v;
  try {
    const r = await rpc("eth_call", [{ to: ETH_USD_POOL, data: SEL.slot0 }, "latest"]);
    const sqrt = Number(toBig(r)) / 2 ** 96;
    const v = sqrt * sqrt * 1e12; // 18 - 6 decimals
    priceCache = { t: Date.now(), v: v > 0 ? v : null };
  } catch {
    priceCache = { t: Date.now(), v: priceCache.v };
  }
  return priceCache.v;
}

/** Value of a base-token amount in ETH. */
export function baseToEth(base, raw, price) {
  if (base === WETH || base === NATIVE) return units(raw, 18);
  if (base === USDG) return price ? units(raw, 6) / price : 0;
  return 0;
}

/* ---------- Uniswap V4 pool state (read through PoolManager.extsload) ---------- */
const POOLS_SLOT = "0".repeat(63) + "6";
/** Current sqrtPrice and in-range liquidity of V4 pools, keyed by pool id. */
export async function v4PoolState(ids) {
  const slots = ids.map((id) => BigInt(keccak256(id.replace(/^0x/, "") + POOLS_SLOT)));
  const res = await batch(slots.flatMap((s) => [
    ethCall(POOL_MANAGER, SEL.extsload + s.toString(16).padStart(64, "0")),
    ethCall(POOL_MANAGER, SEL.extsload + (s + 3n).toString(16).padStart(64, "0")),
  ]));
  return Object.fromEntries(ids.map((id, i) => {
    const s0 = toBig(res[i * 2]);
    return [id, { sqrtPriceX96: s0 & ((1n << 160n) - 1n), liquidity: toBig(res[i * 2 + 1]) & ((1n << 128n) - 1n) }];
  }));
}

/** Average block time in seconds over the last `span` blocks. */
let btCache = { t: 0, v: 0.1, head: 0 };
export async function blockClock(span = 2000) {
  if (Date.now() - btCache.t < 30_000) return btCache;
  const head = Number(BigInt(await rpc("eth_blockNumber")));
  const [b1, b0] = await batch([
    { method: "eth_getBlockByNumber", params: ["0x" + head.toString(16), false] },
    { method: "eth_getBlockByNumber", params: ["0x" + (head - span).toString(16), false] },
  ]);
  const dt = b1 && b0 ? Number(BigInt(b1.timestamp) - BigInt(b0.timestamp)) / span : 0.1;
  btCache = { t: Date.now(), v: dt > 0 ? dt : 0.1, head, ts: b1 ? Number(BigInt(b1.timestamp)) : Math.floor(Date.now() / 1000) };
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
      if ((e.tooBig || e.code === -32005) && b > a) {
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
