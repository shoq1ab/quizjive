# QuizJive

**[Play QuizJive](https://is.gd/quizjive)** · Live multiplayer trivia in English and Urdu · [MIT license](LICENSE)

Host a quiz from a laptop or tablet. Players scan a QR code or enter the room code on their phones. A separate projector view shows the questions, answer distribution and leaderboard.

[![QuizJive homepage with the room code field and Host a game button](docs/images/homepage.png)](https://is.gd/quizjive)

## Play a round

1. Choose **Host a game** and **Take the host tour** to practice. Pick a question theme, select 4–8 categories, then use **Quick play**, **Choose topics** or **Write my own**.
2. Set the voting time and open the lobby. Share the player link or room code. Keep the host link private.
3. Start the round and pick a tile. Everyone can change their answer until voting closes. Each correct player earns the tile value.
4. The next pick rotates among players with the fewest turns, favoring correct answers within that group.

QuizJive includes 1,236 bilingual questions (1,208 regular questions and 28 tie-breakers) across 42 categories. The built-in answer key is public in this repository. Hosts can save multiple custom games in their browser. Export a game to move it between devices. Export files include the answers.

## Question themes

General combines 32 categories. World Tour, Science Lab, Game Night and Pop Culture are focused collections from General with shared history. Pakistan groups 10 categories covering trivia and TV dramas. Each built-in category adds four questions for 16–32 tiles. Saved games from earlier releases can still have fewer categories. Each category has at least two full sets per difficulty from a fresh history. Quick play can rotate topics across games. Visual themes work with all collections.

Choose **Easy**, **Medium**, **Hard** or **Mixed** during setup. Difficulty is relative to the topic. Mixed is the default and draws at least one question at each level per built-in category, ordered from easiest to hardest. The fourth comes from the largest remaining level. Single-level boards keep the same difficulty across all four point values. Saved games remember the setting. Handwritten questions and bonus tie-breakers are independent of difficulty. Switching levels keeps your history. A category needs four fresh questions matching your setting.

Research references for the expansion include [NASA on Io](https://science.nasa.gov/jupiter/jupiter-moons/io/facts/), [NOAA on thermoclines](https://oceanservice.noaa.gov/facts/thermocline.html), the [National Assembly of Pakistan](https://www.na.gov.pk/en/content.php?id=75), [Guinness World Records on squash](https://www.guinnessworldrecords.com/world-records/84769-most-wins-of-the-british-open-squash-championships-male) and HUM TV’s credits for [Mann Jogi](https://hum.tv/dramas/mann-jogi/) and [Zard Patton Ka Bunn](https://hum.tv/dramas/zard-patton-ka-bunn/).

### Question history

Built-in questions are reserved when dealt, including boards prepared but never started. A random browser key links new rooms on the same site to the same shuffled queues, including tie-breakers. Presets, mixes and library games draw from the same bank. Handwritten questions stay fixed. A different browser, device, private session or cleared storage creates a separate history. Hosts using the same browser profile share one history.

Use **Reset history** on the setup screen or under **Settings** between rounds. This makes all built-in questions available again. Existing deals, scores and saved games stay intact when resetting all history. A private host link grants control of that room and its shared history.

### Developer metrics

Apply the D1 migrations before deploying. The private dashboard at `/admin` requires a separate owner key. Only signed-in sessions receive chart data. The public game and host links have no access. Sessions expire after 12 hours. Sign out on shared devices. The dashboard supports 7, 30 and 90 days, all time and CSV export.

To enable it on your own deployment, generate a random 32-byte key in a password manager (64 hexadecimal characters). Keep the key private. Store only the lowercase hexadecimal SHA-256 digest of the exact key text as the Worker secret `ADMIN_KEY_HASH` using `npx wrangler secret put ADMIN_KEY_HASH`. Rotating this secret invalidates existing sessions. Without the secret the admin route stays disabled. Never commit secrets or session cookies.

For database administrators, query `SELECT * FROM developer_totals;` or `SELECT * FROM daily_usage ORDER BY day_utc DESC LIMIT 30;` in the private D1 console.

Daily UTC counts include room creation, round starts, rounds receiving a first vote (games played), played rounds reaching their last regular reveal, player joins, questions opened and initial answers. Changes to a vote do not count again. Joins are not unique people. Tests using the live service count too. No player names, answer text or host keys are stored in the analytics table. Aggregate counters and the separate pseudonymous question queues outlive temporary rooms.

### Sample topics in General

| Subject | Categories |
| --- | --- |
| Everyday Life | On the Move, Professions, Garden Hunt, Mental Math |
| World Tour | Capital Hop, Flag Files, Postcard Places, River Routes |
| Science Lab | Weather Watch, Element Match, Inside Us, Wild Wonders |
| Pop Culture | Hollywood, Gaming, Pop Music, Brands & Apps |
| Game Night | Cricket Calls, Chess Club, Name the Sport, Sound Check |

Selected references for these original questions include [UNESCO on Petra](https://whc.unesco.org/en/list/326/), [NASA on Ceres](https://science.nasa.gov/dwarf-planets/ceres/facts/), [San Diego Zoo on axolotls](https://animals.sandiegozoo.org/animals/axolotl), [FIDE chess rules](https://handbook.fide.com/chapter/E012023), [IFAB field dimensions](https://theifab.com/laws/2025-26/the-field-of-play/) and [Philharmonia on the oboe](https://philharmonia.co.uk/resources/instruments/oboe/).

New question references include the [Academy Awards](https://www.oscars.org/oscars/ceremonies/2024), [Nintendo](https://www.nintendo.com/us/amiibo/line-up/), [Recording Academy](https://www.grammy.com/albums/21/), [HUM TV](https://hum.tv/dramas/qarz-e-jaan/) and [State Bank of Pakistan](https://www.sbp.org.pk/BankNotes/BankNotes_Features.pdf).

## Music

On phones tap **♫**, then **Play music here**. Each phone starts quiet and remembers its own volume. Host and projector controls are under **Settings → Sound**. Choose **Match theme** for automatic music or select Lounge, Arcade, Island or Cinematic on each device. The original Web Audio score changes for voting and pauses while questions are read. A successful choice or change plays the same short click for every answer. A chime announces the reveal and a correct vote adds two notes on that player’s phone. Effects start enabled after a gesture. Use **Mute effects** separately from music. Volume controls both. Phones play independently, so use only the projector for shared room audio.

## Themes

Choose **Themes** on the homepage or during setup. On smaller phones, tap the multicolor circle. In a live room, open **Settings → Themes**. Preview a look privately, then select **Apply to room** to update the host, projector and phones together. The browser remembers your choice for new rooms.

Six animated styles include Star Voyage, Sakura, Coral Coast, Lantern Festival, Snow Day and Voltage. Motion pauses while a question is on screen and respects reduced-motion preferences. Use the theme picker, projector settings or the phone’s ♫ menu to pause motion locally.

The podium reveals third, then second, then first after a drumroll. The projector hides its leaderboard until gold appears. Tied players share a place, so two people in second leave no third-place medal. The zero-point tie-break takes precedence over score for first place. The drumroll follows the effects control, and the fanfare follows music. The projector can replay the sequence locally.

Each player’s phone shows their own rank, field size, right, wrong, skipped and total points. The final vote counts once per eligible question. Tie-break answers count for participating finalists but are worth zero points. Rank is provisional until a pending tie-break is resolved. Personal counts reset with the round.

The final standings feature a trophy with the selected theme’s emblem, fireworks in its colors and animated decorations. An available tie-break delays the finale until the tie is resolved.

Other choices include Paper Arcade, Aurora Glass, Pixel Rush, Matcha Club, Disco Sunset, Gala Night, Tidal Pool, Bubble Pop and Premiere. The theme belongs to the room and stays separate from saved question sets.

## Inside a game

| Write your own questions | Pick a category and point value |
| --- | --- |
| [![Question editor with four choices and the correct answer selected](docs/images/builder.png)](docs/images/builder.png) | [![Bilingual game board with four categories and a live leaderboard](docs/images/board.png)](docs/images/board.png) |

<table>
<tr><th width="25%">Player phone</th><th width="75%">Projector results</th></tr>
<tr>
<td><a href="docs/images/vote.png"><img src="docs/images/vote.png" alt="Player voting for Venus on a phone in English and Urdu"></a></td>
<td><a href="docs/images/results.png"><img src="docs/images/results.png" alt="Projector showing four of six demo players chose Venus and the updated scores"></a></td>
</tr>
</table>

Screenshots show a demo room with fictional players. Select an image to see it full size.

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

## Support QuizJive

[☕ Buy me a coffee](https://buymeacoffee.com/shaxus) to support development. QuizJive stays free to play.

## License

QuizJive is available under the [MIT License](LICENSE). Include the copyright and permission notices when distributing copies or substantial portions of the software.
