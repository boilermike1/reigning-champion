# Reigning Champion

A game where visitors to your website type anything they like ("a shark in a bow tie", "the concept of Mondays") and send it in to fight the current champion. The winner stays on, and there is one champion for everyone.

Claude Haiku screens each challenger, sets the odds and calls the fight. A random draw weighted by those odds picks the winner. Google's Gemini image model draws each fighter the first time it enters. The game runs on one Cloudflare Worker with D1 and R2, and the page has no framework or build step.

You can play it at [mikemendel.com/games/champion](https://mikemendel.com/games/champion/).

## How a fight works

```
Visitor types a name  →  Turnstile  →  Haiku: screen it, score it, describe it
                                                    ↓
              Gemini: draw it  →  Haiku: check the drawing      Haiku: set the odds
                                                    ↓                    ↓
                                                    └──→  random draw picks the winner
                                                                         ↓
                    Page animates the fight  ←  Haiku: call the fight, pick the moves
```

- **Odds, then a draw.** In my early testing, when Claude picked the winner directly, it fell for the same fighter nearly every time (a snail won 10 out of 10). Now Claude gives a percent chance without knowing which fighter holds the title, and sees the two in random order. The draw does the rest.
- **Rock, paper, scissors.** Claude rates how squarely each fighter's nature hits this particular opponent's weak spot, and isn't shown the scores. A fighter that does well against everyone has part of that edge taken back. In a round-robin of 14 fighters, the matchup explained about 80% of the odds, up from 20% when Claude simply gave a percent chance.
- **Champions tire.** Each win takes 2 points off the champion's chances, up to 30, so no one is likely to hold the title for very long.
- **A second read.** The fight report occasionally sounded as if the wrong fighter had won. A separate Haiku call now reads each report and says who lost. If that doesn't match the result, the report is rewritten once, and after that a plain closing line is used.
- **Close fights.** The code decides who has the upper hand in each of the five lines before Claude writes them. The loser always gets two, so the result isn't obvious until the end.
- **Animated by the script.** Claude picks a move for each line (charge, slam, trap and so on) and how the loser leaves. `arena.js` turns those into a canvas animation, using the drawing with its background removed.
- **Something to watch while you wait.** A drawing usually takes 7 to 15 seconds, so a hologram made of emoji stands in until it's ready.
- **Wall of champions.** Three wins in a row earns a permanent place. Past champions can be sent back in, and any drawing can be saved with a transparent background.
- **A second try at drawing.** Claude checks every drawing. When it turns one down, it rewrites the description to remove the problem and Gemini draws again, once. A fighter that still has no drawing appears as emoji.
- **Fight log.** Every finished fight is listed at the bottom of the page, with the odds and how it went, and can be played again.
- **One ring for everyone.** If two people fight at once, each fight is judged on its own and saved in the order it finishes. When the title changes hands partway through, the slower challenger faces the new champion instead. Anyone else on the page sees the fight live; the page asks for news every few seconds.

## Limits and safeguards

- A daily AI budget for the whole game, held in advance so that simultaneous fights can't overspend it. The last $0.25 of the day goes to fights without new drawings. The budget can be raised until a set date in `wrangler.jsonc`.
- A daily number of fights per visitor, counted by a salted hash of the IP address. IPv6 addresses are grouped by home network (/64), since devices change them through the day. The address itself is never stored.
- Cloudflare Turnstile on every entry, and an on/off switch.
- An admin page, behind Cloudflare Access, that shows every entry and takes any fighter down. If the champion is removed, the title goes back to the one before it.

| Path | What it is |
|---|---|
| [`src/champion.js`](src/champion.js) | The rules: entries, fights, limits, budget, wall, admin |
| [`src/champion-ai.js`](src/champion-ai.js) | The prompts, the referee and the drawing |
| [`src/claude.js`](src/claude.js), [`src/gemini.js`](src/gemini.js) | One function each: a Claude call that returns JSON, and a Gemini picture |
| [`src/index.js`](src/index.js), [`src/access.js`](src/access.js) | Routes, Turnstile, and the Access check for `/admin` |
| [`public/champion.js`](public/champion.js) | The page: entering, waiting, fighting, the wall |
| [`public/ideas.js`](public/ideas.js) | The suggested challengers, which change every day |
| [`public/arena.js`](public/arena.js) | The animation: background removal, particles, moves |
| [`public/emoji.js`](public/emoji.js) | Guesses emoji from what's typed, for the preview |

## A note on the screening prompt

The list of what to block in `src/champion-ai.js` is a **starting template**. It covers the main categories, but you should test it with your own tricky entries and add rules as you find gaps. The version on my site is longer and stays private, since publishing every rule makes it easier to write entries that slip between them. The drawing check, the budget and the admin page are the backstops.

## Set it up

You need Node 22+, a Cloudflare account, an Anthropic API key, and a Gemini API key on a paid tier.

```bash
npm install
cp .dev.vars.example .dev.vars            # add your two API keys
npm run db:local                          # create the tables and the first champion
npm run seed:local                        # add the first champion's drawing
npm run dev
```

`/admin/` works locally without a login (`ADMIN_LOCAL_BYPASS=1`). Settings are in `wrangler.jsonc`.

## Deploy

1. `npx wrangler d1 create reigning-champion`, and paste the `database_id` into `wrangler.jsonc`.
2. `npx wrangler r2 bucket create reigning-champion-images`, then `npm run db:remote` and `npm run seed:remote`.
3. **Turnstile:** create a widget for your domain and put the site key in `TURNSTILE_SITE_KEY`.
4. **Secrets:** `npx wrangler secret put` for `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `TURNSTILE_SECRET` and `VISITOR_SALT` (any long random string).
5. **Admin:** in Cloudflare Zero Trust, add an Access application for `your-domain/admin` and `your-domain/api/admin` that allows only your email. Put the team domain in `ACCESS_TEAM_DOMAIN` and the audience tag in `ACCESS_AUD`.
6. `npm run deploy`, then add a custom domain or route.

## Costs

About 5 cents for a fight with a new drawing, almost all of it the picture, and well under a cent for one without. With the defaults ($2 a day in total), the worst case is about $60 a month. Cloudflare's free tiers should cover the rest at this scale.

## License

MIT
