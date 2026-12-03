// Rentium landing page. Every number on this page comes from the live API (/api/radar, /api/scan).
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const short = (a) => a.slice(0, 6) + "…" + a.slice(-4);
  const fmt = (n, d = 0) => Number(n).toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d });
  const ORIGIN = location.origin.startsWith("http") ? location.origin : "https://rentium-gamma.vercel.app";
  const MCP_URL = ORIGIN + "/api/mcp";
  const EXPLORER = "https://elysium.kinetiq.xyz/explorer";

  async function api(path) {
    const r = await fetch(ORIGIN + path, { headers: { accept: "application/json" } });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || `Request failed (${r.status})`);
    return d;
  }

  /* ---------- nav ---------- */
  $("#navToggle").addEventListener("click", () => $("#navLinks").classList.toggle("is-open"));
  $$("#navLinks a").forEach((a) => a.addEventListener("click", () => $("#navLinks").classList.remove("is-open")));

  /* ---------- copy buttons ---------- */
  function copy(btn, text) {
    navigator.clipboard?.writeText(text).catch(() => {});
    const old = btn.textContent;
    btn.textContent = "copied";
    setTimeout(() => (btn.textContent = old), 1200);
  }
  $$("[data-mcp-url]").forEach((el) => (el.textContent = MCP_URL));
  $$("[data-copy-mcp]").forEach((b) => b.addEventListener("click", () => copy(b, MCP_URL)));

  /* ---------- live radar data (shared by ticker, stats, radar, terminal) ---------- */
  let radar = null;
  const listeners = [];
  const onRadar = (fn) => { listeners.push(fn); if (radar) fn(radar); };

  async function refreshRadar() {
    try {
      radar = await api("/api/radar?minutes=15&limit=12");
      listeners.forEach((fn) => fn(radar));
      $("#feedStatus").textContent = `updated ${new Date(radar.generatedAt).toLocaleTimeString()}`;
    } catch (e) {
      $("#feedStatus").textContent = "radar unavailable, retrying";
    }
  }
  refreshRadar();
  setInterval(refreshRadar, 20000);

  /* ---------- ticker ---------- */
  onRadar((r) => {
    const items = [
      `<span><b>HYPE</b> <em>$${fmt(r.hypeUsd || 0, 2)}</em></span>`,
      `<span><b>BLOCK</b> <em>#${fmt(r.window.toBlock)}</em></span>`,
      ...r.tokens.map((t) =>
        t.isSwarm
          ? `<span><b>SWARM</b> ${esc(t.symbol)} <em>· ${t.uniqueBuyers} wallets / ${r.window.minutes}m · score ${t.swarmScore}</em></span>`
          : `<span><b>${esc(t.symbol)}</b> <em>· ${t.buys} buys / ${t.sells} sells · ${fmt(t.buyVolumeHype, 1)} HYPE in</em></span>`
      ),
    ].join("");
    $("#ticker").innerHTML = items + items;
  });

  /* ---------- hero stats ---------- */
  function countTo(el, end) {
    const start = Number(el.dataset.v || 0), t0 = performance.now();
    el.dataset.v = end;
    const step = (t) => {
      const p = Math.min((t - t0) / 900, 1);
      el.textContent = fmt(Math.round(start + (end - start) * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  onRadar((r) => {
    countTo($("#statSwaps"), r.totals.swaps);
    countTo($("#statTokens"), r.totals.activeTokens);
    countTo($("#statSwarms"), r.totals.swarms);
  });

  /* ---------- terminal: replays real commands against the live API ---------- */
  const term = $("#termBody");
  function line(html) {
    const row = document.createElement("div");
    row.innerHTML = html || "&nbsp;";
    term.appendChild(row);
    while (term.scrollHeight > term.clientHeight && term.firstChild) term.firstChild.remove();
    return row;
  }
  async function type(cmd) {
    const row = line('<span class="t-acc">$</span> <span class="typed"></span><span class="cursor"></span>');
    const typed = $(".typed", row);
    for (const ch of cmd) { typed.textContent += ch; await sleep(18 + Math.random() * 30); }
    await sleep(300);
    $(".cursor", row).remove();
  }
  const pad = (s, n) => esc(String(s).slice(0, n).padEnd(n));
  async function runTerminal() {
    while (true) {
      term.innerHTML = "";
      await type("curl -s rentium/api/radar?minutes=15 | rentium-fmt");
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
        await type(`curl -s rentium/api/scan?address=${short(pick.token)}`);
        const wait = line('<span class="t-mut">- running on-chain checks…</span>');
        try {
          const s = await api("/api/scan?address=" + pick.token);
          wait.innerHTML = `<span class="t-mut">- ${esc(s.symbol)}: ${s.flags.length} checks in ${(s.tookMs / 1000).toFixed(1)}s</span>`;
          line(`  ownership       ${s.checks.ownerRenounced ? "renounced" : "owner active"}`);
          line(`  liquidity       ${fmt(s.checks.liquidityHype, 1)} HYPE`);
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
  }
  runTerminal();

  /* ---------- swarm radar panel ---------- */
  const blips = $("#blips"), feed = $("#feed");
  const angleOf = (addr) => (parseInt(addr.slice(2, 8), 16) / 0xffffff) * Math.PI * 2;
  onRadar((r) => {
    blips.innerHTML = "";
    for (const t of r.tokens) {
      const ang = angleOf(t.token);
      const rad = 44 - (t.swarmScore / 100) * 36; // hotter tokens sit closer to the centre
      const b = document.createElement("a");
      b.className = "blip" + (t.isSwarm ? " blip--hot" : "");
      b.href = "#scanner";
      b.title = `${t.symbol}: score ${t.swarmScore}`;
      b.style.left = 50 + Math.cos(ang) * rad + "%";
      b.style.top = 50 + Math.sin(ang) * rad + "%";
      if (t.isSwarm || t.swarmScore >= 60) b.innerHTML = `<span>${esc(t.symbol)}</span>`;
      b.addEventListener("click", () => startScan(t.token));
      blips.appendChild(b);
    }
    feed.innerHTML = r.tokens.slice(0, 8).map((t) => `
      <li>
        <button class="feed__item" data-token="${esc(t.token)}">
          <b>${esc(t.symbol)}</b> <span class="${t.isSwarm ? "hot" : ""}">${t.isSwarm ? "SWARM " : ""}score ${t.swarmScore}</span>
          <small>${t.uniqueBuyers} wallets · ${t.buys} buys / ${t.sells} sells · ${fmt(t.buyVolumeHype, 1)} HYPE</small>
        </button>
      </li>`).join("") || "<li><small>No token swaps in this window.</small></li>";
    $$(".feed__item", feed).forEach((b) => b.addEventListener("click", () => { location.hash = "scanner"; startScan(b.dataset.token); }));

    // suggestion chips under the scanner
    $("#scanSuggest").innerHTML = r.tokens.slice(0, 4).map((t) => `<button type="button" class="chip" data-token="${esc(t.token)}">${esc(t.symbol)}</button>`).join("");
    $$("#scanSuggest .chip").forEach((c) => c.addEventListener("click", () => startScan(c.dataset.token)));
  });

  /* ---------- rug scanner ---------- */
  const card = $("#scanCard");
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
    history.replaceState(null, "", "?scan=" + address + "#scanner");
    try {
      const s = await api("/api/scan?address=" + address);
      if (seq !== scanSeq) return;
      $("#scanToken").textContent = s.symbol || short(address);
      $("#scanName").innerHTML = `${esc(s.name || "")} · <a href="${EXPLORER}/address/${esc(s.token)}" target="_blank" rel="noopener">${short(s.token)}</a>`;
      $("#scanScore").textContent = s.riskScore;
      const color = setGauge(s.riskScore);
      $("#scanVerdict").textContent = s.riskLevel + " RISK";
      $("#scanVerdict").style.background = color;
      const cls = { ok: "good", warn: "mid", bad: "bad" };
      $("#riskList").innerHTML = s.flags.map((f) => `<li><span class="${cls[f.level]}">${esc(f.text)}</span><span>${f.points ? "+" + f.points : "ok"}</span></li>`).join("") +
        `<li><span>Liquidity</span><span>${fmt(s.checks.liquidityHype, 1)} HYPE${s.checks.liquidityUsd ? " · $" + fmt(s.checks.liquidityUsd) : ""}</span></li>` +
        `<li><span>Token age</span><span>${fmt(s.checks.ageHours, 1)} h</span></li>`;
    } catch (e) {
      if (seq !== scanSeq) return;
      $("#scanScore").textContent = "–";
      $("#scanVerdict").textContent = "NO RESULT";
      $("#riskList").innerHTML = "";
      $("#scanName").textContent = "";
      $("#scanError").textContent = e.message;
    } finally {
      if (seq === scanSeq) card.classList.remove("is-loading");
    }
  }
  $("#scanForm").addEventListener("submit", (e) => { e.preventDefault(); startScan($("#scanInput").value); });
  const fromUrl = new URLSearchParams(location.search).get("scan");
  if (fromUrl) startScan(fromUrl);

  /* ---------- marketplace ---------- */
  const AGENTS = [
    { n: "Swarm Radar", tool: "swarm_radar", c: "signals", d: "Ranks tokens by how many distinct wallets are buying them right now, from live DEX swaps.", live: true },
    { n: "Rug Scanner", tool: "scan_token", c: "security", d: "On-chain risk checks for any token: owner powers, liquidity, holders, sell simulation. 0–100 score.", live: true },
    { n: "Whale Tracker", c: "signals", d: "Follow the largest wallets and get their entries as they happen." },
    { n: "Holder X-Ray", c: "analytics", d: "Map holder clusters and wallets funded from the same source." },
    { n: "Exit Planner", c: "execution", d: "Take-profit levels driven by swarm decay." },
  ];
  function renderMarket(f) {
    $("#market").innerHTML = AGENTS.filter((a) => f === "all" || a.c === f).map((a) => `
      <article class="agent${a.live ? "" : " agent--soon"}">
        <div class="agent__top">
          <div><div class="agent__name">${a.n}</div><div class="agent__by">${a.live ? "by @rentium · MCP tool <code>" + a.tool + "</code>" : "by @rentium"}</div></div>
        </div>
        <p>${a.d}</p>
        <div class="agent__meta"><span class="tag">#${a.c}</span><span class="agent__price">${a.live ? "Live · free" : "Coming soon"}</span></div>
      </article>`).join("");
  }
  renderMarket("all");
  $$("#filters .chip").forEach((c) => c.addEventListener("click", () => {
    $$("#filters .chip").forEach((x) => x.classList.remove("is-active"));
    c.classList.add("is-active");
    renderMarket(c.dataset.f);
  }));

  /* ---------- quickstart tabs ---------- */
  const SNIPPETS = {
    claude: {
      file: "Claude: Settings → Connectors → Add custom connector",
      raw: `# Claude (web & desktop): add a custom connector with this URL\n${MCP_URL}\n\n# Claude Code\nclaude mcp add --transport http rentium ${MCP_URL}`,
    },
    cursor: {
      file: ".cursor/mcp.json",
      raw: `{\n  "mcpServers": {\n    "rentium": {\n      "url": "${MCP_URL}"\n    }\n  }\n}`,
    },
    desktop: {
      file: "claude_desktop_config.json (stdio bridge)",
      raw: `{\n  "mcpServers": {\n    "rentium": {\n      "command": "npx",\n      "args": ["-y", "mcp-remote", "${MCP_URL}"]\n    }\n  }\n}`,
    },
    api: {
      file: "REST API",
      raw: `# live swarm ranking (last 15 minutes)\ncurl "${ORIGIN}/api/radar?minutes=15"\n\n# rug scan a token\ncurl "${ORIGIN}/api/scan?address=0x..."`,
    },
  };
  function highlight(src) {
    return esc(src)
      .replace(/^(#.*)$/gm, '<span class="c">$1</span>')
      .replace(/(&quot;[^&]*?&quot;)(\s*:)/g, '<span class="k">$1</span>$2');
  }
  let current = "claude";
  function renderCode(t) {
    current = t;
    $("#codeFile").textContent = SNIPPETS[t].file;
    $("#codeBody").innerHTML = highlight(SNIPPETS[t].raw);
  }
  renderCode("claude");
  $$("#tabs .tab").forEach((b) => b.addEventListener("click", () => {
    $$("#tabs .tab").forEach((x) => x.classList.remove("is-active"));
    b.classList.add("is-active");
    renderCode(b.dataset.t);
  }));
  $("#codeCopy").addEventListener("click", (e) => copy(e.currentTarget, SNIPPETS[current].raw));
})();
