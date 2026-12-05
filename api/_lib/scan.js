// Rug Scanner: on-chain risk checks for a Robinhood Chain token, combined into a 0–100 score
// (0 = no red flags found, 100 = almost certainly unsafe). Everything is read from the chain.
import {
  rpc, batch, ethCall, getLogs, SEL, TOPIC, BASES, NATIVE, WETH, USDG, ZERO, BURN, POOL_MANAGER, CHAIN, CHAIN_ID, CHAIN_NAME,
  encAddr, encUint, toBig, toAddr, topicAddr, units, decodeString, isAddress,
  poolTokens, tokenMeta, ethPriceUsd, baseToEth, v4PoolState, blockClock, multicall,
} from "./chain.js";

const WINDOW = 10_000_000; // widest block span the node accepts for a log query
const padTopic = (a) => "0x" + a.slice(2).padStart(64, "0");
/** Resolve to `fallback` if `p` takes longer than `ms`: a scan must finish inside the function's time limit. */
const within = (p, ms, fallback) => Promise.race([p, new Promise((r) => setTimeout(() => r(fallback), ms))]);

const EIP1967_IMPL = "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc";
const EIP1967_BEACON = "0xa3f0ad74e5423aebfd80d3ef4346578335a9a72aeaee59ff6cb3582b35133d50";
const ACCESS_CONTROL = ["2f2ff15d", "91d14854"]; // grantRole, hasRole

// Owner-only powers we look for in the bytecode (selectors verified with keccak256).
const POWERS = {
  mint: { label: "Owner can mint new tokens", sels: ["40c10f19", "a0712d68", "6a627842"] },
  blacklist: { label: "Can blacklist wallets", sels: ["f9f92be4", "44337ea1", "153b0d1e", "455a4396", "ffecf516", "b515566a"] },
  pause: { label: "Can pause transfers", sels: ["8456cb59"] },
  fees: { label: "Can change taxes / fees", sels: ["69fe0e2d", "0b78f9c0", "061c82d0", "0cc835a3", "8b4cee08", "667f6526"] },
  limits: { label: "Can change max tx / wallet limits", sels: ["ec28438a", "ea1644d5"] },
  trading: { label: "Trading can be switched on by owner", sels: ["8a8c523c", "c9567bf9", "c2e5ec04"] },
  upgrade: { label: "Contract is upgradeable", sels: ["3659cfe6", "4f1ef286"] },
};

/** Selectors pushed by PUSH4 (0x63) in the dispatcher. */
function selectorsIn(code) {
  const set = new Set();
  const h = code.slice(2);
  for (let i = 0; i < h.length - 10; i += 2) {
    const op = h.slice(i, i + 2);
    if (op === "63") { set.add(h.slice(i + 2, i + 10)); i += 8; }
    else {
      const n = parseInt(op, 16);
      if (n >= 0x60 && n <= 0x7f) i += (n - 0x5f) * 2; // skip other PUSH data
    }
  }
  return set;
}

/** Run a log filter over the whole chain in node-sized windows (newest first), a few at a time. */
async function wholeChain(filter, head, floor = 0) {
  const wins = [];
  for (let b = head; b >= floor; b -= WINDOW) wins.push([Math.max(floor, b - WINDOW + 1), b]);
  const out = [];
  let tooBig = false;
  await Promise.all(wins.map(async ([a, b]) => {
    try {
      out.push(...await rpc("eth_getLogs", [{ ...filter, fromBlock: "0x" + a.toString(16), toBlock: "0x" + b.toString(16) }]));
    } catch (e) {
      // too many matches or a node timeout on a very busy token: keep what the other windows found
      if (e.tooBig || /timed out|timeout/i.test(e.message || "")) tooBig = true; else throw e;
    }
  }));
  return { logs: out, tooBig };
}

/** First block the token minted in (the public node keeps no historical state, so we use the mint logs). */
async function firstMintBlock(token, head) {
  const { logs } = await wholeChain({ address: token, topics: [TOPIC.transfer, padTopic(ZERO)] }, head);
  return logs.length ? Math.min(...logs.map((l) => Number(BigInt(l.blockNumber)))) : null;
}

/** Transfer logs: the whole history when it fits a sensible budget, else the first and latest stretches. */
async function transferSample(token, head, span = 150000) {
  const filter = { address: token, topics: [TOPIC.transfer] };
  const born = (await within(firstMintBlock(token, head).catch(() => null), 10_000, null)) ?? Math.max(0, head - WINDOW);
  try {
    const logs = await within(getLogs(filter, born, head, WINDOW, { calls: 40 }), 12_000, null);
    if (!logs) throw new Error("history too large");
    return { logs, firstBlock: born, complete: true };
  } catch {
    // too many logs: halve the range, keeping the half nearest the edge we care about
    async function range(a, b, late, depth = 0) {
      try {
        return await rpc("eth_getLogs", [{ ...filter, fromBlock: "0x" + a.toString(16), toBlock: "0x" + b.toString(16) }]);
      } catch (e) {
        if (!e.tooBig || depth > 16 || a >= b) return [];
        const m = Math.floor((a + b) / 2);
        return late ? range(m + 1, b, late, depth + 1) : range(a, m, late, depth + 1);
      }
    }
    const [early, late] = await within(Promise.all([range(born, Math.min(head, born + span), false), range(Math.max(born, head - span), head, true)]), 12_000, [[], []]);
    return { logs: [...early, ...late], firstBlock: born, complete: false };
  }
}

/** Uniswap V4 liquidity for the token: pools pairing it with ETH, WETH or USDG, valued at the deepest pool's price. */
async function v4Pools(token, head, floor, price, pmBalance) {
  // pool keys sort their currencies by address, so each base pairing has exactly one topic layout.
  // Old tokens can have hundreds of pools across months of blocks: look back 3 windows at most, within a time budget.
  floor = Math.max(floor, head - 3 * WINDOW);
  const search = Promise.all([NATIVE, WETH, USDG].map((b) => {
    const [c0, c1] = BigInt(b) < BigInt(token) ? [b, token] : [token, b];
    return wholeChain({ address: POOL_MANAGER, topics: [TOPIC.initV4, null, padTopic(c0), padTopic(c1)] }, head, floor);
  }));
  const found = await within(search, 10_000, null);
  if (!found) return [{ pool: POOL_MANAGER, version: "v4", pools: null, pairedWith: "?", pairedToken: null, pairedAmount: null, liquidityEth: null }];
  const keys = found.flatMap((f) => f.logs).map((l) => ({ id: l.topics[1], c0: topicAddr(l.topics[2]), c1: topicAddr(l.topics[3]) }));
  if (!keys.length) return [];
  const state = await v4PoolState(keys.map((k) => k.id));
  // Price from the deepest base-paired pool; value = the token amount really sitting in the
  // PoolManager at that price (virtual reserves of concentrated ranges would overstate it).
  const deepest = keys.filter((k) => state[k.id].sqrtPriceX96 > 0n).sort((a, b) => (state[b.id].liquidity > state[a.id].liquidity ? 1 : -1))[0];
  if (!deepest) return [];
  const sp = Number(state[deepest.id].sqrtPriceX96) / 2 ** 96;
  const tokenIs0 = deepest.c0 === token;
  const base = tokenIs0 ? deepest.c1 : deepest.c0;
  const baseDec = base === USDG ? 6 : 18;
  const rawPrice = tokenIs0 ? sp * sp : 1 / (sp * sp); // base raw units per token raw unit
  const tokenRaw = Number(pmBalance);
  const baseAmount = (tokenRaw * rawPrice) / 10 ** baseDec;
  const eth = base === USDG ? (price ? baseAmount / price : 0) : baseAmount;
  return [{
    pool: POOL_MANAGER, version: "v4", pools: keys.length,
    pairedWith: base === NATIVE ? "ETH" : base === WETH ? "WETH" : "USDG", pairedToken: base,
    pairedAmount: Number(baseAmount.toFixed(4)), liquidityEth: Number(eth.toFixed(4)),
  }];
}


export async function scanToken(address) {
  if (!isAddress(address)) throw Object.assign(new Error("Not a valid address"), { status: 400 });
  const token = address.toLowerCase();
  const started = Date.now();

  const [code, nameR, symR, decR, supR, ownR, gOwnR, implSlot, beaconSlot] = await batch([
    { method: "eth_getCode", params: [token, "latest"] },
    ethCall(token, SEL.name), ethCall(token, SEL.symbol), ethCall(token, SEL.decimals), ethCall(token, SEL.totalSupply),
    ethCall(token, SEL.owner), ethCall(token, SEL.getOwner),
    { method: "eth_getStorageAt", params: [token, EIP1967_IMPL, "latest"] },
    { method: "eth_getStorageAt", params: [token, EIP1967_BEACON, "latest"] },
  ]);
  if (!code || code === "0x") throw Object.assign(new Error(`No contract at this address on ${CHAIN_NAME}`), { status: 404 });
  if (!supR || !decR) throw Object.assign(new Error("This contract is not an ERC-20 token"), { status: 422 });

  const decimals = Number(toBig(decR));
  const totalSupply = toBig(supR);
  const owner = toAddr(ownR) || toAddr(gOwnR);

  // Proxy (plain or beacon): analyse the implementation's code as well.
  const beacon = beaconSlot && BigInt(beaconSlot) !== 0n ? toAddr(beaconSlot) : null;
  let impl = implSlot && BigInt(implSlot) !== 0n ? toAddr(implSlot) : null;
  if (!impl && beacon) impl = toAddr(await rpc("eth_call", [{ to: beacon, data: "0x5c60da1b" }, "latest"]).catch(() => null));
  let fullCode = code;
  if (impl) fullCode += (await rpc("eth_getCode", [impl, "latest"]).catch(() => "0x")).slice(2);
  const sels = selectorsIn(fullCode);
  const powers = Object.entries(POWERS).filter(([, p]) => p.sels.some((s) => sels.has(s))).map(([k, p]) => ({ key: k, label: p.label }));
  if ((impl || beacon) && !powers.some((p) => p.key === "upgrade")) powers.push({ key: "upgrade", label: POWERS.upgrade.label });
  // Role-based admin (AccessControl): we cannot prove the admin roles were given up.
  const roles = ACCESS_CONTROL.every((s) => sels.has(s));
  const ownerActive = (!!owner && !BURN.has(owner)) || roles;

  let ownerIsContract = false;
  if (owner && ownerActive) ownerIsContract = ((await rpc("eth_getCode", [owner, "latest"]).catch(() => "0x")) || "0x") !== "0x";

  // Holders: everyone seen in the earliest and latest transfers, then their live balances.
  const clock = await blockClock();
  let t = Date.now();
  const sample = await transferSample(token, clock.head);
  const timing = { logs: Date.now() - t };
  // Rank addresses by what they took in (net and gross) and by activity, so large
  // holders are found even when they only appear in one or two transfers.
  const stats = new Map();
  const st = (a) => stats.get(a) || (stats.set(a, { net: 0n, got: 0n, n: 0 }), stats.get(a));
  for (const l of sample.logs) {
    if (l.topics.length < 3) continue;
    const from = topicAddr(l.topics[1]), to = topicAddr(l.topics[2]);
    const v = toBig(l.data);
    st(from).net -= v; st(from).n++;
    st(to).net += v; st(to).got += v; st(to).n++;
  }
  stats.delete(ZERO);
  const entries = [...stats.entries()];
  const by = (f, n) => entries.sort((a, b) => f(b[1], a[1])).slice(0, n).map(([a]) => a);
  const cmp = (x, y) => (x > y ? 1 : x < y ? -1 : 0);
  const candidates = [...new Set([
    ...by((a, b) => cmp(a.net, b.net), 50),
    ...by((a, b) => cmp(a.got, b.got), 25),
    ...by((a, b) => a.n - b.n, 15),
    ...(owner ? [owner] : []),
  ])];
  const balR = await multicall(candidates.map((a) => ({ to: token, data: SEL.balanceOf + encAddr(a) })));
  const balances = candidates.map((a, i) => ({ address: a, balance: toBig(balR[i]) })).filter((h) => h.balance > 0n);
  balances.sort((a, b) => (b.balance > a.balance ? 1 : b.balance < a.balance ? -1 : 0));
  timing.balances = Date.now() - t - timing.logs;

  // Which of the big holders are liquidity pools? (V2/V3 pool contracts, or the V4 PoolManager)
  const top = balances.slice(0, 30);
  const pairs = await poolTokens(top.map((h) => h.address).filter((a) => a !== POOL_MANAGER));
  const pools = top.filter((h) => pairs[h.address] && pairs[h.address].includes(token));
  const price = await ethPriceUsd();

  const poolInfo = [];
  if (pools.length) {
    const others = pools.map((p) => pairs[p.address].find((t) => t !== token));
    const meta = await tokenMeta(others);
    const otherBal = await batch(pools.map((p, i) => ethCall(others[i], SEL.balanceOf + encAddr(p.address))));
    pools.forEach((p, i) => {
      const other = others[i];
      const m = meta[other] || { symbol: "?", decimals: 18 };
      const amount = units(toBig(otherBal[i]), m.decimals);
      const eth = BASES.has(other) ? baseToEth(other, toBig(otherBal[i]), price) : null;
      poolInfo.push({ pool: p.address, version: "v2/v3", pairedWith: m.symbol, pairedToken: other, pairedAmount: Number(amount.toFixed(4)), liquidityEth: eth === null ? null : Number(eth.toFixed(4)) });
    });
  }
  const pmHolder = top.find((h) => h.address === POOL_MANAGER);
  if (pmHolder) {
    t = Date.now();
    poolInfo.push(...await v4Pools(token, clock.head, sample.firstBlock, price, pmHolder.balance).catch(() => []));
    timing.v4 = Date.now() - t;
  }
  const liquidityEth = poolInfo.reduce((s, p) => s + (p.liquidityEth || 0), 0);
  const hasPool = pools.length > 0 || poolInfo.some((p) => p.version === "v4");

  // V2-style pools: how much of the LP supply is burned?
  let lpBurnedPct = null;
  for (const p of pools) {
    const [lpSup, lp0, lpDead] = await batch([
      ethCall(p.address, SEL.totalSupply),
      ethCall(p.address, SEL.balanceOf + encAddr(ZERO)),
      ethCall(p.address, SEL.balanceOf + encAddr("0x000000000000000000000000000000000000dead")),
    ]);
    const sup = toBig(lpSup);
    if (sup > 0n) {
      const pct = Number(((toBig(lp0) + toBig(lpDead)) * 10000n) / sup) / 100;
      lpBurnedPct = Math.max(lpBurnedPct ?? 0, pct);
    }
  }

  // Concentration, ignoring pools, burn addresses and the token contract itself.
  const poolSet = new Set([...pools.map((p) => p.address), POOL_MANAGER]);
  const burned = balances.filter((h) => BURN.has(h.address)).reduce((s, h) => s + h.balance, 0n);
  const circulating = totalSupply - burned;
  const wallets = balances.filter((h) => !poolSet.has(h.address) && !BURN.has(h.address) && h.address !== token);
  const pct = (v) => (circulating > 0n ? Number((v * 10000n) / circulating) / 100 : 0);
  const top10 = wallets.slice(0, 10);
  const top10Pct = pct(top10.reduce((s, h) => s + h.balance, 0n));
  const topHolderPct = top10.length ? pct(top10[0].balance) : 0;

  // Honeypot check: can a real holder send tokens to a fresh wallet, and to the pool (the sell leg)?
  let sim = { tested: false };
  const tester = wallets.find((h) => h.address !== owner) || wallets[0];
  if (tester) {
    const amount = tester.balance / 100n || 1n;
    const fresh = "0x" + "5e11".padEnd(40, "0");
    const toPool = pools[0]?.address || (pmHolder ? POOL_MANAGER : undefined);
    const r = await batch([
      ethCall(token, SEL.transfer + encAddr(fresh) + encUint(amount), tester.address),
      ...(toPool ? [ethCall(token, SEL.transfer + encAddr(toPool) + encUint(amount), tester.address)] : []),
    ], 2, 1);
    const ok = (x) => x !== null && (x === "0x" || toBig(x) === 1n);
    sim = { tested: true, from: tester.address, transferOk: ok(r[0]), sellLegOk: toPool ? ok(r[1]) : null };
  }

  // ---------- score ----------
  const flags = [];
  let score = 0;
  const add = (pts, level, text) => { score += pts; flags.push({ level, text, points: pts }); };

  if (ownerActive && owner && !BURN.has(owner)) add(ownerIsContract ? 8 : 12, "warn", `Ownership not renounced (owner ${owner.slice(0, 8)}…${ownerIsContract ? ", a contract" : ", a wallet"})`);
  else if (ownerActive) add(10, "warn", "Admin roles (AccessControl) can still manage the token");
  else flags.push({ level: "ok", text: "No active owner (renounced or none)", points: 0 });

  for (const p of powers) {
    const live = ownerActive || p.key === "upgrade";
    const pts = { mint: 20, blacklist: 15, pause: 10, fees: 10, limits: 4, trading: 6, upgrade: 15 }[p.key];
    if (live) add(pts, p.key === "limits" || p.key === "trading" ? "warn" : "bad", p.label);
    else flags.push({ level: "ok", text: `${p.label} (but owner is renounced)`, points: 0 });
  }

  const nPools = poolInfo.reduce((n, p) => n + (p.pools || 1), 0) || (pmHolder ? 1 : 0);
  const v4Unmeasured = poolInfo.some((p) => p.version === "v4" && p.liquidityEth == null);
  if (!hasPool && !pmHolder) add(25, "bad", "No liquidity pool found among the largest holders");
  else if (v4Unmeasured && liquidityEth < 2) flags.push({ level: "ok", text: "Liquidity found in Uniswap V4 (value not measured in time)", points: 0 });
  else if (liquidityEth < 2) add(15, "warn", `Thin liquidity: ${liquidityEth.toFixed(2)} ETH`);
  else flags.push({ level: "ok", text: `Liquidity ${liquidityEth.toFixed(1)} ETH across ${nPools} pool(s)`, points: 0 });

  if (top10Pct > 50) add(20, "bad", `Top 10 wallets hold ${top10Pct.toFixed(1)}%`);
  else if (top10Pct > 30) add(10, "warn", `Top 10 wallets hold ${top10Pct.toFixed(1)}%`);
  else flags.push({ level: "ok", text: `Top 10 wallets hold ${top10Pct.toFixed(1)}%`, points: 0 });
  if (topHolderPct > 20) add(10, "warn", `Largest wallet holds ${topHolderPct.toFixed(1)}%`);

  if (sim.tested) {
    if (!sim.transferOk) add(25, "bad", "Transfers between wallets fail in simulation");
    if (sim.sellLegOk === false) add(40, "bad", "Selling into the pool fails in simulation (honeypot)");
    if (sim.transferOk && sim.sellLegOk !== false) flags.push({ level: "ok", text: "Transfer and sell simulation passed", points: 0 });
  }

  score = Math.min(100, score);
  // age from the first mint's block timestamp (blocks are produced on demand, so counts mislead)
  const firstBlk = await rpc("eth_getBlockByNumber", ["0x" + sample.firstBlock.toString(16), false]).catch(() => null);
  const ageHours = firstBlk ? Number(((clock.ts - Number(BigInt(firstBlk.timestamp))) / 3600).toFixed(1)) : null;
  const level = score > 60 ? "HIGH" : score > 30 ? "MEDIUM" : "LOW";

  return {
    chain: CHAIN,
    chainId: CHAIN_ID,
    token,
    name: decodeString(nameR),
    symbol: decodeString(symR),
    decimals,
    totalSupply: units(totalSupply, decimals),
    riskScore: score,
    riskLevel: level,
    flags,
    checks: {
      owner: owner || null,
      ownerRenounced: !ownerActive,
      proxy: impl || beacon ? { implementation: impl, beacon } : null,
      roleBasedAdmin: roles,
      ownerPowers: powers.map((p) => p.label),
      pools: poolInfo,
      liquidityEth: Number(liquidityEth.toFixed(4)),
      liquidityUsd: price ? Number((liquidityEth * price).toFixed(2)) : null,
      lpBurnedPct,
      top10HoldersPct: top10Pct,
      topHolderPct,
      topHolders: top10.map((h) => ({ address: h.address, pct: pct(h.balance) })),
      honeypotSimulation: sim,
      deployedBlock: sample.firstBlock,
      ageHours,
      holderCoverage: sample.complete ? "full history" : "earliest and latest transfers",
    },
    tookMs: Date.now() - started,
    timing,
    disclaimer: "Automated on-chain checks. Not financial advice.",
  };
}
