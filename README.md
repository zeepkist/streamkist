# Streamkist

Twitch stream notifications for game communities on Discord.

[Website](https://streamkist.zeepki.st/) · [Invite bot](https://discord.com/oauth2/authorize?client_id=1324441059983495240)

## Development

Requires **Bun 1.4.4**. Dependencies follow a three-day minimum release age.

```sh
bun install --frozen-lockfile
bun run dev
```

Edit homepage sections in `app/components/` and commands, donations, and demo fixtures in `shared/content.ts`.

## Public statistics

Open `/stats/` for the current UTC month. Share a category with `/category/zeepkist?period=2025-02&metric=peak` or a streamer with `/streamer/wopian?period=all`. Use a four-digit year for annual rankings.

The static site reads `/streamkist/discovery` for rankings and `/streamkist/live` for active announcements. Live cards refresh on navigation or tab return. Peak viewers use the highest observed viewer count for one livestream, regardless of how many servers received the announcement.

Apply the ZeepCentraal Diesel migration `20261222010000_streamkist_announcements` before deploying the API and then the site. Earlier history uses the original watch and reservation time for delivered messages. Later Discord edits may have overwritten evidence of category changes.

## Checks

```sh
bun run typecheck
bun run test
bun run lint
bunx biome format .
bunx prettier --check "app/**/*.vue"
bun run build
bunx playwright install chromium
bun run test:browser
```

To use installed Chrome, set `PLAYWRIGHT_CHANNEL=chrome`.

After dependency changes, run `bun dedupe` and `bun dedupe --check`.

## Static deployment

```sh
bun run build
bun run preview
```

Build output: **`.output/public`**, including a client-rendered Nuxt SPA shell, assets, `404.html`, and a SHA-256 release manifest. Serve the entire directory with a static web server. Serve `index.html` for extensionless routes, including `/stats/`. Keep missing files and `/_nuxt/` requests out of the fallback. JavaScript is required.

Development runs at `http://localhost:5000`; preview uses `http://127.0.0.1:5000`. Override preview port with `PORT`. With preview running, check HTTP output in another terminal:

```sh
bun run check:http http://127.0.0.1:5000
```

CI validates pull requests, `main`, and manual runs. Successful builds upload `streamkist-static.tar.gz`; only `main` publishes:

```text
ghcr.io/zeepkist/streamkist/static:latest
ghcr.io/zeepkist/streamkist/static:sha-<commit>
```

Container images hold static files at `/site`. Docker target `production` builds from source; `artifact` packages an existing build. Extract files for hosting; images have no application runtime.

Regenerate the social preview with `bun run render:social`. Requires Playwright and access to the DINish font CDN.
