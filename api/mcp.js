// POST /api/mcp — Model Context Protocol server (Streamable HTTP transport, stateless JSON responses).
// Any MCP client (Claude, Cursor, VS Code, ...) can add https://<site>/api/mcp as a remote server.
import { scanToken } from "./_lib/scan.js";
import { swarmRadar } from "./_lib/radar.js";

const SERVER = { name: "rentium", title: "Rentium", version: "1.0.0" };
const PROTOCOLS = ["2025-06-18", "2025-03-26", "2024-11-05"];

const TOOLS = [
  {
    name: "swarm_radar",
    title: "Swarm Radar",
    description:
      "Find tokens on Robinhood Chain that many distinct wallets are buying right now. Reads live DEX swaps and returns tokens ranked by swarm score (unique buyers, buy/sell ratio, acceleration).",
    inputSchema: {
      type: "object",
      properties: {
        minutes: { type: "number", description: "Look-back window in minutes (1-30). Default 15.", minimum: 1, maximum: 30 },
        minWallets: { type: "number", description: "Unique buyers needed to flag a swarm. Default 8.", minimum: 2 },
        limit: { type: "number", description: "Max tokens returned (1-50). Default 10.", minimum: 1, maximum: 50 },
      },
    },
    annotations: { readOnlyHint: true, openWorldHint: true },
    run: (a) => swarmRadar({ minutes: a.minutes ?? 15, minWallets: a.minWallets ?? 8, limit: a.limit ?? 10 }),
    summary: (r) =>
      `Swarm Radar, last ${r.window.minutes} min on Robinhood Chain: ${r.totals.swaps} token swaps, ${r.totals.activeTokens} active tokens, ${r.totals.swarms} swarm(s).\n` +
      r.tokens.map((t, i) => `${i + 1}. ${t.symbol} (${t.token}) score ${t.swarmScore}${t.isSwarm ? " SWARM" : ""}: ${t.uniqueBuyers} unique buyers, ${t.buys} buys / ${t.sells} sells, ${t.buyVolumeEth} ETH bought`).join("\n"),
  },
  {
    name: "scan_token",
    title: "Rug Scanner",
    description:
      "Run on-chain rug checks on a Robinhood Chain token contract: ownership, owner powers (mint, blacklist, pause, fees, upgrades), liquidity pools, holder concentration and a transfer/sell simulation. Returns a 0-100 risk score (higher is riskier). Takes 10-30 seconds.",
    inputSchema: {
      type: "object",
      properties: { address: { type: "string", description: "Token contract address (0x...) on Robinhood Chain, chain 4663." } },
      required: ["address"],
    },
    annotations: { readOnlyHint: true, openWorldHint: true },
    run: (a) => scanToken(a.address),
    summary: (r) =>
      `${r.symbol || "Token"} (${r.token}) risk ${r.riskScore}/100, ${r.riskLevel}.\n` +
      r.flags.map((f) => `- [${f.level}] ${f.text}`).join("\n") +
      `\n${r.disclaimer}`,
  },
];

const ok = (id, result) => ({ jsonrpc: "2.0", id, result });
const err = (id, code, message) => ({ jsonrpc: "2.0", id, error: { code, message } });

async function handle(msg) {
  if (!msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") return err(msg?.id ?? null, -32600, "Invalid request");
  const { id, method, params = {} } = msg;
  const isNotification = id === undefined || id === null;

  switch (method) {
    case "initialize": {
      const v = PROTOCOLS.includes(params.protocolVersion) ? params.protocolVersion : PROTOCOLS[0];
      return ok(id, {
        protocolVersion: v,
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER,
        instructions: "Rentium reads live data from Robinhood Chain (chain 4663). Use swarm_radar to see what wallets are piling into, and scan_token before buying anything. Output is data, not financial advice.",
      });
    }
    case "ping":
      return ok(id, {});
    case "tools/list":
      return ok(id, { tools: TOOLS.map(({ run, summary, ...t }) => t) });
    case "tools/call": {
      const tool = TOOLS.find((t) => t.name === params.name);
      if (!tool) return err(id, -32602, `Unknown tool: ${params.name}`);
      try {
        const data = await tool.run(params.arguments || {});
        return ok(id, { content: [{ type: "text", text: tool.summary(data) }], structuredContent: data, isError: false });
      } catch (e) {
        return ok(id, { content: [{ type: "text", text: `Error: ${e.message}` }], isError: true });
      }
    }
    default:
      if (isNotification) return null; // notifications/initialized etc.
      return err(id, -32601, `Method not found: ${method}`);
  }
}

export default async function handler(req, res) {
  res.setHeader("access-control-allow-origin", "*");
  res.setHeader("access-control-allow-headers", "content-type, mcp-protocol-version, mcp-session-id, authorization");
  res.setHeader("access-control-allow-methods", "POST, GET, OPTIONS");
  if (req.method === "OPTIONS") { res.statusCode = 204; return res.end(); }
  if (req.method === "GET") {
    // No server-initiated stream; describe the server for humans who open the URL.
    res.statusCode = 405;
    res.setHeader("allow", "POST");
    res.setHeader("content-type", "application/json");
    return res.end(JSON.stringify({ server: SERVER, transport: "streamable-http", tools: TOOLS.map((t) => t.name), usage: "POST JSON-RPC 2.0 messages to this URL." }));
  }
  if (req.method !== "POST") { res.statusCode = 405; return res.end(); }

  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = null; } }
  if (!body) { res.statusCode = 400; res.setHeader("content-type", "application/json"); return res.end(JSON.stringify(err(null, -32700, "Parse error"))); }

  const replies = Array.isArray(body) ? (await Promise.all(body.map(handle))).filter(Boolean) : [await handle(body)].filter(Boolean);
  if (!replies.length) { res.statusCode = 202; return res.end(); }
  res.statusCode = 200;
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify(Array.isArray(body) ? replies : replies[0]));
}
