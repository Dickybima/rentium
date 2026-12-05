// GET /api/scan?address=0x...  →  Rug Scanner report for a Robinhood Chain token.
import { scanToken } from "./_lib/scan.js";
import { send } from "./_lib/chain.js";

export default async function handler(req, res) {
  if (req.method === "OPTIONS") return send(res, 204, {});
  const address = String((req.query && req.query.address) || "").trim();
  if (!address) return send(res, 400, { error: "Pass ?address=0x… (a Robinhood Chain token contract)" });
  try {
    send(res, 200, await scanToken(address), 300);
  } catch (e) {
    send(res, e.status || 502, { error: e.message || "Scan failed" });
  }
}
