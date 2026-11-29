# The Office — release checks

Run `node tests/run-tests.cjs` for the nine essential gameplay checks. CI runs the same list on every code change and runs a short real-browser promo/save journey at desktop and mobile sizes. Documentation-only changes do not run the suite.

The release gate checks actual functionality: money, booking, match simulation, settlement, saves, promos, animation and Switch speech/startup. Browser checks ensure controls can be clicked and saved progress resumes, and that promo panels do not overlap. Visual design, exact dimensions and density are reviewed manually. No requirement that arbitrary content fit a particular viewport without scrolling.

Historical phase-specific tests and research diagnostics remain available by explicitly running their individual files; they are not maintained release gates. Do not use a wildcard to run them all. If a genuine defect is found, add a small behaviour check to an existing maintained suite rather than another phase audit. The old standalone audit workflow definitions are not part of the new release process.

Target: a routine code PR completes its checks in approximately 2–3 minutes. Actual CI time must be measured.
