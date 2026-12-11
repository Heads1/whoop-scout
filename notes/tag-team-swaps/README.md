# Tag-Team Swaps (pt706u)

A mid-fight SWAP (Lv.5+ with the Drone Bag, as before) was already on the normal fight screen. This pass hardened it:
- a swap only goes through on the player's own turn (never while an attack, enemy turn, item throw or KO animation is running);
- only a healthy Battle Team drone other than the flying one can come in (crashed / off-team / same drone are ignored);
- the free swap after a crash only works when the flying drone is really crashed (the existing "Pick another whoop" flow);
- a double tap on SWAP can't stack a second picker, and a stale picker tapped mid-animation just closes.

Smoke: `NODE_PATH=/workspace/bag50/node_modules node tools/shotkit/smoke_tag_team_swaps.js [--shots]`
Shots: 1-swap-button.png, 2-swap-picker.png, 3-right-after-swap.png, 4-small-screen-360x640.png
The WeBleedMan raid (nwc.js) is untouched: it is a replayed shared fight with its own three-drone auto-switch.
