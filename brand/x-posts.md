# Rentium: 20 sequential X posts

Post one per day (or every few hours for a launch week). Each post is under 280 characters.

---

**1 · Teaser**

Most traders find out about a move from the timeline.
And about a rug from the chart.

We're fixing both.

Soon.

Image: rentium-x-profile@2x.png

---

**2 · The problem**

Two questions decide almost every on-chain trade:

Who is actually buying right now?
Is this contract safe to touch?

Rentium answers both. Live from the chain. In seconds.

Image: article/01-problem.png

---

**3 · Introducing Rentium**

Introducing Rentium.

An MCP agent network for on-chain traders.

Add one URL to Claude, Cursor or any MCP client, and your AI can read the chain for you.

No account. No wallet connect. Free.

rentium.network

Image: rentium-x-article-cover.png

---

**4 · Swarm Radar**

Agent 1: Swarm Radar

One whale can fake volume.
40 different wallets buying in 15 minutes is a swarm.

Swarm Radar ranks tokens by distinct buyers, buy pressure and acceleration. Refreshed every 20 seconds.

Image: article/02-swarm-radar.png

---

**5 · How the swarm score works**

How the swarm score works:

50% breadth: unique wallets buying
30% buy pressure: share of swaps that are buys
20% acceleration: is buying speeding up

8+ wallets and 60%+ buys = SWARM.

No black box.

Image: article/03-swarm-score.png

---

**6 · Rug Scanner**

Agent 2: Rug Scanner

Paste any token contract. In 10–30 seconds:

- owner renounced or not
- mint, blacklist, pause, fee powers
- liquidity and holder concentration
- a real sell simulation

One risk score, 0 to 100.

Image: article/04-rug-scanner.png

---

**7 · Honeypot check**

The worst trap is the one you can't see.

Rentium takes a real holder and simulates a sell into the pool.

If the sell fails, you'll know before you buy, not after.

Image: article/05-rug-checks.png

---

**8 · Just ask your AI**

Connect once, then just ask:

"Find the top swarm right now and check if it's a honeypot."

Your assistant calls Swarm Radar, then Rug Scanner, and explains the result in plain language.

Image: article/06-ask-your-ai.png

---

**9 · Get started**

Connected in under a minute:

1. Copy rentium.network/api/mcp
2. Add it to Claude, Cursor or VS Code
3. Ask "who is buying right now?"

Prefer code? Same data as a plain JSON API.

Image: article/07-connect.png

---

**10 · What's next**

This is just the start.

Coming to the Rentium network:
- Whale Tracker
- Holder X-Ray
- Exit Planner

New agents appear in your assistant automatically.

Spot the swarm. Skip the rug. Stay ahead.

rentium.network

Image: article/08-whats-next.png

---

**11 · Official token**

$RNTM is the official token of the Rentium network.

One contract. Only this one:

0xa685bf5a4a11cd2225b08f0104d6d594727d8b87

Always copy it from rentium.network or our pinned post. Never from DMs.

Image: rentium-x-article-rntm-cover.png

---

**12 · Verify the CA**

Fakes always show up after a launch.

Before you buy $RNTM:
1. Copy the CA only from rentium.network
2. Match every character, not just the first and last few
3. Run it through Rug Scanner

We will never DM you first.

---

**13 · We scan ourselves**

Our own token doesn't get a free pass.

$RNTM on Rug Scanner: 55 / MEDIUM.

Owner renounced. Transfers pass.
Flags: no pool yet, holders still concentrated.

Same rules as every other token. Every point explained.

Image: screenshot of the $RNTM scan

---

**14 · Every point explained**

How does a token earn its risk score?

Mint power: +20
Blacklist: +15
No liquidity pool: +25
Top 10 hold over 50%: +20
Honeypot: +40

Full scoring sheet, every check, nothing held back. New article below.

Image: rentium-x-article-scoring-cover.png

---

**15 · Renounced matters**

A mint function nobody can call is not a threat.

That's why Rentium checks the owner first. If ownership is renounced, owner powers score zero.

If a wallet still holds the keys, every power counts.

Image: article-scoring/01-contract-powers.png

---

**16 · Check any launch**

New launch on your feed?

Copy the CA. Paste it into Rentium. Read the flags.

10–30 seconds between you and a bad trade.

rentium.network/scanner.html

Image: article/04-rug-scanner.png

---

**17 · The workflow**

The Rentium routine in two steps:

1. Swarm Radar: which tokens are the most wallets buying right now?
2. Rug Scanner: is the top one safe to touch?

Find the crowd. Check the contract. Then decide.

Image: article/02-swarm-radar.png

---

**18 · Tune the radar**

Swarm Radar is yours to tune:

5 min window: catch the very first wallets
15 min: the default, balanced
60 min: slower, stronger trends

Raise the wallet minimum to filter out noise.

rentium.network/radar.html

---

**19 · For builders**

Building a bot or a dashboard?

Same data, plain JSON:

/api/radar?minutes=15
/api/scan?address=0x…

No API key. No account. Free.

Or plug the MCP server into your agent and let it do the calls.

Image: article/07-connect.png

---

**20 · Thank you**

20 posts in, and this is still day one.

Rentium is live, free and growing:
- Swarm Radar
- Rug Scanner
- MCP server and REST API
- $RNTM

Follow @Rentiumnetwork for what comes next.

Spot the swarm. Skip the rug. Stay ahead.

rentium.network
