# Tag teams preview

Development branch: `tagteams`. The regular GitHub Pages game continues to use `main`.

The test build is published separately from this branch. Render runs `node scripts/build-tagteams-preview.cjs` and serves `tagteams-preview/`. Automatic deploys follow commits to `tagteams` only. No Pages workflow or production branch settings are changed.

The preview has its own browser origin and explicit career and match save keys. It does not automatically load or migrate a normal career. A manually imported career is a separate preview copy. Use **New career**, sign two affordable wrestlers, and open **Roster → Tag teams** to form a partnership. The normal singles game can still be played.

TT1 includes formation, rename, pause/resume, splitting, reunion history and ownership reconciliation. Tag matches, chemistry progression, AI teams, tag titles, promos and after-bell extensions follow in later stages. See [the full plan](tag-teams-plan.md).

The build runs targeted membership, career persistence, ownership and save-isolation scenarios plus the existing save-integrity suite. It verifies entry-point assets before publishing. These checks do not replace a browser playtest.
