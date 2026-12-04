# Every point, explained: how Rentium scores a rug

Cover image: brand/rentium-x-article-scoring-cover.png

---

Most risk tools hand you a red or green badge and ask you to trust it.

We think that's backwards. If a tool is going to tell you a token is dangerous, it should tell you exactly why, and exactly how much each reason weighs.

So here is the full Rug Scanner scoring sheet. Every check. Every point. Nothing held back.

## How the score works

Paste a token contract into Rug Scanner. In 10–30 seconds it reads the contract, the pools and the holders straight from the chain.

Every red flag it finds adds points. Points stack, and the total is capped at 100.

- **0** means no red flags were found
- **100** means it looks like a rug

Every point comes with a one-line reason, so you can see exactly where the number came from.

The checks fall into three parts: the contract, the market, and a real sell simulation.

## Part 1: The contract

The first question is simple: **what can the owner still do?**

Rentium reads the contract's bytecode and looks for the functions that give an owner control over your tokens.

![](article-scoring/01-contract-powers.png)

| Power | Points | Why it matters |
|---|---|---|
| Mint | +20 | The owner can print new tokens and dilute everyone |
| Blacklist | +15 | The owner can block your wallet from selling |
| Upgradeable | +15 | The code itself can be swapped for something else |
| Ownership not renounced | +12 | A wallet still controls the contract |
| Pause | +10 | All transfers can be frozen |
| Fees | +10 | Buy or sell taxes can be raised |
| Trading switch | +6 | The owner decides when trading opens |
| Limits | +4 | Max transaction or wallet size can be changed |

Two details matter here:

- **Renounced owner = zero points for owner powers.** A mint function nobody can call is not a threat, so it shows up as a green check instead of a red flag.
- **Upgradeable is the exception.** A proxy contract can be changed regardless of the owner field, so it always counts.

If ownership sits with another contract instead of a wallet (often a multisig or timelock), the penalty is smaller: +8 instead of +12. If the token uses admin roles instead of a single owner, that counts as +10.

## Part 2: The market

A clean contract can still be a bad trade. The second question is: **who holds it, and can you get out?**

![](article-scoring/02-market-checks.png)

**Liquidity**

- **No liquidity pool found: +25.** There is nothing to sell into.
- **Thin liquidity: +15.** A pool exists, but a small sell moves the price hard.

**Holder concentration**

- **Top 10 wallets hold over 50%: +20.** A handful of wallets can dump the chart.
- **Top 10 wallets hold 30–50%: +10.** Concentrated. Worth watching.
- **Largest single wallet holds over 20%: +10.** One wallet, one exit, one candle.

Pools and burn addresses are excluded from holder counts, so liquidity sitting in a pool doesn't make a token look more concentrated than it really is.

## Part 3: The sell simulation

This is the check that catches the trap you can't see in the code.

Rentium takes a real holder of the token and simulates two things on-chain, without sending any transaction:

1. A transfer to another wallet
2. A sell into the liquidity pool

- **Transfer fails: +25**
- **Sell into the pool fails: +40.** That's a honeypot. You can buy, but you can't sell.

The honeypot check is the heaviest single flag in the whole sheet, because it's the one that costs you everything.

## Reading the level

Add it all up and the score lands in one of three levels:

![](article-scoring/03-risk-levels.png)

- **LOW (0–30):** no major red flags found. Still not a guarantee.
- **MEDIUM (31–60):** real risks. Read every flag before you buy.
- **HIGH (61–100):** several serious flags, or a failed sell. Walk away.

## Three quick examples

**A clean token.** Owner renounced, healthy pool, top 10 wallets hold 11%, sell simulation passes.
Score: **0**. LOW.

**A brand-new launch.** No pool yet, and the deployer still holds most of the supply.
No pool (+25), top 10 over 50% (+20), largest wallet over 20% (+10).
Score: **55**. MEDIUM. Normal for a token in its first hours. Those flags clear as liquidity is added and holders spread out.

**A trap.** Owner still active with mint and blacklist powers, and the sell simulation fails.
Not renounced (+12), mint (+20), blacklist (+15), honeypot (+40).
Score: **87**. HIGH. Walk away.

## What the score is not

The score tells you what the chain shows right now. It can't read intentions, and it can't see the future.

- A **LOW** score means we didn't find red flags. It doesn't mean the token will go up.
- A **MEDIUM** score on a fresh launch is often just a token that hasn't grown yet.
- A **HIGH** score is a strong signal. Treat it like one.

That's why every flag comes with its reason. The number is a summary. The flags are the story.

## Try it yourself

- **On the web:** paste any contract at rentium.network/scanner.html
- **From your AI assistant:** connect `https://www.rentium.network/api/mcp` and ask *"Scan 0x… and explain every red flag."*
- **From code:** `curl https://www.rentium.network/api/scan?address=0x…`

Free. No account. No wallet connect.

Spot the swarm. Skip the rug. Stay ahead.

**rentium.network** · Follow us on X: **@Rentiumnetwork**

---

*Rentium provides data and risk signals, not financial advice. A low risk score is not a guarantee. Always do your own research.*
