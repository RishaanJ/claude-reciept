# Claude Receipt

Turn your Claude Code usage into a thermal-printer receipt.

A local Node CLI reads `~/.claude/stats-cache.json`, packs your aggregated usage into a short token, and a single-file web page decodes the token and renders it as a print-shop-style receipt — fake barcode, QR pad, "PAID IN FULL" stamp, full POS-printer chassis with sound effects, the works.

## Use

```bash
# Generate a token from your local Claude Code stats
node generate-token.js
```

Open `index.html` in a browser, paste the token, hit Print. Or generate a self-contained URL that auto-loads:

```bash
node generate-token.js --url="file://$(pwd)/index.html"
# → file:///.../index.html#H4sI...
```

If you host `index.html` somewhere public, point `--url=` at that URL — anyone with the resulting link can view that receipt.

Other flags:

```bash
node generate-token.js --json    # dump the raw payload (before encoding)
```

## What's in the token?

Aggregated stats only — no prompts, no conversation content:

- Per-model token counts (input / output / cache write / cache read)
- Estimated dollar cost (computed from public Anthropic pricing)
- Total messages, sessions, active days
- Busiest day, peak hour, longest session, first-use date

The source file (`~/.claude/stats-cache.json`) itself only stores aggregates. Prompts live in per-session JSONLs that this tool does not read.

## Notes

- **Claude Code only.** The Claude desktop app stores conversations server-side, so there's no local usage data to receipt-ify.
- **Costs are estimates.** The cache file's `costUSD` field is always 0, so the script computes from token counts × public pricing: Opus $15/$75 in/out per MTok, Sonnet $3/$15, Haiku $1/$5, plus cache write/read tiers. Unknown model names fall back to Sonnet pricing.
- **Sound** in the web receipt requires a user gesture — auto-load from a URL hash plays silently. Paste the token and click Print to hear the printer.
- Respects `prefers-reduced-motion`.

## Files

- `generate-token.js` — Node CLI, no dependencies (Node ≥ 12).
- `index.html` — single-page receipt viewer, no dependencies. Uses the browser's native `DecompressionStream` for gzip decode (Chrome 80+, Safari 16.4+, Firefox 113+).
