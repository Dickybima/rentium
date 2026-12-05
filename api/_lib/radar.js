// Swarm Radar: reads recent DEX swaps on Robinhood Chain and ranks tokens by how many
// distinct wallets are buying them, how one-sided the flow is and whether it is accelerating.
// Covers Uniswap V2/V3-style pools (Swap events) and Uniswap V4 (token flows through the PoolManager).
import {
  TOPIC, BASES, NATIVE, USDG, POOL_MANAGER, blockClock, getLogs, poolTokens, tokenMeta, ethPriceUsd, baseToEth,
  topicAddr, word, toInt256, toBig, CHAIN, CHAIN_ID,
} from "./chain.js";

const PM_TOPIC = "0x" + POOL_MANAGER.slice(2).padStart(64, "0");
const abs = (v) => (v < 0n ? -v : v);

/**
 * @param {object} opts
 * @param {number} opts.minutes  look-back window (1–60)
 * @param {number} opts.minWallets  unique buyers needed to flag a swarm
 * @param {number} opts.limit  how many tokens to return
 */
// One computation per window serves every caller for a few seconds: pages, the MCP server and
// the API all poll, and the public RPC rate-limits bursts.
const memo = new Map();
export async function swarmRadar({ minutes = 15, minWallets = 8, limit = 15 } = {}) {
  minutes = Math.min(60, Math.max(1, Number(minutes) || 15));
  minWallets = Math.max(2, Number(minWallets) || 8);
  limit = Math.min(50, Math.max(1, Number(limit) || 15));
  const key = `${minutes}:${minWallets}`;
  let m = memo.get(key);
  if (!m || Date.now() - m.t > 15_000) {
    m = { t: Date.now(), p: compute(minutes, minWallets, 50) };
    memo.set(key, m);
    m.p.catch(() => memo.delete(key));
  }
  const r = await m.p;
  return { ...r, tokens: r.tokens.slice(0, limit) };
}

async function compute(minutes, minWallets, limit) {

  const clock = await blockClock();
  const blocks = Math.ceil((minutes * 60) / clock.v);
  const to = clock.head;
  const from = Math.max(0, to - blocks);
  const budget = { calls: 600 };
  // small block ranges keep each response around a megabyte: big log responses stall on some networks
  const chunk = 600;
  const timing = {};
  const timed = (k, p) => { const t0 = Date.now(); return p.then((v) => { timing[k] = Date.now() - t0; return v; }); };

  const [v23, v4Swaps, pmOut, pmIn, price] = await Promise.all([
    timed("v23", getLogs({ topics: [[TOPIC.swapV3, TOPIC.swapV2]] }, from, to, chunk, budget)),
    timed("v4", getLogs({ address: POOL_MANAGER, topics: [TOPIC.swapV4] }, from, to, chunk, budget)),
    timed("pmOut", getLogs({ topics: [TOPIC.transfer, PM_TOPIC] }, from, to, chunk, budget)),
    timed("pmIn", getLogs({ topics: [TOPIC.transfer, null, PM_TOPIC] }, from, to, chunk, budget)),
    ethPriceUsd(),
  ]);
  const pools = await timed("pools", poolTokens([...new Set(v23.map((l) => l.address))]));

  const tokens = new Map();
  const third = from + Math.floor((to - from) * (2 / 3));
  let swaps = 0;
  const entry = (token) => {
    let t = tokens.get(token);
    if (!t) {
      t = { token, buys: 0, sells: 0, buyers: new Set(), recentBuyers: new Set(), earlyBuyers: new Set(), buyEth: 0, sellEth: 0, pools: new Set(), lastBlock: 0 };
      tokens.set(token, t);
    }
    return t;
  };
  const record = (token, pool, block, isBuy, wallet, eth) => {
    const t = entry(token);
    t.pools.add(pool);
    t.lastBlock = Math.max(t.lastBlock, block);
    if (isBuy) {
      t.buys++;
      t.buyers.add(wallet);
      (block >= third ? t.recentBuyers : t.earlyBuyers).add(wallet);
      t.buyEth += eth;
    } else {
      t.sells++;
      t.sellEth += eth;
    }
  };

  /* ---- V2 / V3 pools ---- */
  for (const l of v23) {
    const pair = pools[l.address.toLowerCase()];
    if (!pair) continue;
    const [t0, t1] = pair;
    const base0 = BASES.has(t0), base1 = BASES.has(t1);
    if (base0 === base1) continue; // base/base (e.g. WETH/USDG) or token/token pools are not token buys
    swaps++;
    const token = base0 ? t1 : t0;
    const base = base0 ? t0 : t1;
    const tokenIs0 = token === t0;

    let tokenOut, baseIn;
    if (l.topics[0] === TOPIC.swapV3) {
      const a0 = toInt256(word(l.data, 0)), a1 = toInt256(word(l.data, 1));
      tokenOut = (tokenIs0 ? a0 : a1) < 0n; // pool's perspective: negative = pool paid out
      baseIn = abs(tokenIs0 ? a1 : a0);
    } else {
      const a0In = BigInt("0x" + word(l.data, 0)), a1In = BigInt("0x" + word(l.data, 1));
      const a0Out = BigInt("0x" + word(l.data, 2)), a1Out = BigInt("0x" + word(l.data, 3));
      tokenOut = tokenIs0 ? a0Out > 0n : a1Out > 0n;
      baseIn = tokenIs0 ? (a1In || a1Out) : (a0In || a0Out);
    }
    record(token, l.address.toLowerCase(), Number(BigInt(l.blockNumber)), tokenOut, topicAddr(l.topics[2]), baseToEth(base, baseIn, price));
  }

  /* ---- Uniswap V4: tokens leaving the PoolManager in a swap tx are buys, tokens entering it are sells ---- */
  const v4ByTx = new Map();
  for (const l of v4Swaps) {
    const list = v4ByTx.get(l.transactionHash) || [];
    list.push(l);
    v4ByTx.set(l.transactionHash, list);
  }
  // base tokens paid into / out of the PoolManager per tx, to tell USDG pools from ETH pools
  // every token amount moved through the PoolManager per tx: a swap leg matching a non-base
  // token's amount is a token/token hop, a leg matching a USDG amount is USDG, anything else is ETH
  const moved = new Map();
  for (const l of [...pmIn, ...pmOut]) {
    const m = moved.get(l.transactionHash) || new Map();
    m.set(toBig(l.data).toString(), l.address.toLowerCase());
    moved.set(l.transactionHash, m);
  }
  const v4Eth = (l, amount) => {
    const m = moved.get(l.transactionHash);
    const hops = v4ByTx.get(l.transactionHash) || [];
    if (hops.length !== 1) return 0; // multi-hop: intermediate legs never leave the PoolManager, so value is ambiguous
    for (const s of hops) {
      const a0 = abs(toInt256(word(s.data, 0))), a1 = abs(toInt256(word(s.data, 1)));
      const other = a0 === amount ? a1 : a1 === amount ? a0 : null;
      if (other === null) continue;
      const via = m && m.get(other.toString());
      if (via && !BASES.has(via)) return 0; // token/token hop: no base value
      const eth = baseToEth(via === USDG ? USDG : NATIVE, other, price);
      // hook pools can report swap deltas that are not plain ETH amounts: ignore implausible legs
      return eth <= 250 ? eth : 0;
    }
    return 0;
  };
  for (const [logs, isBuy] of [[pmOut, true], [pmIn, false]]) {
    for (const l of logs) {
      const token = l.address.toLowerCase();
      if (BASES.has(token) || l.topics.length < 3 || !v4ByTx.has(l.transactionHash)) continue;
      swaps++;
      const amount = toBig(l.data);
      const wallet = topicAddr(isBuy ? l.topics[2] : l.topics[1]);
      record(token, POOL_MANAGER, Number(BigInt(l.blockNumber)), isBuy, wallet, v4Eth(l, amount));
    }
  }

  const list = [...tokens.values()].filter((t) => t.buys > 0);

  const ranked = list.map((t) => {
    const unique = t.buyers.size;
    const flow = t.buys / (t.buys + t.sells);
    // recent third of the window vs the earlier two thirds, per unit of time
    const recentRate = t.recentBuyers.size / 1;
    const earlyRate = t.earlyBuyers.size / 2;
    const accel = earlyRate > 0 ? recentRate / earlyRate : recentRate > 0 ? 2 : 0;
    // breadth (how many wallets) dominates; flow and acceleration only count once enough wallets are in
    const confidence = Math.min(1, unique / minWallets);
    const score = Math.round(
      100 * (0.5 * Math.min(1, Math.log1p(unique) / Math.log1p(40)) + confidence * (0.3 * flow + 0.2 * Math.min(1, accel / 2)))
    );
    return {
      token: t.token,
      symbol: "?",
      name: null,
      swarmScore: score,
      isSwarm: unique >= minWallets && flow >= 0.6,
      uniqueBuyers: unique,
      buys: t.buys,
      sells: t.sells,
      buyRatio: Number(flow.toFixed(2)),
      acceleration: Number(accel.toFixed(2)),
      buyVolumeEth: Number(t.buyEth.toFixed(4)),
      sellVolumeEth: Number(t.sellEth.toFixed(4)),
      pools: [...t.pools],
      lastSeconds: Math.max(0, Math.round((to - t.lastBlock) * clock.v)),
    };
  });

  ranked.sort((a, b) => b.swarmScore - a.swarmScore || b.uniqueBuyers - a.uniqueBuyers);
  // names only for the tokens we return: hundreds trade in a window, and the RPC rate-limits bursts
  const top = ranked.slice(0, limit);
  const meta = await tokenMeta(top.map((t) => t.token));
  for (const t of top) {
    const m = meta[t.token] || {};
    t.symbol = m.symbol || "?";
    t.name = m.name || null;
  }

  return {
    chain: CHAIN,
    chainId: CHAIN_ID,
    window: { minutes, fromBlock: from, toBlock: to, blockTimeSeconds: Number(clock.v.toFixed(4)) },
    ethUsd: price ? Number(price.toFixed(2)) : null,
    totals: { swaps, activeTokens: ranked.length, swarms: ranked.filter((r) => r.isSwarm).length },
    tokens: top,
    generatedAt: new Date().toISOString(),
    timing,
  };
}
