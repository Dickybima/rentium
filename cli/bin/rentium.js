#!/usr/bin/env node
// rentium: terminal client for the Rentium API (no dependencies).
const BASE = (process.env.RENTIUM_URL || "https://rentium-gamma.vercel.app").replace(/\/$/, "");
const [cmd, ...rest] = process.argv.slice(2);
const flags = {};
const args = [];
for (let i = 0; i < rest.length; i++) {
  const a = rest[i];
  if (a.startsWith("--")) {
    const [k, v] = a.slice(2).split("=");
    flags[k] = v ?? (rest[i + 1] && !rest[i + 1].startsWith("--") ? rest[++i] : true);
  } else args.push(a);
}
const tty = process.stdout.isTTY && !flags.json;
const c = (n, s) => (tty ? `\x1b[${n}m${s}\x1b[0m` : String(s));
const dim = (s) => c(2, s), bold = (s) => c(1, s), red = (s) => c(31, s), yellow = (s) => c(33, s), green = (s) => c(32, s), cyan = (s) => c(36, s);

async function get(path) {
  const r = await fetch(BASE + path, { headers: { "user-agent": "rentium-cli/0.1" } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
  return d;
}

async function radar() {
  const q = new URLSearchParams({ minutes: flags.minutes || 15, minWallets: flags["min-wallets"] || 8, limit: flags.limit || 15 });
  const d = await get("/api/radar?" + q);
  if (flags.json) return console.log(JSON.stringify(d, null, 2));
  console.log(bold(`Swarm Radar`) + dim(`  last ${d.window.minutes} min · ${d.totals.swaps} token swaps · ${d.totals.activeTokens} tokens · ${d.totals.swarms} swarm(s)`));
  for (const t of d.tokens) {
    const tag = t.isSwarm ? red("SWARM") : "     ";
    console.log(`${tag} ${String(t.swarmScore).padStart(3)}  ${bold(t.symbol.padEnd(10))} ${String(t.uniqueBuyers).padStart(3)} wallets  ${t.buys}/${t.sells} buys/sells  ${t.buyVolumeHype.toFixed(1)} HYPE  ${dim(t.token)}`);
  }
}

async function scan() {
  const addr = args[0];
  if (!addr) throw new Error("usage: rentium scan <token address>");
  if (tty) process.stderr.write(dim("scanning on-chain, 10-30s...\n"));
  const d = await get("/api/scan?address=" + encodeURIComponent(addr));
  if (flags.json) return console.log(JSON.stringify(d, null, 2));
  const col = d.riskLevel === "HIGH" ? red : d.riskLevel === "MEDIUM" ? yellow : green;
  console.log(`${bold(d.symbol || "?")} ${dim(d.name || "")}  ${dim(d.token)}`);
  console.log(`risk ${col(bold(d.riskScore + "/100 " + d.riskLevel))}`);
  for (const f of d.flags) console.log(`  ${f.level === "bad" ? red("x") : f.level === "warn" ? yellow("!") : green("+")} ${f.text}`);
  console.log(dim(d.disclaimer));
}

function mcp() {
  const url = BASE + "/api/mcp";
  console.log(`MCP server URL:\n  ${cyan(url)}\n\nClaude Code:\n  claude mcp add --transport http rentium ${url}\n\nCursor / VS Code (mcp.json):\n  { "mcpServers": { "rentium": { "url": "${url}" } } }`);
}

const help = `rentium <command>

  radar [--minutes 15] [--min-wallets 8] [--limit 15]   tokens many wallets are buying now
  scan <address>                                       rug risk score for a token
  mcp                                                  how to connect your AI client
  --json                                               raw JSON output

env RENTIUM_URL overrides the API host (${BASE})`;

const run = { radar, scan, mcp }[cmd];
if (!run) { console.log(help); process.exit(cmd && cmd !== "help" && cmd !== "--help" ? 1 : 0); }
Promise.resolve(run()).catch((e) => { console.error(red("error: ") + e.message); process.exit(1); });
