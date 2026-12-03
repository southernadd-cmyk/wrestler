# The Office — itch.io release kit

## Page setup

- Title: The Office — Wrestling Management
- Short description: Manage the wrestlers, not the promotion. A retro British wrestling management sim.
- Classification: Games
- Kind: HTML game
- Status: In development (public beta v1.0)
- Price: Free
- Genre: Simulation
- Suggested tags: Wrestling, Management, Sports, Strategy, Retro, Pixel Art, Singleplayer
- Embed: Click to play, with fullscreen support. Enable mobile-friendly only after testing the actual itch.io embed.
- Cover candidate: existing game artwork at `assets/share-card.png` (1200 × 630); preview its crop before publishing.

## Listing description

**The matches are scripted. The people aren't.**

Imagine a classic football management game set in the world of independent British professional wrestling. You manage a stable of wrestlers, not an entire promotion. Bookers decide the results; your job is to get your talent booked, make the match work and keep your business afloat.

- Scout and sign fictional wrestlers across a living regional circuit.
- Negotiate bookings, fees, billing and finishes.
- Manage training, fatigue, morale, egos and backstage politics.
- Form tag teams and chase championships across four rival promotions.
- Plan bouts, work the microphone and make live ringside decisions.
- Watch animated matches on BETA-VISION, or use the original commentary view.
- Follow the latest news and rankings through Ringfax, a retro Teletext-style service.

**Public beta — playtesters wanted**

Start a new career and play naturally. I'm particularly interested in whether the first week makes sense, whether you enjoy match night and whether you'd come back for another session.

Use Public beta feedback on the title screen or Give feedback / report a bug in career settings. You can also leave feedback in the comments here. No purchase is needed.

Your career saves in your browser. Export your save from Game → Settings & saves to keep a portable copy. Careers on the existing website do not automatically transfer into itch.io.

Existing web edition: https://southernadd-cmyk.github.io/wrestler/

## Promotional captures (from the actual release build)

Use real gameplay rather than generated mock screenshots. Capture at 1440 × 900 or 1920 × 1080 with browser chrome hidden. Keep the default visual theme and fictional player data.

1. Title screen: logo, tagline, poster and new-career options.
2. Roster or booking screen: dense management interface, portraits and a meaningful decision.
3. Match planning: agreed finish and selectable layout.
4. BETA-VISION: an active match with commentary and animated ring visible.
5. Tag team screen or tag match.
6. Ringfax: news or rankings.

Trailer: 25–35 seconds, start with the title and tagline, show roster/booking, match planning, a striking BETA-VISION moment, tag wrestling and Ringfax; end with "Free browser game · Playtesters wanted". Avoid showing menus for too long. Do not fake gameplay footage.

## Packaging and publishing

1. Run the **Build itch.io ZIP** workflow on the intended release ref (Actions → Run workflow). The initial packaging PR produces a clearly labelled local-test candidate, not an approved upload. Enter an increased file limit only after itch.io support confirms it.
2. Download the `the-office-itch-upload` Actions artifact, extract its outer archive and upload the inner `the-office-html5.zip`.
3. Alternatively run `python3 scripts/package-itch.py` from a complete Git checkout, using Python 3.8 or newer. Output: `dist/the-office-html5.zip`.
4. The script includes tracked assets and the main, feedback and BETA-VISION HTML entry points. It excludes other editions, tests, labs and docs outside assets. The default upload build refuses to exceed the published limits. The first run found 1,325 files and 90,520,261 extracted bytes. Request a 2,000-file limit from itch.io support (https://itch.io/support), or audit assets. Do not silently drop dialogue, portraits or music. For local testing only, run `python3 scripts/package-itch.py --candidate` or download the PR candidate artifact. This ZIP is explicitly not for upload. After approval, run the manual workflow with the actual confirmed file limit (or use `--approved-file-limit NUMBER` locally).
5. Create a draft project at https://itch.io/game/new. Select HTML game, upload the ZIP and mark it playable in the browser.
6. Test the actual draft: new career, save/resume, export/import, match planning, singles and tag match with audio and BETA-VISION, feedback copy/download and desktop/mobile fullscreen. Check network errors and any iframe/storage limitations. Confirm all asset references work and the user can return from the feedback page.
7. Accurately complete the AI Disclosure section for any generative-AI-produced code, images, writing or audio used in the final release, as applicable. Verify rights and credits. Traditional procedural simulation and fuzzy logic are distinct from generative AI.
8. Upload real screenshots, cover and trailer when captured. Enable comments for account-holding testers. Preview the listing, then publish once the build and privacy checks pass.

Official documentation:
- https://itch.io/docs/creators/html5
- https://itch.io/docs/creators/getting-started
- https://itch.io/docs/creators/quality-guidelines

No itch.io account or public listing has been created by this kit. Actual ZIP production and capture are subject to validation.
