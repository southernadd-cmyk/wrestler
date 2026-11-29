# Tag teams preview

Development branch: `tagteams`. The regular GitHub Pages game continues to use `main`.

The test build is published separately from this branch. Render runs `node scripts/build-tagteams-preview.cjs` and serves `tagteams-preview/`. Automatic deploys follow commits to `tagteams` only. No Pages workflow or production branch settings are changed.

The preview has its own browser origin and explicit career and match save keys. It does not automatically load or migrate a normal career. A manually imported career is a separate preview copy. Use **New career**, sign two affordable wrestlers, and open **Roster → Tag teams** to form a partnership. The normal singles game can still be played.

The current preview includes rival team formation, independent Dockside and Pulse Underground tag ladders, scheduled and simulated circuit bouts, tag championships, title histories, four-worker availability, and injury/transfer reconciliation. The other two promotions do not run tags yet. Player teams appear on both ladders, but player-controlled tag bookings and the animated four-person match engine remain the next stage. Chemistry progression, team promos and tag after-bell scenes are also later work. See [the full plan](tag-teams-plan.md).

The build runs targeted membership, career persistence, ownership and save-isolation scenarios plus the existing save-integrity suite. It verifies entry-point assets before publishing. These checks do not replace a browser playtest.
