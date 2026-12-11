# Daily Challenges (Robot Lady)

Bundled for the next update on `test/stick-time`. This is not built or released yet.

- Each pilot gets one challenge per local day. It's picked at random from the 15-challenge pool (seeded by pilot id and date), and it's never the same as yesterday's.
- The reset is at local midnight. An unfinished challenge is replaced. A finished but unclaimed one stays claimable under "Still to claim" (up to 3).
- Every challenge pays a flat **1000 XP** (Stick Time does not double it), plus items and/or a Robot Lady drone encounter.
- There's a floating **DAILY** button (Robot Lady's face) at the bottom right of the map. An orange dot (the same as the friend request dot) shows when a challenge is ready to claim or a Robot Lady drone is waiting.
- The Challenges screen has a Daily section with progress, rewards and a live "New challenge in hh:mm:ss" countdown, plus a "Robot Lady's drones" section. Weekly and Event sections are already built into the screen but stay hidden until they have content.
- Tapping a completed challenge plays the Robot Lady cutscene: she slides in, thanks you, and shows the reward chips. **Take it!** pays out, or **Take it & fly the drone!** pays out and starts the encounter. Nothing is paid until you tap, and each challenge can only be claimed once.
- Art: this uses the existing approved Robot Lady art (`img/npc/robot_lady_{a,b,c}.webp` and the portraits). No new art was needed.

| # | id | Challenge | Goal | Reward (always +1000 XP) | Gate |
|---|----|-----------|------|--------------------------|------|
| 1 | perfect5 | Land 5 PERFECT hits in a row | 5 | VTX Interruptor, Soldering Iron | |
| 2 | streak10 | Win 10 battles in a row | 10 | Beacon + drone encounter | |
| 3 | gymwin | Beat a Gym Boss | 1 | 2 Prop Sets, Stick Time | has a Prop Set or Lv.10+ |
| 4 | gymbattle | Battle at a Community Gym (win or lose) | 1 | 2 Prop Sets, LiPo | has a Prop Set or Lv.10+ |
| 5 | field3 | Win 3 Community Field battles | 3 | drone encounter | |
| 6 | walk2 | Walk 2 miles | 3.2 km | 2 LiPos + drone encounter | |
| 7 | evolve | Evolve a drone | 1 | Stick Time, 2 E6000 | Lv.15+ and a drone with 60+ of its 100 Parts |
| 8 | gift | Gift a drone to a friend | 1 | Beacon + drone encounter | 1+ friend and 2+ drones |
| 9 | trade | Trade a drone with a friend | 1 | Soldering Iron + drone encounter | 1+ friend and 2+ drones |
| 10 | catchtype | Catch (buy) 3 {type} drones | 3 | Beacon, LiPo | owns a Drone Bag |
| 11 | wins15 | Win 15 wild battles | 15 | drone encounter | |
| 12 | spin8 | Spin 8 Prop-Stops | 8 | Prop Set, 2 E6000 | |
| 13 | beattype | Beat 6 {type} drones in the wild | 6 | E6000 + drone encounter | |
| 14 | beatrare | Beat 2 Rare-or-better wild drones | 2 | VTX Interruptor + drone encounter | Lv.11+ |
| 15 | bando2 | Search 2 Bandos | 2 | Soldering Iron, VTX Interruptor | |

{type} is one of LiPo, Digital, Brushless, Carbon or Analog, picked for the day.

Drone encounter odds: Uncommon 45%, Rare 37%, Epic 16.5%, Mythic 1.5%. There are no Commons. Normal wild odds are 55/28/12/4 with Mythics at about 1 in 3000.
Tiers above the pilot's level gate (Rare Lv.11, Epic Lv.15, Mythic Lv.20) are skipped and the rest re-weighted. A Lv.1–3 pilot gets a Common.
Bleedwing #101 is never rolled. Screagle #102 and Flannelbeaver #103 only show up in their own country, using the same region swap as everywhere else. Starters are excluded. Shiny odds are the normal ones.
The encounter waits in the Challenges screen until you beat it: a loss or a flee keeps it. Up to 3 can wait at once. If the queue is full, you get a Beacon instead.
