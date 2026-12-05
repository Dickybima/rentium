// GET /api/radar?minutes=15&minWallets=8&limit=15  →  Swarm Radar ranking from live Robinhood Chain swaps.
import { swarmRadar } from "./_lib/radar.js";
import { send } from "./_lib/chain.js";

export default async function handler(req, res) {
  if (req.method === "OPTIONS") return send(res, 204, {});
  const q = req.query || {};
  try {
    send(res, 200, await swarmRadar({ minutes: q.minutes, minWallets: q.minWallets, limit: q.limit }), 20);
  } catch (e) {
    send(res, 502, { error: e.message || "Radar failed" });
  }
}
