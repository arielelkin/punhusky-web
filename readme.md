# PunHusky Comedy Club

Run `npm ci` and `npm run dev` for the standalone club. The club plays each line with meSpeak 2.0.2 and the bundled cast profiles through Web Audio and advances after the laugh. A short house chime checks playback before the first entrance. When autoplay is blocked, tap the usher’s sound prompt. If voice playback fails, the show pauses on the current line. Retry voice replays it from a tap, or the listener can leave.

`npm run build` type-checks and builds the standalone site into `dist/site` and the Reddit app into `dist/client` and `dist/server`. Serve the contents of dist/site on a static host.

The standalone site fetches r/3amjokes posts at launch and again when it needs fresh material. It queries Arctic Shift’s public Reddit index for up to 50 posts in a randomly chosen seven-day window, filters for playable two-part jokes, then draws randomly from the highest-scoring third. It needs no server or API key. If the feed fails, the performer announces the error and the audience can retry.

The Reddit edition fetches directly from the all-time, yearly and monthly Reddit top listings using Devvit-managed authentication. Both editions remember post IDs and text fingerprints in this browser to avoid repeats and offer a retry when a feed fails or has no unheard material. Run `npm run playtest` for a test installation. The moderator menu can create a club post.

Before publishing, CI exercises the built site in Chromium and mobile-emulated WebKit. To run the same checks locally, run `npm test`, `npx playwright install chromium webkit`, then `npm run test:browser`. Set `PUNHUSKY_TEST_URL` to run against an existing deployment. Tests supply deterministic joke responses, check synthesized audio and playback recovery, and retain browser traces on failure. For iOS release verification, open Safari on a physical iPhone, listen to the first setup and punchline from a fresh page, and test the entrance sound tap, a voice retry, and leaving during a pause. A browser event alone cannot establish that the speaker produced sound.

See the [acknowledgements](acknowledgements.md) for audio, art, and typography credits.
