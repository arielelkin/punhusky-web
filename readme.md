# PunHusky Comedy Club

Run `npm ci` and `npm run dev` for the standalone club. The club plays each line with the browser’s built-in speech synthesizer (available voices vary by device) and advances after the laugh. A short house chime checks playback before the first entrance. When autoplay is blocked, tap the usher’s sound prompt.

`npm run build` type-checks and builds the standalone site into `dist/site` and the Reddit app into `dist/client` and `dist/server`. Serve the contents of dist/site on a static host.

The standalone site fetches r/3amjokes posts at launch and again when it needs fresh material. It queries Arctic Shift’s public Reddit index for up to 50 posts in a randomly chosen seven-day window, filters for playable two-part jokes, then draws randomly from the highest-scoring third. It needs no server or API key. If the feed fails, the performer announces the error and the audience can retry.

The Reddit edition fetches directly from the all-time, yearly and monthly Reddit top listings using Devvit-managed authentication. Both editions remember post IDs and text fingerprints in this browser to avoid repeats and offer a retry when a feed fails or has no unheard material. Run `npm run playtest` for a test installation. The moderator menu can create a club post.

See the [acknowledgements](acknowledgements.md) for audio, art, and typography credits.
