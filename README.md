# QuizJive

**[Play QuizJive](https://is.gd/quizjive)** · Live multiplayer trivia in English and Urdu

Host a quiz from a laptop or tablet. Players scan a QR code or enter the room code on their phones. A separate projector view shows the questions, answer distribution and leaderboard.

## Play a round

1. Choose **Host a game**. Write your own questions, mix topics from the bank or select **Quick play**.
2. Set the voting time and open the lobby. Share the player link or room code. Keep the host link private.
3. Start the round and pick a tile. Everyone can change their answer until voting closes. Each correct player earns the tile value.
4. The next pick rotates among players with the fewest turns, favoring correct answers within that group.

QuizJive includes 340 bilingual questions across 22 categories. The built-in answer key is public in this repository. Hosts can save multiple custom games in their browser. Export a game to move it between devices. Export files include the answers.

## Run the tests

Use Node.js 22.13 or newer with npm. The build and tests use Node built-ins and in-memory SQLite.

```sh
git clone https://github.com/shoq1ab/quizjive.git
cd quizjive
npm test
```

The tests cover room isolation, host permissions, voting, scoring, question rotation, custom games, bilingual answer order and search metadata.

## Run locally

Copy `wrangler.example.jsonc` to `wrangler.jsonc`. The example database ID is a placeholder for local use. Then run the following from the project folder.

```sh
npm run build
npx wrangler@4 d1 migrations apply quizjive --local
npx wrangler@4 dev
```

Open the printed URL. To simulate several players on one computer, use separate browser profiles. For a two-player smoke test, run `node scripts/smoke.mjs http://127.0.0.1:8787` in another terminal, adjusting the port if necessary.

## Deploy your own instance

The app uses a Cloudflare Worker and D1. GitHub Pages alone cannot run the multiplayer server.

1. Run `npx wrangler@4 login` and `npx wrangler@4 d1 create quizjive` in your own Cloudflare account.
2. Put the returned database ID in your local `wrangler.jsonc`. Keep the binding named `DB`. Use a unique Worker name if needed.
3. Replace the public shortcut `is.gd/quizjive` in `worker/home.html`, `worker/index.html`, `worker/setup.js` and `scripts/brand.mjs` with the address for your instance. QR links use the current origin.
4. Run `npm test`, then `npx wrangler@4 d1 migrations apply quizjive --remote` and `npx wrangler@4 deploy`.

Rooms expire after 24 hours. Creating a new room removes expired records. Keep local configuration, database contents, exported games and private host links out of Git.

## Source guide

| Path | Purpose |
| --- | --- |
| `worker/home.html`, `worker/index.html` | Homepage and live game screens |
| `worker/author.js`, `worker/setup.js`, `worker/validate.js` | Game editor, lobby and validation |
| `worker/engine.js`, `worker/index.js` | Game rules, room API and persistence |
| `worker/clues.json`, `worker/urdu.json` | Question bank and translations |
| `drizzle/` | D1 schema migrations |
| `scripts/` | Build, tests and deployment checks |
