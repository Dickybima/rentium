# Rentium: Spot the swarm. Skip the rug. Stay ahead.

Cover image: brand/rentium-x-article-cover.png

---

Every cycle, it's the same story.

A token starts moving. By the time it hits your timeline, the early buyers are already taking profit. You ape in late, or worse, into a contract where the owner can still mint, blacklist you, or block every sell.

Two questions decide most on-chain trades:

**Who is actually buying right now?**
**Is this contract safe to touch?**

![](article/01-problem.png)

Rentium answers both, live from the chain, in seconds. And it plugs straight into the AI assistant you already use.

## What is Rentium?

Rentium is an MCP agent network for on-chain traders.

MCP (Model Context Protocol) is the open standard that lets AI assistants like Claude, Cursor and VS Code call external tools. Rentium turns on-chain intelligence into those tools. Add one URL to your assistant, and it can read the chain for you.

No account. No wallet connect. No API key. Free.

## Agent 1: Swarm Radar

One whale can fake volume. Forty different wallets buying the same token in fifteen minutes is a swarm.

Swarm Radar reads every DEX swap on the network and ranks tokens by how many **distinct wallets** are buying, not by raw volume. Each token gets a 0–100 swarm score built from three signals:

![](article/03-swarm-score.png)

- **Breadth (50%)**: how many unique wallets bought
- **Buy pressure (30%)**: what share of swaps are buys
- **Acceleration (20%)**: is buying speeding up in the latest part of the window

A token is flagged as a **SWARM** when enough unique wallets pile in and buys clearly outweigh sells.

You choose the window (5, 15, 30 or 60 minutes) and how many wallets count as a swarm. The data refreshes every 20 seconds.

![](article/02-swarm-radar.png)

## Agent 2: Rug Scanner

Paste any token contract. In 10–30 seconds you get a full on-chain report and a risk score from 0 (no red flags) to 100 (rug).

![](article/04-rug-scanner.png)

What it checks:

- **Ownership**: is the owner renounced, or can someone still control the contract?
- **Owner powers in the bytecode**: mint, blacklist, pause, fee changes, max-wallet limits, trading switch, upgradeable proxy
- **Liquidity**: how much is actually paired in the pools, and whether LP is burned
- **Holder concentration**: how much the top 10 wallets hold (pools and burn addresses excluded)
- **Sell simulation**: Rentium takes a real holder and simulates a transfer and a sell into the pool. If the sell fails, that's a honeypot.

Every red flag adds points, and every point is explained. No black box.

![](article/05-rug-checks.png)

## Use it from your AI assistant

This is where it gets fun. Connect Rentium once, then just ask:

> "Which tokens are the most wallets buying in the last 15 minutes?"

> "Find the top swarm right now and check if it's a honeypot."

> "Scan 0x… and explain every red flag."

> "Scan these three tokens and rank them from safest to riskiest."

Your assistant picks the right agent, calls it, and explains the result in plain language.

![](article/06-ask-your-ai.png)

Works with Claude, Claude Code, Cursor, VS Code, Windsurf and any MCP client.

## Or use it directly

- **On the web**: live radar, full sortable ranking and the scanner at rentium.network
- **REST API**: plain JSON for bots, dashboards and scripts

```
curl https://www.rentium.network/api/radar?minutes=15
curl https://www.rentium.network/api/scan?address=0x…
```

## Connect in under a minute

1. Copy the MCP URL: `https://www.rentium.network/api/mcp`
2. Add it to your client
   - Claude: Settings → Connectors → Add custom connector
   - Claude Code: `claude mcp add --transport http rentium https://www.rentium.network/api/mcp`
   - Cursor / VS Code: add the URL to your MCP config
3. Ask your first question

![](article/07-connect.png)

## What's next

The agent marketplace grows from here. Coming soon:

- **Whale Tracker**: follow the largest wallets and their entries as they happen
- **Holder X-Ray**: map holder clusters and wallets funded from the same source
- **Exit Planner**: take-profit levels driven by swarm decay

![](article/08-whats-next.png)

New agents appear in your assistant automatically. No reconnect needed.

## Why we built it

On-chain data is public, but reading it fast enough to matter is not. Most traders find out about a move from the timeline, and about a rug from the chart.

Rentium flips that. The crowd's footprints and the contract's traps are both on-chain. We read them live, so you don't have to guess.

Spot the swarm. Skip the rug. Stay ahead.

**Try it now: rentium.network**

Follow us on X: **@Rentiumnetwork**

---

*Rentium provides data and risk signals, not financial advice. A low risk score is not a guarantee. Always do your own research.*
