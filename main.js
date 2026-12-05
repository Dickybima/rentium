// Rentium site. Every number comes from the live API (/api/radar, /api/scan, /api/mcp).
// One script for all pages: each block only runs when its elements exist on the page.
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const short = (a) => (a ? a.slice(0, 6) + "…" + a.slice(-4) : "–");
  const fmt = (n, d = 0) => Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d });
  const compact = (n) => Number(n || 0).toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 2 });
  const ago = (s) => (s < 60 ? `${s}s ago` : s < 3600 ? `${Math.round(s / 60)}m ago` : `${(s / 3600).toFixed(1)}h ago`);
  const ORIGIN = location.origin.startsWith("http") ? location.origin : "https://www.rentium.network";
  const MCP_URL = ORIGIN + "/api/mcp";
  const EXPLORER = "https://robinhoodchain.blockscout.com";
  const PAGE = document.body.dataset.page || "home";
  const scanHref = (addr) => `scanner.html?scan=${addr}`;
  const addrLink = (a, label) => `<a href="${EXPLORER}/address/${esc(a)}" target="_blank" rel="noopener">${esc(label || short(a))}</a>`;

  async function api(path, opts) {
    const r = await fetch(ORIGIN + path, { headers: { accept: "application/json" }, ...opts });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || `Request failed (${r.status})`);
    return d;
  }

  /* ---------- nav ---------- */
  $("#navToggle")?.addEventListener("click", () => $("#navLinks").classList.toggle("is-open"));

  /* ---------- copy buttons ---------- */
  function copy(btn, text) {
    navigator.clipboard?.writeText(text).catch(() => {});
    const old = btn.textContent;
    btn.textContent = "copied";
    setTimeout(() => (btn.textContent = old), 1200);
  }
  $$("[data-mcp-url]").forEach((el) => (el.textContent = MCP_URL));
  $$("[data-copy-mcp]").forEach((b) => b.addEventListener("click", () => copy(b, MCP_URL)));
  $$("[data-copy]").forEach((b) => b.addEventListener("click", () => copy(b, b.dataset.copy)));

  /* ---------- live radar data, shared by every widget on the page ---------- */
  const needsRadar = ["#ticker", "#statSwaps", "#blips", "#radarTable", "#topSwarms", "#scanSuggest", "#termBody"].some((s) => $(s));
  let radar = null;
  const listeners = [];
  const onRadar = (fn) => { listeners.push(fn); if (radar) fn(radar); };
  const params = { minutes: 15, minWallets: 8, limit: PAGE === "radar" ? 50 : 12 };
  let loading = false;

  async function refreshRadar() {
    if (loading) return;
    loading = true;
    const status = $("#feedStatus");
    if (status && radar) status.textContent = "updating…";
    try {
      radar = await api(`/api/radar?minutes=${params.minutes}&minWallets=${params.minWallets}&limit=${params.limit}`);
      listeners.forEach((fn) => fn(radar));
      if (status) status.textContent = `updated ${new Date(radar.generatedAt).toLocaleTimeString()}`;
    } catch (e) {
      if (status) status.textContent = "radar unavailable, retrying";
    } finally {
      loading = false;
    }
  }
  let timer = null;
  const startTimer = () => { clearInterval(timer); timer = setInterval(refreshRadar, 20000); };
  if (needsRadar) { refreshRadar(); startTimer(); }

  /* ---------- ticker ---------- */
  if ($("#ticker")) onRadar((r) => {
    const items = [
      `<span><b>ETH</b> <em>$${fmt(r.ethUsd || 0, 2)}</em></span>`,
      `<span><b>BLOCK</b> <em>#${fmt(r.window.toBlock)}</em></span>`,
      ...r.tokens.slice(0, 15).map((t) =>
        t.isSwarm
          ? `<span><b>SWARM</b> ${esc(t.symbol)} <em>· ${t.uniqueBuyers} wallets / ${r.window.minutes}m · score ${t.swarmScore}</em></span>`
          : `<span><b>${esc(t.symbol)}</b> <em>· ${t.buys} buys / ${t.sells} sells · ${fmt(t.buyVolumeEth, 2)} ETH in</em></span>`
      ),
    ].join("");
    $("#ticker").innerHTML = items + items;
  });

  /* ---------- stats ---------- */
  function countTo(el, end, d = 0, prefix = "") {
    if (!el) return;
    const start = Number(el.dataset.v || 0), t0 = performance.now();
    el.dataset.v = end;
    const step = (t) => {
      const p = Math.min((t - t0) / 900, 1);
      el.textContent = prefix + fmt(start + (end - start) * (1 - Math.pow(1 - p, 3)), d);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  onRadar((r) => {
    countTo($("#statSwaps"), r.totals.swaps);
    countTo($("#statTokens"), r.totals.activeTokens);
    countTo($("#statSwarms"), r.totals.swarms);
    countTo($("#statHype"), r.ethUsd || 0, 2, "$");
    if ($("#statBlock")) $("#statBlock").textContent = "#" + fmt(r.window.toBlock);
  });

  /* ---------- home: top swarms ---------- */
  if ($("#topSwarms")) onRadar((r) => {
    $("#topSwarms").innerHTML = r.tokens.slice(0, 6).map((t, i) => `
      <a class="swarm-card" href="${scanHref(t.token)}">
        <div class="swarm-card__top"><span class="muted">#${i + 1}</span>${t.isSwarm ? '<span class="badge badge--hot">SWARM</span>' : ""}</div>
        <div class="swarm-card__sym">${esc(t.symbol)}</div>
        <div class="swarm-card__score"><b>${t.swarmScore}</b><span>/100</span></div>
        <div class="bar"><i style="width:${t.swarmScore}%"></i></div>
        <div class="swarm-card__meta">${t.uniqueBuyers} wallets · ${t.buys}/${t.sells} buys/sells · ${fmt(t.buyVolumeEth, 2)} ETH</div>
      </a>`).join("") || '<div class="empty">No token swaps in this window.</div>';
  });

  /* ---------- home: terminal replays real API calls ---------- */
  const term = $("#termBody");
  if (term) {
    const line = (html) => {
      const row = document.createElement("div");
      row.innerHTML = html || "&nbsp;";
      term.appendChild(row);
      while (term.scrollHeight > term.clientHeight && term.firstChild) term.firstChild.remove();
      return row;
    };
    const type = async (cmd) => {
      const row = line('<span class="t-acc">$</span> <span class="typed"></span><span class="cursor"></span>');
      const typed = $(".typed", row);
      for (const ch of cmd) { typed.textContent += ch; await sleep(18 + Math.random() * 30); }
      await sleep(300);
      $(".cursor", row).remove();
    };
    const pad = (s, n) => esc(String(s).slice(0, n).padEnd(n));
    (async function run() {
      while (true) {
        term.innerHTML = "";
        await type("rentium radar --minutes 15");
        const r = radar || (await new Promise((res) => onRadar(res)));
        line(`<span class="t-mut">- ${fmt(r.totals.swaps)} swaps · ${r.totals.activeTokens} tokens · block #${fmt(r.window.toBlock)}</span>`);
        line("");
        for (const t of r.tokens.slice(0, 4)) {
          line(`${t.isSwarm ? '<span class="t-acc">SWARM</span>' : '<span class="t-mut">     </span>'} ${pad(t.symbol, 10)} ${pad(t.uniqueBuyers + " wallets", 11)} score <b>${t.swarmScore}</b>`);
          await sleep(140);
        }
        const pick = r.tokens[0];
        if (pick) {
          line("");
          await type(`rentium scan ${short(pick.token)}`);
          const wait = line('<span class="t-mut">- running on-chain checks…</span>');
          try {
            const s = await api("/api/scan?address=" + pick.token);
            wait.innerHTML = `<span class="t-mut">- ${esc(s.symbol)}: ${s.flags.length} checks in ${(s.tookMs / 1000).toFixed(1)}s</span>`;
            line(`  ownership       ${s.checks.ownerRenounced ? "renounced" : "owner active"}`);
            line(`  liquidity       ${fmt(s.checks.liquidityEth, 2)} ETH`);
            line(`  top 10 holders  ${s.checks.top10HoldersPct}%`);
            line(`  sell sim        ${s.checks.honeypotSimulation.sellLegOk === false ? "blocked" : s.checks.honeypotSimulation.tested ? "ok" : "n/a"}`);
            line(`  <b>risk score</b>      <b>${s.riskScore}/100 · ${s.riskLevel}</b>`);
          } catch (e) {
            wait.innerHTML = `<span class="t-mut">- ${esc(e.message)}</span>`;
          }
        }
        line("");
        line('<span class="t-acc">$</span> <span class="cursor"></span>');
        await sleep(9000);
      }
    })();
  }

  /* ---------- radar page: radar + feed ---------- */
  const blips = $("#blips"), feed = $("#feed");
  const angleOf = (addr) => (parseInt(addr.slice(2, 8), 16) / 0xffffff) * Math.PI * 2;
  if (blips) onRadar((r) => {
    blips.innerHTML = "";
    for (const t of r.tokens.slice(0, 20)) {
      const ang = angleOf(t.token);
      const rad = 44 - (t.swarmScore / 100) * 36; // hotter tokens sit closer to the centre
      const b = document.createElement("a");
      b.className = "blip" + (t.isSwarm ? " blip--hot" : "");
      b.href = scanHref(t.token);
      b.title = `${t.symbol}: score ${t.swarmScore}`;
      b.style.left = 50 + Math.cos(ang) * rad + "%";
      b.style.top = 50 + Math.sin(ang) * rad + "%";
      if (t.isSwarm || t.swarmScore >= 60) b.innerHTML = `<span>${esc(t.symbol)}</span>`;
      blips.appendChild(b);
    }
  });
  if (feed) onRadar((r) => {
    feed.innerHTML = r.tokens.slice(0, 8).map((t) => `
      <li>
        <a class="feed__item" href="${scanHref(t.token)}">
          <b>${esc(t.symbol)}</b> <span class="${t.isSwarm ? "hot" : ""}">${t.isSwarm ? "SWARM " : ""}score ${t.swarmScore}</span>
          <small>${t.uniqueBuyers} wallets · ${t.buys} buys / ${t.sells} sells · ${fmt(t.buyVolumeEth, 2)} ETH</small>
        </a>
      </li>`).join("") || "<li><small>No token swaps in this window.</small></li>";
  });

  /* ---------- radar page: controls + sortable table ---------- */
  const table = $("#radarTable");
  if (table) {
    let sortKey = "rank", dir = 1;
    const render = () => {
      if (!radar) return;
      const rows = radar.tokens.map((t, i) => ({ ...t, rank: i + 1 }));
      rows.sort((a, b) => {
        const x = a[sortKey], y = b[sortKey];
        return (typeof x === "string" ? x.localeCompare(y) : x - y) * dir;
      });
      $$("th", table).forEach((th) => th.classList.toggle("is-sorted", th.dataset.k === sortKey));
      $("tbody", table).innerHTML = rows.map((t) => `
        <tr class="${t.isSwarm ? "is-swarm" : ""}">
          <td class="num muted">${t.rank}</td>
          <td><div class="tok"><b>${esc(t.symbol)}</b>${t.isSwarm ? ' <span class="badge badge--hot">SWARM</span>' : ""}<small>${addrLink(t.token)}</small></div></td>
          <td class="num"><div class="score"><b>${t.swarmScore}</b><div class="bar"><i style="width:${t.swarmScore}%"></i></div></div></td>
          <td class="num">${t.uniqueBuyers}</td>
          <td class="num">${t.buys}</td>
          <td class="num">${t.sells}</td>
          <td class="num">${Math.round(t.buyRatio * 100)}%</td>
          <td class="num">${t.acceleration.toFixed(2)}</td>
          <td class="num">${fmt(t.buyVolumeEth, 2)}</td>
          <td class="num">${fmt(t.sellVolumeEth, 2)}</td>
          <td class="num muted">${ago(t.lastSeconds)}</td>
          <td><a class="btn btn--ghost btn--sm" href="${scanHref(t.token)}">Scan</a></td>
        </tr>`).join("") || '<tr><td colspan="12" class="empty">No token swaps in this window.</td></tr>';
    };
    onRadar(render);
    $$("th[data-k]", table).forEach((th) => th.addEventListener("click", () => {
      const k = th.dataset.k;
      if (k === sortKey) dir = -dir;
      else { sortKey = k; dir = k === "rank" || k === "symbol" || k === "lastSeconds" ? 1 : -1; }
      render();
    }));
    const reload = () => {
      params.minutes = Number($("#rWindow").value);
      params.minWallets = Number($("#rMin").value);
      $("tbody", table).innerHTML = '<tr><td colspan="12" class="empty">Loading…</td></tr>';
      refreshRadar();
    };
    $("#rWindow").addEventListener("change", reload);
    $("#rMin").addEventListener("change", reload);
    $("#rRefresh").addEventListener("click", refreshRadar);
    $("#rAuto").addEventListener("change", (e) => (e.target.checked ? startTimer() : clearInterval(timer)));
  }

  /* ---------- scanner ---------- */
  if ($("#scanSuggest")) onRadar((r) => {
    $("#scanSuggest").innerHTML = r.tokens.slice(0, 5).map((t) => `<button type="button" class="chip" data-token="${esc(t.token)}">${esc(t.symbol)}</button>`).join("");
    $$("#scanSuggest .chip").forEach((c) => c.addEventListener("click", () => startScan(c.dataset.token)));
  });

  const card = $("#scanCard");
  const RECENT_KEY = "rentium.recentScans";
  const loadRecent = () => { try { return JSON.parse(localStorage.getItem(RECENT_KEY)) || []; } catch { return []; } };
  function saveRecent(s) {
    try {
      const list = [{ token: s.token, symbol: s.symbol, score: s.riskScore }, ...loadRecent().filter((x) => x.token !== s.token)].slice(0, 6);
      localStorage.setItem(RECENT_KEY, JSON.stringify(list));
    } catch {}
    renderRecent();
  }
  function renderRecent() {
    const el = $("#scanRecent");
    if (!el) return;
    const list = loadRecent();
    if (!list.length) return;
    el.innerHTML = list.map((x) => `<button type="button" class="chip" data-token="${esc(x.token)}">${esc(x.symbol || short(x.token))} · ${Number(x.score)}</button>`).join("");
    $$(".chip", el).forEach((c) => c.addEventListener("click", () => startScan(c.dataset.token)));
  }
  renderRecent();

  function setGauge(score) {
    const fg = $("#gaugeFg");
    const color = score === null ? "var(--line-2)" : score > 60 ? "var(--bad-c)" : score > 30 ? "var(--warn-c)" : "var(--ok-c)";
    fg.style.stroke = color;
    // keep a visible arc even at 0 so a clean token doesn't look like a failed load
    fg.style.strokeDashoffset = 314.16 * (1 - (score === null ? 0 : Math.max(score, 3)) / 100);
    $(".gauge").style.setProperty("--gauge-tint", score === null ? "transparent" : color);
    $("#scanScore").style.color = score === null ? "" : color;
    return color;
  }

  const kv = (k, v) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
  const yes = (ok, good = "yes", bad = "no") => (ok ? `<span class="good">${good}</span>` : `<span class="bad">${bad}</span>`);
  const ALL_POWERS = ["Owner can mint new tokens", "Can blacklist wallets", "Can pause transfers", "Can change taxes / fees", "Can change max tx / wallet limits", "Trading can be switched on by owner", "Contract is upgradeable"];

  function renderDetail(s) {
    if (!$("#scanDetail")) return;
    const c = s.checks;
    const fill = (id, html) => { const el = $(id); el.classList.remove("empty"); el.innerHTML = html; };
    fill("#dContract",
      kv("name", esc(s.name || "–")) + kv("symbol", esc(s.symbol || "–")) + kv("address", addrLink(s.token)) +
      kv("decimals", Number(s.decimals)) + kv("total supply", compact(s.totalSupply)) +
      kv("deployed", c.deployedBlock ? `block #${fmt(c.deployedBlock)}` : "–") + kv("age", c.ageHours != null ? (c.ageHours > 48 ? `${fmt(c.ageHours / 24, 1)} days` : `${fmt(c.ageHours, 1)} h`) : "–") +
      kv("proxy", c.proxy ? `yes · ${c.proxy.implementation ? "impl " + addrLink(c.proxy.implementation) : "beacon " + addrLink(c.proxy.beacon)}` : "no"));
    const owned = new Set(c.ownerPowers || []);
    fill("#dOwner",
      kv("owner", c.owner ? addrLink(c.owner) : "none") + kv("renounced", yes(c.ownerRenounced)) + kv("admin roles", c.roleBasedAdmin ? '<span class="bad">yes</span>' : '<span class="good">no</span>') +
      `<ul class="powers">${ALL_POWERS.map((p) => `<li class="${owned.has(p) ? "bad" : "good"}"><span>${owned.has(p) ? "found" : "not found"}</span>${p}</li>`).join("")}</ul>`);
    fill("#dLiq",
      kv("total", `${fmt(c.liquidityEth, 2)} ETH${c.liquidityUsd ? " · $" + fmt(c.liquidityUsd) : ""}`) +
      kv("pools", (c.pools || []).reduce((n, p) => n + (p.pools || 1), 0)) + kv("LP burned", c.lpBurnedPct != null ? Number(c.lpBurnedPct) + "%" : "n/a (V3 or unknown)") +
      ((c.pools || []).length ? `<div class="mini-table">${c.pools.map((p) => `<div><span>${p.version === "v4" ? `${addrLink(p.pool, "Uniswap V4")} · ${Number(p.pools || 1)} pool(s) · ${esc(p.pairedWith)}` : `${addrLink(p.pool)} · ${esc(p.pairedWith)}`}</span><b>${p.liquidityEth == null ? "–" : fmt(p.liquidityEth, 2) + " ETH"}</b></div>`).join("")}</div>` : ""));
    const sim = c.honeypotSimulation || {};
    fill("#dSim", sim.tested
      ? kv("tested from", addrLink(sim.from)) + kv("transfer to new wallet", yes(sim.transferOk, "passed", "failed")) + kv("sell into pool", sim.sellLegOk == null ? "no pool" : yes(sim.sellLegOk, "passed", "failed"))
      : '<p class="muted small">Not tested: no holder with a balance was found to simulate from.</p>');
    const maxPct = Math.max(Number(c.topHolderPct) || 1, 1);
    fill("#dHolders",
      kv("top 10 hold", (c.top10HoldersPct ?? "–") + "%") + kv("largest wallet", (c.topHolderPct ?? "–") + "%") +
      `<div class="holders">${(c.topHolders || []).map((h, i) => `<div class="holder"><span class="muted">${i + 1}</span>${addrLink(h.address)}<div class="bar"><i style="width:${Math.min(100, (Number(h.pct) / maxPct) * 100)}%"></i></div><b>${Number(h.pct)}%</b></div>`).join("")}</div>` +
      `<p class="muted small">Coverage: ${esc(c.holderCoverage || "–")}</p>`);
  }

  let scanSeq = 0;
  async function startScan(address) {
    address = String(address || "").trim();
    if (!/^0x[0-9a-fA-F]{40}$/.test(address)) {
      $("#scanError").textContent = "Enter a token contract address (0x followed by 40 hex characters).";
      return;
    }
    $("#scanInput").value = address;
    $("#scanError").textContent = "";
    const seq = ++scanSeq;
    card.classList.add("is-loading");
    $("#scanToken").textContent = short(address);
    $("#scanName").textContent = "scanning on-chain…";
    $("#scanScore").textContent = "…";
    setGauge(null);
    $("#scanVerdict").textContent = "SCANNING";
    $("#scanVerdict").style.background = "var(--line-2)";
    $("#riskList").innerHTML = "<li><span>Reading contract, holders and pools</span><span>10–30s</span></li>";
    $$("#scanDetail .panel > div:last-child").forEach((el) => { el.classList.add("empty"); el.textContent = "scanning…"; });
    history.replaceState(null, "", "?scan=" + address);
    try {
      const s = await api("/api/scan?address=" + address);
      if (seq !== scanSeq) return;
      $("#scanToken").textContent = s.symbol || short(address);
      $("#scanName").innerHTML = `${esc(s.name || "")} · ${addrLink(s.token)}`;
      $("#scanScore").textContent = s.riskScore;
      const color = setGauge(s.riskScore);
      $("#scanVerdict").textContent = s.riskLevel + " RISK";
      $("#scanVerdict").style.background = color;
      const cls = { ok: "good", warn: "mid", bad: "bad" };
      $("#riskList").innerHTML = s.flags.map((f) => `<li><span class="${cls[f.level]}">${esc(f.text)}</span><span>${f.points ? "+" + Number(f.points) : "ok"}</span></li>`).join("") +
        `<li><span>Scan time</span><span>${(s.tookMs / 1000).toFixed(1)}s</span></li>`;
      renderDetail(s);
      saveRecent(s);
    } catch (e) {
      if (seq !== scanSeq) return;
      $("#scanScore").textContent = "–";
      $("#scanVerdict").textContent = "NO RESULT";
      $("#riskList").innerHTML = "";
      $("#scanName").textContent = "";
      $("#scanError").textContent = e.message;
      $$("#scanDetail .panel > div:last-child").forEach((el) => (el.textContent = "–"));
    } finally {
      if (seq === scanSeq) card.classList.remove("is-loading");
    }
  }
  if ($("#scanForm")) {
    $("#scanForm").addEventListener("submit", (e) => { e.preventDefault(); startScan($("#scanInput").value); });
    const fromUrl = new URLSearchParams(location.search).get("scan");
    if (fromUrl) startScan(fromUrl);
  }

  /* ---------- marketplace ---------- */
  const AGENTS = [
    { n: "Swarm Radar", tool: "swarm_radar", c: "signals", href: "radar.html", live: true,
      d: "Ranks tokens by how many distinct wallets are buying them right now, from live DEX swaps.",
      io: "minutes, minWallets, limit → ranked tokens with swarm score" },
    { n: "Rug Scanner", tool: "scan_token", c: "security", href: "scanner.html", live: true,
      d: "On-chain risk checks for any token: owner powers, liquidity, holders, sell simulation. 0–100 score.",
      io: "address → risk score, flags, full report" },
    { n: "Whale Tracker", c: "signals", d: "Follow the largest wallets and see their entries as they happen." },
    { n: "Holder X-Ray", c: "analytics", d: "Map holder clusters and wallets funded from the same source." },
    { n: "Exit Planner", c: "execution", d: "Take-profit levels driven by swarm decay." },
  ];
  if ($("#market")) {
    const renderMarket = (f) => {
      $("#market").innerHTML = AGENTS.filter((a) => f === "all" || (f === "live" ? a.live : a.c === f)).map((a) => `
        <article class="agent${a.live ? "" : " agent--soon"}">
          <div class="agent__top">
            <div><div class="agent__name">${a.n}</div><div class="agent__by">${a.live ? "by @rentium · MCP tool <code>" + a.tool + "</code>" : "by @rentium"}</div></div>
          </div>
          <p>${a.d}</p>
          ${a.io ? `<div class="agent__io"><span>in / out</span>${esc(a.io)}</div>` : ""}
          <div class="agent__meta"><span class="tag">#${a.c}</span>${a.live ? `<a class="agent__open" href="${a.href}">Open →</a>` : '<span class="agent__price">Coming soon</span>'}</div>
        </article>`).join("") || '<div class="empty">No agents in this category yet.</div>';
    };
    renderMarket("all");
    $$("#filters .chip").forEach((c) => c.addEventListener("click", () => {
      $$("#filters .chip").forEach((x) => x.classList.remove("is-active"));
      c.classList.add("is-active");
      renderMarket(c.dataset.f);
    }));
  }

  /* ---------- connect: client snippets ---------- */
  if ($("#tabs")) {
    const SNIPPETS = {
      claude: {
        file: "Claude: Settings → Connectors → Add custom connector",
        raw: `# Claude (web & desktop): add a custom connector with this URL\n${MCP_URL}\n\n# Claude Code\nclaude mcp add --transport http rentium ${MCP_URL}`,
      },
      cursor: { file: ".cursor/mcp.json", raw: `{\n  "mcpServers": {\n    "rentium": {\n      "url": "${MCP_URL}"\n    }\n  }\n}` },
      vscode: { file: ".vscode/mcp.json", raw: `{\n  "servers": {\n    "rentium": {\n      "type": "http",\n      "url": "${MCP_URL}"\n    }\n  }\n}` },
      desktop: {
        file: "any client config (stdio bridge)",
        raw: `{\n  "mcpServers": {\n    "rentium": {\n      "command": "npx",\n      "args": ["-y", "mcp-remote", "${MCP_URL}"]\n    }\n  }\n}`,
      },
      api: {
        file: "REST API",
        raw: `# live swarm ranking (last 15 minutes)\ncurl "${ORIGIN}/api/radar?minutes=15&minWallets=8"\n\n# rug scan a token\ncurl "${ORIGIN}/api/scan?address=0x..."`,
      },
    };
    const highlight = (src) => esc(src).replace(/^(#.*)$/gm, '<span class="c">$1</span>').replace(/(&quot;[^&]*?&quot;)(\s*:)/g, '<span class="k">$1</span>$2');
    let current = "claude";
    const renderCode = (t) => { current = t; $("#codeFile").textContent = SNIPPETS[t].file; $("#codeBody").innerHTML = highlight(SNIPPETS[t].raw); };
    renderCode("claude");
    $$("#tabs .tab").forEach((b) => b.addEventListener("click", () => {
      $$("#tabs .tab").forEach((x) => x.classList.remove("is-active"));
      b.classList.add("is-active");
      renderCode(b.dataset.t);
    }));
    $("#codeCopy").addEventListener("click", (e) => copy(e.currentTarget, SNIPPETS[current].raw));
  }

  /* ---------- background: a swarm of squares drifting right and shrinking, like the logo ---------- */
  const cv = $("#swarmBg");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (cv && cv.getContext) {
    const ctx = cv.getContext("2d");
    let W = 0, H = 0, dpr = 1, sq = [];
    const mouse = { x: -999, y: -999 };
    const COLORS = [[124, 92, 255], [34, 211, 238], [244, 114, 182], [255, 255, 255]];
    const spawn = (x) => ({
      x: x ?? Math.random() * W,
      y: Math.random() * H,
      s: 4 + Math.random() * 10,
      v: 0.12 + Math.random() * 0.35,
      wob: Math.random() * Math.PI * 2,
      c: COLORS[Math.random() < 0.5 ? 0 : Math.random() < 0.6 ? 1 : Math.random() < 0.5 ? 2 : 3],
    });
    const resize = () => {
      dpr = Math.min(2, devicePixelRatio || 1);
      W = innerWidth; H = innerHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(90, (W * H) / 16000));
      sq = Array.from({ length: n }, () => spawn());
    };
    resize();
    addEventListener("resize", resize);
    addEventListener("pointermove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      for (const p of sq) {
        if (!still) {
          p.x += p.v;
          p.wob += 0.01;
          p.y += Math.sin(p.wob) * 0.15;
          if (p.x > W + 20) Object.assign(p, spawn(-20));
        }
        const t = p.x / W; // shrink and fade as it travels right
        const size = p.s * (1 - 0.6 * Math.max(0, Math.min(1, t)));
        const dx = p.x - mouse.x, dy = p.y - mouse.y;
        const near = Math.max(0, 1 - Math.hypot(dx, dy) / 160);
        const a = (0.10 + 0.22 * (1 - t)) + near * 0.6;
        ctx.fillStyle = `rgba(${p.c[0]},${p.c[1]},${p.c[2]},${Math.min(0.9, a)})`;
        ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
      }
      if (!still) requestAnimationFrame(draw);
    };
    draw();
  }

  /* ---------- reveal sections on scroll ---------- */
  if ("IntersectionObserver" in window && !still) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
    $$("main > section:not(.hero):not(.page-head)").forEach((s) => { s.classList.add("reveal"); io.observe(s); });
  }

  /* ---------- connect: live MCP test ---------- */
  $("#mcpTest")?.addEventListener("click", async (e) => {
    const out = $("#mcpOut"), btn = e.currentTarget;
    btn.disabled = true;
    out.textContent = "connecting…";
    const rpc = (id, method, params) => api("/api/mcp", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
    });
    try {
      const t0 = performance.now();
      const init = await rpc(1, "initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "rentium-web-test", version: "1" } });
      const list = await rpc(2, "tools/list", {});
      const ms = Math.round(performance.now() - t0);
      out.innerHTML = [
        `<span class="c"># connected in ${ms} ms</span>`,
        `server    ${esc(init.result.serverInfo.name)} ${esc(init.result.serverInfo.version)}`,
        `protocol  ${esc(init.result.protocolVersion)}`,
        "",
        `<span class="c"># ${list.result.tools.length} tools available</span>`,
        ...list.result.tools.map((t) => `<span class="k">${esc(t.name)}</span>  ${esc(t.title || "")}\n  args: ${esc(Object.keys(t.inputSchema.properties || {}).join(", ") || "none")}`),
      ].join("\n");
    } catch (err) {
      out.textContent = "failed: " + err.message;
    } finally {
      btn.disabled = false;
    }
  });

  /* ---------- agent chat ---------- */
  const agentLog = $("#agentLog");
  if (agentLog) {
    const CA_RE = /0x[0-9a-fA-F]{40}/;
    const HIST_KEY = "rentium.agentChat";

    const scroll = () => { agentLog.scrollTop = agentLog.scrollHeight; };
    function bubble(who, html, save = true) {
      const el = document.createElement("div");
      el.className = `msg msg--${who}`;
      el.innerHTML = html;
      agentLog.appendChild(el);
      scroll();
      if (save) {
        try {
          const h = JSON.parse(sessionStorage.getItem(HIST_KEY) || "[]");
          h.push([who, html]);
          sessionStorage.setItem(HIST_KEY, JSON.stringify(h.slice(-40)));
        } catch {}
      }
      return el;
    }
    const typing = (text) => bubble("bot", `<div class="typing"><i></i><i></i><i></i><span>${esc(text)}</span></div>`, false);

    const HELP = `<p>I read the chain live. Try:</p>
      <ul class="msg__list">
        <li><b>Paste a token CA</b> (0x…) and I'll scan it: risk score, owner powers, liquidity, holders and a sell simulation.</li>
        <li><b>"Who is buying right now?"</b> for the top swarms of the last 15 minutes.</li>
        <li><b>"Top swarms in the last 5 minutes"</b> to change the window (5, 15, 30 or 60).</li>
      </ul>`;

    function ageText(h) { return h == null ? "unknown" : h > 48 ? `${fmt(h / 24, 1)} days` : `${fmt(h, 1)} hours`; }

    function summarize(s) {
      const c = s.checks;
      const bad = s.flags.filter((f) => f.points > 0).sort((a, b) => b.points - a.points);
      const contractClean = c.ownerRenounced && !(c.ownerPowers || []).length && !c.proxy;
      const sim = c.honeypotSimulation || {};
      let t = `<b>${esc(s.name || s.symbol || "This token")}</b> scores <b>${s.riskScore}/100</b>, <b>${esc(s.riskLevel)}</b> risk. `;
      if (sim.sellLegOk === false) t += "The sell simulation failed: this behaves like a <b>honeypot</b>. ";
      else if (contractClean) t += "The contract looks clean: owner renounced and no dangerous owner powers found. ";
      else if (!c.ownerRenounced && (c.ownerPowers || []).length) t += `The owner is still active and can: ${c.ownerPowers.map(esc).join(", ").toLowerCase()}. `;
      else if (!c.ownerRenounced) t += "Ownership is not renounced. ";
      if (bad.length) t += `Main concerns: ${bad.slice(0, 3).map((f) => esc(f.text.charAt(0).toLowerCase() + f.text.slice(1))).join("; ")}.`;
      else t += "No red flags found right now. That is not a guarantee, always do your own research.";
      return t;
    }

    function scanReply(s) {
      const c = s.checks;
      const color = s.riskScore > 60 ? "var(--bad-c)" : s.riskScore > 30 ? "var(--warn-c)" : "var(--ok-c)";
      const cls = { ok: "good", warn: "mid", bad: "bad" };
      const sim = c.honeypotSimulation || {};
      const row = (k, v) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
      const top = (c.topHolders || []).slice(0, 3).map((h, i) => `${i + 1}. ${addrLink(h.address)} · ${Number(h.pct)}%`).join("<br/>");
      return `
        <div class="rep">
          <div class="rep__top">
            <div><div class="rep__sym">${esc(s.symbol || "?")}</div><div class="muted small">${esc(s.name || "")} · ${addrLink(s.token)}</div></div>
            <div class="rep__score" style="--c:${color}"><b>${s.riskScore}</b><span>/100</span><em>${esc(s.riskLevel)}</em></div>
          </div>
          <p class="rep__sum">${summarize(s)}</p>
          <div class="rep__grid">
            <div><div class="rep__h">Token</div>
              ${row("supply", compact(s.totalSupply))}${row("decimals", Number(s.decimals))}${row("age", ageText(c.ageHours))}${row("proxy", c.proxy ? '<span class="bad">yes</span>' : "no")}</div>
            <div><div class="rep__h">Ownership</div>
              ${row("owner", c.owner ? addrLink(c.owner) : "none")}${row("renounced", c.ownerRenounced ? '<span class="good">yes</span>' : '<span class="bad">no</span>')}${row("powers", (c.ownerPowers || []).length ? `<span class="bad">${c.ownerPowers.length} found</span>` : '<span class="good">none</span>')}</div>
            <div><div class="rep__h">Liquidity</div>
              ${row("total", `${fmt(c.liquidityEth, 2)} ETH${c.liquidityUsd ? " · $" + fmt(c.liquidityUsd) : ""}`)}${row("pools", (c.pools || []).reduce((n, p) => n + (p.pools || 1), 0))}${row("sell test", !sim.tested ? "not tested" : sim.sellLegOk == null ? "no pool" : sim.sellLegOk ? '<span class="good">passed</span>' : '<span class="bad">failed</span>')}</div>
            <div><div class="rep__h">Holders</div>
              ${row("top 10", (c.top10HoldersPct ?? "–") + "%")}${row("largest", (c.topHolderPct ?? "–") + "%")}<div class="rep__holders small">${top || "–"}</div></div>
          </div>
          <div class="rep__h">Flags</div>
          <ul class="rep__flags">${s.flags.map((f) => `<li><span class="${cls[f.level]}">${esc(f.text)}</span><b>${f.points ? "+" + Number(f.points) : "ok"}</b></li>`).join("")}</ul>
          <div class="rep__actions">
            <a class="chip" href="${scanHref(s.token)}">full report</a>
            <a class="chip" href="${EXPLORER}/address/${esc(s.token)}" target="_blank" rel="noopener">explorer</a>
            <button class="chip" type="button" data-copy="${esc(s.token)}">copy CA</button>
          </div>
          <div class="muted small">scanned in ${(s.tookMs / 1000).toFixed(1)}s · not financial advice</div>
        </div>`;
    }

    function radarReply(r) {
      const list = r.tokens.slice(0, 5);
      if (!list.length) return `<p>No DEX buys in the last ${r.window.minutes} minutes. Try a longer window, like "last 60 minutes".</p>`;
      return `<p>In the last <b>${r.window.minutes} minutes</b> I saw <b>${fmt(r.totals.swaps)}</b> swaps across <b>${fmt(r.totals.activeTokens)}</b> tokens, with <b>${r.totals.swarms}</b> flagged as a swarm. Top by distinct buyers:</p>
        <ol class="rep__radar">${list.map((t) => `<li><button type="button" class="linkish" data-ask="${esc(t.token)}">${esc(t.symbol)}</button>
          <span>${t.uniqueBuyers} wallets · ${Math.round(t.buyRatio * 100)}% buys · score ${t.swarmScore}</span>${t.isSwarm ? '<em>SWARM</em>' : ""}</li>`).join("")}</ol>
        <p class="muted small">Tap a token to scan it.</p>`;
    }

    // questions asked while a scan is running wait their turn instead of being dropped
    let queue = Promise.resolve();
    function ask(text) {
      text = String(text || "").trim();
      if (!text) return;
      bubble("me", esc(text));
      queue = queue.then(() => answer(text));
    }
    async function answer(text) {
      const ca = text.match(CA_RE);
      try {
        if (ca) {
          const t = typing("Scanning on-chain, 10–30 seconds…");
          try { const s = await api("/api/scan?address=" + ca[0]); t.remove(); bubble("bot", scanReply(s)); }
          catch (e) { t.remove(); bubble("bot", `<p>I couldn't scan <code>${esc(short(ca[0]))}</code>: ${esc(e.message)}. Make sure it's a token contract on this network.</p>`); }
        } else if (/0x[0-9a-f]+/i.test(text)) {
          bubble("bot", "<p>That address looks incomplete. A contract address is 0x followed by 40 characters.</p>");
        } else if (/swarm|radar|buy|trend|hot|pump|moving|top|minute|min\b/i.test(text)) {
          const m = Number((text.match(/(5|15|30|60)\s*(m|min)/i) || [])[1]) || 15;
          const t = typing("Reading the latest swaps…");
          try { const r = await api(`/api/radar?minutes=${m}&minWallets=8&limit=5`); t.remove(); bubble("bot", radarReply(r)); }
          catch (e) { t.remove(); bubble("bot", `<p>The radar is unavailable right now (${esc(e.message)}). Try again in a moment.</p>`); }
        } else if (/^(hi|hello|hey|gm|halo|hai)\b/i.test(text)) {
          bubble("bot", "<p>gm. Send me a token CA and I'll tell you everything the chain knows about it.</p>" + HELP);
        } else {
          bubble("bot", HELP);
        }
      } catch (e) {
        bubble("bot", `<p>Something went wrong: ${esc(e.message)}</p>`);
      }
    }

    agentLog.addEventListener("click", (e) => {
      const a = e.target.closest("[data-ask]");
      if (a) ask(a.dataset.ask);
      const c = e.target.closest("[data-copy]");
      if (c) copy(c, c.dataset.copy);
    });
    $$("#agentChips [data-ask]").forEach((b) => b.addEventListener("click", () => ask(b.dataset.ask)));
    $("#agentForm").addEventListener("submit", (e) => { e.preventDefault(); const i = $("#agentInput"); ask(i.value); i.value = ""; });
    $("#agentClear").addEventListener("click", () => { try { sessionStorage.removeItem(HIST_KEY); } catch {} agentLog.innerHTML = ""; greet(); });

    function greet() {
      bubble("bot", "<p>Hi, I'm the Rentium agent. Paste any token contract and I'll scan it live: risk score, owner powers, liquidity, holders and a sell simulation.</p>", false);
    }
    let restored = false;
    try {
      const h = JSON.parse(sessionStorage.getItem(HIST_KEY) || "[]");
      if (h.length) { greet(); h.forEach(([w, html]) => bubble(w, html, false)); restored = true; }
    } catch {}
    if (!restored) greet();
    const q = new URLSearchParams(location.search).get("ca");
    if (q) ask(q);
  }
})();
