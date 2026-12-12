# 1.0.4 (versionCode 96) packaging
- Built with tools/build_live_apk.sh: LIVE channel (no Test events card, no Xmas/New Year toggles, NWC controls inert), versionName 1.0.4, signed.
- Published as a test pre-release (tag v1.0.4-test1-b96); live stays 1.0.3d b92. Promote later by tagging v1.0.4-b96 with this APK (or rebuild).
- In-app notes: PATCH_NOTES version 1.0.4 (data.js). 1.0.3d kept as PATCH_NOTES_1_0_3D.
- pkg_check.js: packaged-APK checks (NWC dormant, test controls hidden, hidden Xmas Day / New Year golden still on their dates, notes screen). shots_patchnotes.js: screenshots. shots/: results.
- smoke_head_results.txt: exit codes of the full suite on this build. smoke_baseline_*: the failing ones re-run on c0d48d1 (before the notes change).
