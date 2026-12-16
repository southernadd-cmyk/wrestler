# itch.io packaging

The existing public listing is https://theofficewm.itch.io/theofficewm. This tool packages the regular edition only; it does not publish or change the listing.

Run `python3 scripts/package-itch.py --candidate` from a clean checkout to build a local test candidate. Alternatively run the Build itch.io ZIP workflow. PR checks are limited to packaging-related changes. The candidate is explicitly labelled NOT-FOR-UPLOAD.

At review on 16 December 2026, the tracked regular-edition package contained 1,327 files and 91,105,809 extracted bytes (Git tree metadata, before packaging). The default configured 1,000-file guard is exceeded. Confirm the actual approved itch.io limits for this account before using `--approved-file-limit`; do not assume approval. The script also checks size, archive integrity and local HTML references. Do not remove assets merely to pass the guard.

Before uploading, extract the ZIP and test the current game through a local HTTP server: new career, saves, promo banks, singles/tag matches, BETA-VISION, audio and feedback. Then verify the actual itch.io embed and save behavior. Static checks do not prove dynamic dependencies or embed compatibility.

Switch Edition is distributed separately. Historical listing copy and older release plans remain in PR #937.
