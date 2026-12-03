// Rentium landing page interactions. All market data here is simulated for the demo.
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const rand = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
  const pick = (arr) => arr[rand(0, arr.length - 1)];
  const TOKENS = ["$PEPEX", "$WIFHAT", "$GROK2", "$MOODENG", "$BONKZ", "$AIXBT", "$FWOG", "$SPX", "$GIGA", "$CHILL", "$NEIRO", "$ZEREBRO"];
  const CHAINS = ["SOL", "BASE", "ETH"];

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
  $$("[data-copy]").forEach((b) => b.addEventListener("click", () => copy(b, b.dataset.copy)));

  /* ---------- ticker ---------- */
  const tickerItems = Array.from({ length: 14 }, () => {
    const t = pick(TOKENS);
    return Math.random() > 0.35
      ? `<span><b>◎ SWARM</b> ${t} <em>· ${rand(40, 420)} wallets / ${rand(2, 9)}m · ${pick(CHAINS)}</em></span>`
      : `<span><i>⚠ RUG ${rand(78, 99)}/100</i> ${t} <em>· LP unlocked · ${pick(CHAINS)}</em></span>`;
  }).join("");
  $("#ticker").innerHTML = tickerItems + tickerItems;

  /* ---------- counters ---------- */
  const counters = $$("[data-count]");
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target, end = +el.dataset.count, t0 = performance.now();
      const step = (t) => {
        const p = Math.min((t - t0) / 1400, 1);
        el.textContent = Math.floor(end * (1 - Math.pow(1 - p, 3))).toLocaleString("en-US");
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
      io.unobserve(el);
    });
  });
  counters.forEach((c) => io.observe(c));

  /* ---------- terminal typing demo ---------- */
  const term = $("#termBody");
  const script = [
    { cmd: "rentium radar --chain sol --min-wallets 50" },
    { out: '<span class="t-mut">› connecting to MCP agent network… </span><span class="t-ok">✓ 1,284 agents</span>' },
    { out: '<span class="t-mut">› watching 18,402 wallets on solana</span>' },
    { out: "" },
    { out: '<span class="t-acc">◎ SWARM DETECTED</span>  <b>$MOODENG</b>' },
    { out: '  wallets    <span class="t-cy">212</span> in 4m   <span class="t-mut">(+640%)</span>' },
    { out: '  smart $    <span class="t-cy">17</span> proven traders' },
    { out: '  swarm      <span class="t-acc">██████████░░ 86</span>' },
    { out: "" },
    { cmd: "rentium scan $MOODENG" },
    { out: '<span class="t-mut">› running 6 scanner agents…</span>' },
    { out: '  mint authority   <span class="t-ok">revoked</span>' },
    { out: '  LP status        <span class="t-ok">burned 100%</span>' },
    { out: '  top 10 holders   <span class="t-warn">31.4%</span>' },
    { out: '  honeypot sim     <span class="t-ok">sell ok</span>' },
    { out: '  <b>risk score</b>       <span class="t-ok">18/100 · LOW</span>' },
    { out: "" },
    { cmd: "rentium alerts add telegram" },
    { out: '<span class="t-ok">✓ alerts → @you on telegram</span>' },
  ];

  async function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }
  async function runTerminal() {
    while (true) {
      term.innerHTML = "";
      for (const line of script) {
        if (line.cmd) {
          const row = document.createElement("div");
          row.innerHTML = '<span class="t-acc">❯</span> <span class="typed"></span><span class="cursor"></span>';
          term.appendChild(row);
          const typed = $(".typed", row);
          for (const ch of line.cmd) { typed.textContent += ch; await sleep(rand(22, 55)); }
          await sleep(350);
          $(".cursor", row).remove();
        } else {
          const row = document.createElement("div");
          row.innerHTML = line.out || "&nbsp;";
          term.appendChild(row);
          await sleep(120);
        }
        term.scrollTop = term.scrollHeight;
        while (term.scrollHeight > term.clientHeight && term.firstChild) term.firstChild.remove();
      }
      const end = document.createElement("div");
      end.innerHTML = '<span class="t-acc">❯</span> <span class="cursor"></span>';
      term.appendChild(end);
      await sleep(4000);
    }
  }
  runTerminal();

  /* ---------- swarm radar ---------- */
  const blips = $("#blips"), feed = $("#feed");
  function spawnBlip() {
    const ang = Math.random() * Math.PI * 2, r = 10 + Math.random() * 36;
    const hot = Math.random() > 0.7;
    const token = pick(TOKENS);
    const b = document.createElement("div");
    b.className = "blip" + (hot ? " blip--hot" : "");
    b.style.left = 50 + Math.cos(ang) * r + "%";
    b.style.top = 50 + Math.sin(ang) * r + "%";
    if (hot) b.innerHTML = `<span>${token}</span>`;
    blips.appendChild(b);
    setTimeout(() => b.remove(), 4000);
    if (hot) pushFeed(token);
  }
  function pushFeed(token) {
    const li = document.createElement("li");
    const w = rand(60, 480), s = rand(70, 98);
    li.innerHTML = `<b>◎ ${token}</b> <span class="${s > 90 ? "hot" : ""}">swarm ${s}</span><small>${w} wallets · ${rand(2, 9)}m · ${pick(CHAINS)}</small>`;
    feed.prepend(li);
    while (feed.children.length > 8) feed.lastChild.remove();
  }
  for (let i = 0; i < 4; i++) pushFeed(pick(TOKENS));
  setInterval(spawnBlip, 650);

  /* ---------- rug scanner ---------- */
  const CHECKS = [
    ["Mint authority", ["revoked", "good"], ["active", "bad"]],
    ["Freeze authority", ["revoked", "good"], ["active", "bad"]],
    ["LP lock / burn", ["burned 100%", "good"], ["unlocked", "bad"]],
    ["Top 10 holders", ["18.2%", "good"], ["64.9%", "bad"]],
    ["Dev wallet history", ["clean", "good"], ["3 prior rugs", "bad"]],
    ["Honeypot simulation", ["sell ok", "good"], ["sell blocked", "bad"]],
  ];
  function hash(str) { let h = 0; for (const c of str) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
  function renderScan(input) {
    const h = hash(input || "x");
    const score = input ? h % 101 : 82;
    const items = CHECKS.map(([label, good, bad], i) => {
      const risky = ((h >> i) & 1) ? score > 35 : score > 75;
      const [val, cls] = risky ? bad : good;
      return `<li><span>${label}</span><span class="${score > 35 && score <= 65 && risky ? "mid" : cls}">${val}</span></li>`;
    }).join("");
    $("#riskList").innerHTML = items;
    $("#scanScore").textContent = score;
    const fg = $("#gaugeFg");
    const color = score > 65 ? "var(--danger)" : score > 35 ? "var(--warn)" : "var(--ok)";
    fg.style.stroke = color;
    fg.style.strokeDashoffset = 314.16 * (1 - score / 100);
    const v = $("#scanVerdict");
    v.textContent = score > 65 ? "HIGH RISK" : score > 35 ? "MEDIUM RISK" : "LOW RISK";
    v.style.color = color;
    v.style.background = score > 65 ? "rgba(255,77,94,.12)" : score > 35 ? "rgba(255,178,61,.12)" : "rgba(61,255,154,.12)";
  }
  $("#scanToken").textContent = "$PEPEX";
  setTimeout(() => renderScan(""), 300);
  $("#scanForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const v = $("#scanInput").value.trim();
    if (!v) return;
    $("#scanToken").textContent = v.length > 14 ? v.slice(0, 6) + "…" + v.slice(-4) : v;
    $("#scanScore").textContent = "…";
    $("#gaugeFg").style.strokeDashoffset = 314.16;
    setTimeout(() => renderScan(v), 600);
  });

  /* ---------- marketplace ---------- */
  const AGENTS = [
    { n: "Swarm Radar", by: "rentium", c: "signals", d: "Real-time alerts when wallet clusters converge on a token.", p: "0.002", col: "#c6ff3d" },
    { n: "Rug Scanner", by: "rentium", c: "security", d: "0–100 risk score from 12 on-chain checks per contract.", p: "0.001", col: "#ff4d5e" },
    { n: "Whale Tracker", by: "0xdeep", c: "signals", d: "Follows top PnL wallets and mirrors their entries.", p: "0.004", col: "#5cf2ff" },
    { n: "Holder X-Ray", by: "chainlab", c: "analytics", d: "Bubble-maps holder clusters and hidden dev wallets.", p: "0.003", col: "#b18cff" },
    { n: "Sniper Exec", by: "fastblock", c: "execution", d: "MEV-protected entries the second a swarm triggers.", p: "0.010", col: "#ffb23d" },
    { n: "Narrative Pulse", by: "sentim.ai", c: "analytics", d: "Scores X/Telegram chatter per token and narrative.", p: "0.002", col: "#3dff9a" },
    { n: "Honeypot Sim", by: "rentium", c: "security", d: "Simulates buy + sell on a fork to catch traps.", p: "0.001", col: "#ff7ab6" },
    { n: "Dev Doxxer", by: "trace.sol", c: "security", d: "Links deployer wallets to their past launches.", p: "0.005", col: "#ff4d5e" },
    { n: "Exit Planner", by: "tpbot", c: "execution", d: "Auto take-profit ladders driven by swarm decay.", p: "0.006", col: "#ffb23d" },
  ];
  function renderMarket(f) {
    $("#market").innerHTML = AGENTS.filter((a) => f === "all" || a.c === f).map((a) => `
      <article class="agent">
        <div class="agent__top">
          <div class="agent__ava" style="background:${a.col}">${a.n.split(" ").map((w) => w[0]).join("")}</div>
          <div><div class="agent__name">${a.n}</div><div class="agent__by">by @${a.by} · ${rand(120, 9800).toLocaleString("en-US")} calls/day</div></div>
        </div>
        <p>${a.d}</p>
        <div class="agent__meta"><span class="tag">#${a.c}</span><span class="agent__price">${a.p} SOL <small>/ call</small></span></div>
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
      file: "claude_desktop_config.json",
      raw: `{\n  "mcpServers": {\n    "rentium": {\n      "command": "npx",\n      "args": ["-y", "rentium@latest", "mcp"],\n      "env": { "RENTIUM_API_KEY": "rt_live_..." }\n    }\n  }\n}`,
    },
    cursor: {
      file: ".cursor/mcp.json",
      raw: `{\n  "mcpServers": {\n    "rentium": {\n      "url": "https://mcp.rentium.ai/sse",\n      "headers": { "Authorization": "Bearer rt_live_..." }\n    }\n  }\n}`,
    },
    cli: {
      file: "terminal",
      raw: `# install & log in\nnpx rentium@latest init\n\n# watch for swarms on Solana\nrentium radar --chain sol --min-wallets 50\n\n# score a token\nrentium scan 7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU\n\n# rent an agent from the marketplace\nrentium market rent whale-tracker`,
    },
  };
  function highlight(src) {
    return src
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/(#.*)$/gm, '<span class="c">$1</span>')
      .replace(/("[^"]*")(\s*:)/g, '<span class="k">$1</span>$2')
      .replace(/(:\s*|\[|,\s*)("[^"]*")/g, '$1<span class="s">$2</span>');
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
