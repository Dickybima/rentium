// Swarm Radar: reads recent DEX swaps on Elysium and ranks tokens by how many
// distinct wallets are buying them, how one-sided the flow is and whether it is accelerating.
import {
  TOPIC, BASES, WHYPE, USDC, blockClock, getLogs, poolTokens, tokenMeta, hypePriceUsd,
  topicAddr, word, toInt256, units,
} from "./elysium.js";

/**
 * @param {object} opts
 * @param {number} opts.minutes  look-back window (1–60)
 * @param {number} opts.minWallets  unique buyers needed to flag a swarm
 * @param {number} opts.limit  how many tokens to return
 */
export async function swarmRadar({ minutes = 15, minWallets = 8, limit = 15 } = {}) {
  minutes = Math.min(60, Math.max(1, Number(minutes) || 15));
  minWallets = Math.max(2, Number(minWallets) || 8);
  limit = Math.min(50, Math.max(1, Number(limit) || 15));

  const clock = await blockClock();
  const blocks = Math.ceil((minutes * 60) / clock.v);
  const to = clock.head;
  const from = Math.max(0, to - blocks);

  const logs = await getLogs({ topics: [[TOPIC.swapV3, TOPIC.swapV2]] }, from, to, 8000);
  const pools = await poolTokens([...new Set(logs.map((l) => l.address))]);
  const price = await hypePriceUsd();

  const tokens = new Map();
  const third = from + Math.floor((to - from) * (2 / 3));
  let swaps = 0;

  for (const l of logs) {
    const pair = pools[l.address.toLowerCase()];
    if (!pair) continue;
    const [t0, t1] = pair;
    const base0 = BASES.has(t0), base1 = BASES.has(t1);
    if (base0 === base1) continue; // base/base (e.g. USDC/WHYPE) or token/token pools are not token buys
    swaps++;
    const token = base0 ? t1 : t0;
    const base = base0 ? t0 : t1;
    const tokenIs0 = token === t0;

    let tokenOut, baseIn, wallet;
    if (l.topics[0] === TOPIC.swapV3) {
      const a0 = toInt256(word(l.data, 0)), a1 = toInt256(word(l.data, 1));
      const tokenDelta = tokenIs0 ? a0 : a1; // pool's perspective: negative = pool paid out
      const baseDelta = tokenIs0 ? a1 : a0;
      tokenOut = tokenDelta < 0n;
      baseIn = baseDelta > 0n ? baseDelta : -baseDelta;
      wallet = topicAddr(l.topics[2]); // recipient
    } else {
      const a0In = BigInt("0x" + word(l.data, 0)), a1In = BigInt("0x" + word(l.data, 1));
      const a0Out = BigInt("0x" + word(l.data, 2)), a1Out = BigInt("0x" + word(l.data, 3));
      tokenOut = tokenIs0 ? a0Out > 0n : a1Out > 0n;
      baseIn = tokenIs0 ? (a1In || a1Out) : (a0In || a0Out);
      wallet = topicAddr(l.topics[2]); // to
    }

    let t = tokens.get(token);
    if (!t) {
      t = { token, buys: 0, sells: 0, buyers: new Set(), recentBuyers: new Set(), earlyBuyers: new Set(), buyHype: 0, sellHype: 0, pools: new Set(), lastBlock: 0 };
      tokens.set(token, t);
    }
    t.pools.add(l.address.toLowerCase());
    const bn = Number(BigInt(l.blockNumber));
    t.lastBlock = Math.max(t.lastBlock, bn);
    const hype = base === WHYPE ? units(baseIn, 18) : base === USDC && price ? units(baseIn, 6) / price : 0;
    if (tokenOut) {
      t.buys++;
      t.buyers.add(wallet);
      (bn >= third ? t.recentBuyers : t.earlyBuyers).add(wallet);
      t.buyHype += hype;
    } else {
      t.sells++;
      t.sellHype += hype;
    }
  }

  const list = [...tokens.values()].filter((t) => t.buys > 0);
  const meta = await tokenMeta(list.map((t) => t.token));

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
    const m = meta[t.token] || {};
    return {
      token: t.token,
      symbol: m.symbol || "?",
      name: m.name || null,
      swarmScore: score,
      isSwarm: unique >= minWallets && flow >= 0.6,
      uniqueBuyers: unique,
      buys: t.buys,
      sells: t.sells,
      buyRatio: Number(flow.toFixed(2)),
      acceleration: Number(accel.toFixed(2)),
      buyVolumeHype: Number(t.buyHype.toFixed(4)),
      sellVolumeHype: Number(t.sellHype.toFixed(4)),
      pools: [...t.pools],
      lastSeconds: Math.max(0, Math.round((to - t.lastBlock) * clock.v)),
    };
  });

  ranked.sort((a, b) => b.swarmScore - a.swarmScore || b.uniqueBuyers - a.uniqueBuyers);

  return {
    chain: "elysium",
    chainId: 99901,
    window: { minutes, fromBlock: from, toBlock: to, blockTimeSeconds: Number(clock.v.toFixed(4)) },
    hypeUsd: price ? Number(price.toFixed(4)) : null,
    totals: { swaps, activeTokens: ranked.length, swarms: ranked.filter((r) => r.isSwarm).length },
    tokens: ranked.slice(0, limit),
    generatedAt: new Date().toISOString(),
  };
}
