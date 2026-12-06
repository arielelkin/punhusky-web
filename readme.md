# PunHusky Comedy Club

Run `npm ci` and `npm run dev` for the standalone club. The club plays each line with a bundled meSpeak synthesizer and advances after the laugh. A short house chime checks playback before the first entrance. When autoplay is blocked, tap the usher’s sound prompt.

`npm run build` type-checks and builds the standalone site into `dist/site` and the Reddit app into `dist/client` and `dist/server`. Serve the contents of dist/site on a static host.

The standalone site fetches r/3amjokes posts at launch and again when it needs fresh material. It queries Arctic Shift’s public Reddit index for 100 posts before a randomly chosen date, filters for playable two-part jokes, then draws randomly from the highest-scoring third. It needs no server or API key. Archive scores and availability depend on the index.

The Reddit edition fetches directly from the all-time, yearly and monthly Reddit top listings using Devvit-managed authentication. Both editions remember post IDs and text fingerprints in this browser to avoid repeats, link to the original post, and offer a retry when a feed fails or has no unheard material. Run `npm run playtest` for a test installation. The moderator menu can create a club post.

Portraits come from the original arielelkin/punhusky iOS app.

The sign uses Audiowide by Astigmatic, bundled under the SIL Open Font License (public/fonts/OFL.txt). The room recordings are edited CC0 clips from Freesound: [Applause, small audience by nervousneal](https://freesound.org/people/nervousneal/sounds/500977/), and [Person coughing by Sadiquecat](https://freesound.org/people/Sadiquecat/sounds/806703/).
