# SecondBell

A referee signs a short narrative. A three-seed double-elimination bracket consumes one life from the losing seed, publishes the next pairing, and crowns a champion only when both opponents have two losses. The primitive is designed for club fixtures with prose rulings and a seeded bye.

[Contract](contract.py) · [Reset fixture](evidence/run.json) · [Straight fixture](evidence/straight.json) · [Lint](evidence/lint.txt)

## Stable Studionet · 61999

- Address `0x9f374dd1202752241c79886C785AB28E4B2CEdA3`
- [Deployment](https://explorer-studio.genlayer.com/tx/0x4296defeb54af28916230ca75bfbef8b850a094678cb95a2f5aef7d63d5c8b5d)
- RPC https://studio.genlayer.com/api

## Integration

1. The official calls `start(1, "Cup | Red: Cedar, Blue: Pine, Gold: Ash")`. Use a new number per official. Seed names are fixed slots. External integrations should bind the trusted official and the event key to their roster.
2. Read `inspect_record("<lowercase official address>/1")`. A missing key returns an empty string. Parse JSON for the current pair and history.
3. The same official calls `report(key, 1, "Blue conceded the opening bout to Red. The ruling is final.")`. Include both exact color tokens. Reports accept 12–360 printable ASCII characters. Use the next one-based bout number and fresh wording for a rematch.
4. Consume the champion only from a finalized CROWNED record. A failed write leaves the same pairing available for a corrected ruling.

| After | Next match |
|---|---|
| Start | Red vs Blue |
| Opener | Winner vs Gold |
| Upper | The two one-loss seeds |
| Lower | Undefeated seed vs lower winner |
| First final | Champion if the undefeated seed wins, otherwise RESET |
| Reset | Champion after the fifth decision |

## Consensus and invariants

The report might describe a concession, a pending tie or a confirmed decision. Every participating validator independently interprets the original report against the current pair. The equivalence check compares the independently extracted winner or HOLD. HOLD cannot advance a match. The model has no authority over the next pair, number of losses or champion.

Every accepted result triggers deterministic replay from the opener. A two-loss seed cannot return. An official cannot replay an earlier report with only punctuation, whitespace or case changes, even when the same opponents reappear several rounds later. An old bout number fails before inference. After closure, all reports fail.

Trust boundary: the official supplies the facts. Consensus concerns the meaning of that text. It cannot authenticate a physical result, detect all paraphrases or guarantee immunity to adversarial wording. A model error shared by validators can still produce an incorrect decision. Results are immutable. Use a fresh event for a corrected competition. No money or prizes are transferred.

## Reproduction

Use Node 24, Python 3.12 and the runner declared on line one of the contract.

```sh
npm ci --ignore-scripts
npm test
python -m pip install genvm-linter==0.11.0
genvm-lint check contract.py
npm run verify
```

The local harness stubs the VM and enumerates all 24 legal outcome paths, including eight four-bout finishes and sixteen resets. It tests inconsistent model results, unauthorized submissions, wrong pairings, replay and closure. The read-only verifier compares deployed bytes, hashes, senders, calldata, final receipts, rejection reasons and both latest-final records. Historical intermediate snapshots were captured during the live runs.

Optional live scripts use in-memory test accounts and Studionet test funds. `node scripts/live.mjs` deploys a fresh instance and plays the reset fixture. `node scripts/straight.mjs` writes a new event on the published instance. These commands create transactions. They are excluded from CI.
