// GET /api/scan?address=0x...  →  Rug Scanner report for an Elysium token.
import { scanToken } from "./_lib/scan.js";
import { send } from "./_lib/elysium.js";

export default async function handler(req, res) {
  if (req.method === "OPTIONS") return send(res, 204, {});
  const address = String((req.query && req.query.address) || "").trim();
  if (!address) return send(res, 400, { error: "Pass ?address=0x… (an Elysium token contract)" });
  try {
    send(res, 200, await scanToken(address), 300);
  } catch (e) {
    send(res, e.status || 502, { error: e.message || "Scan failed" });
  }
}
