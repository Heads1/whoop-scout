#!/usr/bin/env python3
"""Gen 2 (#104-#128) drone data for Whoop Scout.

Builds the 25 Gen 2 entries (stats, 4 moves, spawn rules) from tools/gen2/gen2_roster.json
(names, types, rarities, dex text, parts colours approved with the v3 art), checks them
against Gen 1's per-rarity ranges, and appends them to game-web/js/monsters.js after #103.
Re-running replaces the Gen 2 block; Gen 1 entries are never touched.

No evolutions yet: non-mythic sig moves are lockedUntilEvo (same as every evolving Gen 1
species), evo text is empty. Add evolutions.js entries later and the evolve UI lights up.

usage: python3 tools/gen2/build_gen2.py [--check]   (--check = validate only, write nothing)
"""
import json, re, subprocess, sys, statistics as st
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
MON_JS = REPO / 'game-web/js/monsters.js'
ROSTER = HERE / 'gen2_roster.json'
GEN1_LAST = 103

# Gen 2 evolutions (#104-#127; Galaxion #128 never evolves). Names have no numbers. grounded = a walker/quadruped that carries
# its motors (no hover bob); hovering forms (jets, wings, a floating serpent) bob like Gen 1's fliers.
# num: (name, grounded, creature)
EVOLUTIONS = {
 104: ('Rocketitan', False, 'armoured rocket-titan warrior on jet boots'),
 105: ('Cometfang', True, 'icy comet wolf'),
 106: ('Grumolith', True, 'hulking cratered moon golem'),
 107: ('Ringrath', True, 'striped gas-giant brute'),
 108: ('Sputnihawk', False, 'solar-winged satellite hawk'),
 109: ('Glintleo', True, 'crystal star lion'),
 110: ('Gulpmaw', True, 'void-maw beast'),
 111: ('Saucerak', True, 'armoured alien saucer invader'),
 112: ('Brainulord', True, 'psychic alien overlord'),
 113: ('Helmonaut', True, 'armoured astronaut knight'),
 114: ('Orbitronus', True, 'space-station colossus'),
 115: ('Rubblebeast', True, 'crystal-asteroid ankylosaur'),
 116: ('Nebulynx', True, 'nebula lynx'),
 117: ('Roverex', True, 'mech-dinosaur Mars rover'),
 118: ('Plutusk', True, 'ice mammoth'),
 119: ('Landerachnid', True, 'lunar-lander spider mech'),
 120: ('Aurorwyrm', False, 'aurora serpent dragon'),
 121: ('Constellursa', True, 'constellation great bear'),
 122: ('Solblaze', True, 'blazing sun warrior'),
 123: ('Marzerker', True, 'red Martian berserker'),
 124: ('Kaboomageddon', True, 'supernova energy demon'),
 125: ('Hatchnovus', False, 'hatched golden star dragon'),
 126: ('Junkraider', True, 'scrap-mech brute'),
 127: ('Amethysaur', True, 'amethyst crystal stegosaur'),
}
EVO_JS = REPO / 'game-web/js/evolutions.js'

# hp, dmg, def, spd  (kept inside Gen 1's range for the same rarity; means track Gen 1's means)
STATS = {
    104: (76, 19, 13, 22), 105: (74, 18, 13, 24), 106: (86, 17, 19, 13), 108: (78, 18, 15, 19),
    109: (72, 19, 12, 23), 115: (82, 17, 20, 13), 116: (84, 18, 16, 15), 126: (80, 18, 17, 16),
    107: (88, 20, 17, 18), 111: (80, 21, 14, 24), 112: (82, 22, 13, 21), 113: (86, 19, 18, 18),
    118: (82, 20, 15, 23), 127: (90, 20, 21, 15),
    114: (96, 23, 18, 20), 117: (94, 23, 19, 17), 119: (96, 22, 21, 18), 120: (88, 25, 14, 27), 121: (92, 25, 15, 26),
    110: (104, 26, 16, 24), 122: (108, 25, 19, 21), 123: (102, 26, 17, 23), 124: (98, 28, 14, 22), 125: (116, 22, 24, 15),
    128: (116, 28, 21, 24),
    # Cosmic Legendaries (Mythic tier): stay inside Gen 1's Mythic ranges and keep the Mythic means within +1 of Gen 1's
    129: (116, 27, 23, 26), 130: (114, 29, 19, 24), 131: (120, 28, 24, 17),
}

def mv(name, short, pow_, acc, text, **fx):
    f = {'acc': float(acc)}
    f.update(fx)
    return dict(name=name, short=short, pow=pow_, text=text, fx=f)

# basic, charged, special1, special2(sig). Shapes and power copied from Gen 1 moves of the same rarity + slot.
MOVES = {
 104: [mv('Countdown Zip', 'Countdown', 50, .95, "Launches on 'three', 95% accuracy; always strikes first.", first=1),
       mv('Exhaust Blast', 'Exhaust', 78, .9, 'Hot exhaust blast, 90% accuracy: enemy DEF -15% for 2 turns.', down={'def': .15}, downT=2),
       mv('Fuel Top-Off', 'Top-Off', 0, 1, 'Tops off its fuel tanks: heals 25% HP.', heal=.25),
       mv('Liftoff Slam', 'Liftoff', 90, .85, 'Full-thrust liftoff slam, 85% accuracy.')],
 105: [mv('Ice Trail', 'Ice Trail', 50, .95, 'Sparkly ice-trail swipe, 95% accuracy.'),
       mv('Comet Punch-Out', 'Punch-Out', 80, .88, 'Full-throttle punch-out dive, 88% accuracy; +15% dodge next turn.', up={'dodge': .15}, upT=2),
       mv('Tail Glide', 'Tail Glide', 0, 1, 'Glides on its glittering tail: dodge +30% for 2 turns.', up={'dodge': .3}, upT=2),
       mv('Perihelion Dash', 'Perihelion', 90, .85, 'Slingshots around the sun, 85% accuracy; high critical chance.', crit=.3)],
 106: [mv('Crater Bonk', 'Crater Bonk', 50, .95, 'Grumpy crater headbutt, 95% accuracy.'),
       mv('Moonfall', 'Moonfall', 82, .85, 'Drops like a moon rock, 85% accuracy; ignores 20% DEF.', pierce=.2),
       mv('Dark Side', 'Dark Side', 0, 1, 'Turns its dark side out: incoming damage -40% for 2 turns.', up={'def': .6}, upT=2),
       mv('Grumpy Glare', 'Grumpy Glare', 85, .85, 'A billion-year glare, 85% accuracy: 40% chance to lower enemy DEF 20% for 2 turns.', downChance=.4, down={'def': .2}, downT=2)],
 108: [mv('Beep Ping', 'Beep Ping', 50, .98, 'Cheerful radio ping, 98% accuracy.'),
       mv('Panel Slap', 'Panel Slap', 85, .85, 'Swings its solar panels, 85% accuracy; high critical chance.', crit=.3),
       mv('Orbit Reboot', 'Reboot', 0, 1, 'Reboots from orbit: heals 25% HP and clears debuffs.', heal=.25, clear=1),
       mv('Static Downlink', 'Downlink', 75, .9, 'Beams down a wall of static, 90% accuracy: enemy accuracy -25% for 2 turns.', down={'acc': .25}, downT=2)],
 109: [mv('Twinkle Flash', 'Twinkle', 50, .95, 'Sparkle flash, 95% accuracy: 20% chance to lower enemy accuracy 20% for 2 turns.', downChance=.2, down={'acc': .2}, downT=2),
       mv('Star Prick', 'Star Prick', 78, .9, 'Two quick star-point jabs, 90% accuracy: hits twice.', hits=[2, 2]),
       mv('Starlight Sip', 'Starlight', 0, 1, 'Soaks up starlight: heals 25% HP and DMG +30% next turn.', heal=.25, up={'dmg': .3}, upT=1),
       mv('Twinkle Burst', 'Burst', 90, .85, 'Bursts into a shower of sparks, 85% accuracy: hits 2 to 3 times.', hits=[2, 3])],
 115: [mv('Pebble Toss', 'Pebble Toss', 52, .95, 'Flings one of its orbiting pebbles, 95% accuracy.'),
       mv('Facet Slam', 'Facet Slam', 82, .88, 'Crashes in edge-first, 88% accuracy.'),
       mv('Crystal Veins', 'Crystal', 0, 1, 'Hardens its crystal veins: heals 25% HP and DEF +25% for 2 turns.', heal=.25, up={'def': .25}, upT=2),
       mv('Meteor Shower', 'Meteor', 88, .85, 'Calls down its pebble moons, 85% accuracy; ignores 25% DEF.', pierce=.25)],
 116: [mv('Stardust Puff', 'Stardust', 50, .95, 'Sparkly dust puff, 95% accuracy: enemy accuracy -15% for 2 turns.', down={'acc': .15}, downT=2),
       mv('Nebula Wash', 'Nebula Wash', 80, .88, 'Rolling gas-cloud slam, 88% accuracy: DEF +15% for 2 turns.', up={'def': .15}, upT=2),
       mv('Star Nursery', 'Nursery', 0, 1, 'Forms a few new stars: heals 30% HP.', heal=.3),
       mv('Cosmic Haze', 'Cosmic Haze', 0, 1, 'Wraps itself in glowing gas: clears stun and status, heals 30% HP, DEF +30% for 2 turns.', heal=.3, up={'def': .3}, upT=2, clear=1)],
 126: [mv('Bolt Toss', 'Bolt Toss', 50, .95, 'Lobs a loose bolt, 95% accuracy.'),
       mv('Scrap Ram', 'Scrap Ram', 75, .9, 'Clangs into the enemy, 90% accuracy: enemy DMG -15% for 2 turns.', down={'dmg': .15}, downT=2),
       mv('Duct-Tape Patch', 'Patch', 0, 1, 'Tapes on spare panels: clears stun, DEF +30% for 2 turns.', up={'def': .3}, upT=2, clear=1),
       mv('Junk Orbit', 'Junk Orbit', 90, .85, 'Whirls a ring of space junk, 85% accuracy: 30% chance to lower enemy DEF 20% for 2 turns.', downChance=.3, down={'def': .2}, downT=2)],
 107: [mv('Ring Toss', 'Ring Toss', 54, .95, 'Flings its ring like a frisbee, 95% accuracy.'),
       mv('Giant Slam', 'Giant Slam', 86, .88, 'Heavy gas-giant body slam, 88% accuracy; 15% chance to stun 1 turn.', stun=.15, stunT=1),
       mv('Hat Tip', 'Hat Tip', 0, 1, 'Tips its ring like a hat: heals 25% HP and DEF +25% for 2 turns.', heal=.25, up={'def': .25}, upT=2),
       mv('Ring Boomerang', 'Boomerang', 92, .9, 'Throws its ring out and back, 90% accuracy: hits twice.', hits=[2, 2])],
 111: [mv('Tractor Tap', 'Tractor Tap', 52, .95, 'Tickling tractor beam, 95% accuracy: enemy accuracy -15% for 2 turns.', down={'acc': .15}, downT=2),
       mv('Midnight Landing', 'Landing', 84, .88, 'Drops out of the sky on top of the enemy, 88% accuracy.'),
       mv('Cloak Field', 'Cloak', 0, 1, 'Shimmers out of sight: dodge +25% for 3 turns.', up={'dodge': .25}, upT=3),
       mv('Probe Beam', 'Probe Beam', 95, .85, 'Full-power abduction beam, 85% accuracy; ignores 30% DEF.', pierce=.3)],
 112: [mv('Bubble Pop', 'Bubble Pop', 52, .95, "Pops a bubble in the enemy's face, 95% accuracy; 20% chance to stun 1 turn.", stun=.2, stunT=1),
       mv('Brain Wave', 'Brain Wave', 85, .88, 'Psychic static pulse, 88% accuracy: enemy DMG -15% for 2 turns.', down={'dmg': .15}, downT=2),
       mv('Big Think', 'Big Think', 0, 1, 'Thinks really hard: clears debuffs, DMG +25% for 2 turns.', up={'dmg': .25}, upT=2, clear=1),
       mv('Mind Meld', 'Mind Meld', 85, .85, 'Locks minds with the enemy, 85% accuracy; 35% chance to stun 1 turn.', stun=.35, stunT=1)],
 113: [mv('Visor Glint', 'Visor Glint', 52, .98, 'Flashes its visor, 98% accuracy.'),
       mv('Moonwalk Kick', 'Moonwalk', 82, .88, 'Moonwalk kick, 88% accuracy; always strikes first.', first=1),
       mv('Oxygen Refill', 'O2 Refill', 0, 1, 'Tops up its air: heals 30% HP.', heal=.3),
       mv('Galaxy Gaze', 'Galaxy Gaze', 90, .85, 'Shows the enemy the galaxy in its visor, 85% accuracy: enemy accuracy -25% for 2 turns.', down={'acc': .25}, downT=2)],
 118: [mv('Moon Buddy', 'Moon Buddy', 52, .95, 'Its little moon bonks the enemy, 95% accuracy.'),
       mv('Icy Orbit', 'Icy Orbit', 84, .88, 'Frosty orbit sweep, 88% accuracy: enemy DEF -15% for 2 turns.', down={'def': .15}, downT=2),
       mv('Frost Shake', 'Frost Shake', 0, 1, 'Shakes off the frost: heals 25% HP and clears debuffs.', heal=.25, clear=1),
       mv('Still a Planet', 'Still Planet', 96, .85, 'Furious full-speed spin, 85% accuracy; high critical chance.', crit=.3)],
 127: [mv('Shard Flick', 'Shard Flick', 55, .95, 'Flicks a crystal shard, 95% accuracy.'),
       mv('Geode Crash', 'Geode Crash', 88, .85, 'Rolls in point-first, 85% accuracy; ignores 20% DEF.', pierce=.2),
       mv('Unchippable', 'Unchippable', 0, 1, 'Refuses to chip: heals 25% HP and DEF +35% for 2 turns.', heal=.25, up={'def': .35}, upT=2),
       mv('Prism Beam', 'Prism Beam', 94, .85, 'Splits starlight into a blinding beam, 85% accuracy; 25% chance to stun 1 turn.', stun=.25, stunT=1)],
 114: [mv('Docking Bump', 'Docking Bump', 58, .95, 'Bumps in like a docking module, 95% accuracy.'),
       mv('Orbital Burn', 'Orbit Burn', 92, .85, 'Full-speed thruster pass, 85% accuracy; +15% dodge next turn.', up={'dodge': .15}, upT=2),
       mv('Recharge Bay', 'Recharge', 0, 1, 'Docks to recharge: heals 30% HP and clears debuffs.', heal=.3, clear=1),
       mv('Ring Spin', 'Ring Spin', 95, .85, 'Spins up its whole habitat ring, 85% accuracy: hits 2 to 3 times.', hits=[2, 3])],
 117: [mv('Selfie Flash', 'Selfie', 58, .95, "Snaps a selfie in the enemy's face, 95% accuracy: enemy accuracy -15% for 2 turns.", down={'acc': .15}, downT=2),
       mv('Six-Wheel Rush', 'Wheel Rush', 90, .85, 'Charges in on all six wheels, 85% accuracy.'),
       mv('Rock Sample', 'Rock Sample', 70, .95, 'Drills out a rock sample, 95% accuracy; high critical chance.', crit=.3),
       mv('Dust Devil', 'Dust Devil', 96, .85, 'Whips up a Martian dust devil, 85% accuracy: enemy accuracy -30% for 2 turns.', down={'acc': .3}, downT=2)],
 119: [mv('Leg Kick', 'Leg Kick', 58, .95, 'Wobbly landing-leg kick, 95% accuracy.'),
       mv('Hard Landing', 'Hard Landing', 92, .85, 'Drops in a little too hard, 85% accuracy; ignores 25% DEF.', pierce=.25),
       mv('Retro Thrusters', 'Retro', 0, 1, 'Fires its retro thrusters to steady itself: heals 25% HP and DEF +30% for 2 turns.', heal=.25, up={'def': .3}, upT=2),
       mv('Touchdown', 'Touchdown', 100, .85, 'Panicked touchdown right on the enemy, 85% accuracy; 30% chance to stun 1 turn.', stun=.3, stunT=1)],
 120: [mv('Shimmer Lash', 'Shimmer', 58, .95, 'Ribbons of light lash out, 95% accuracy: hits 2 to 3 times.', hits=[2, 3]),
       mv('Polar Glow', 'Polar Glow', 88, .85, 'Dazzling curtain of light, 85% accuracy: enemy DMG -20% for 2 turns.', down={'dmg': .2}, downT=2),
       mv('Night Hum', 'Night Hum', 0, 1, 'Hums and fades into the dark: dodge +25% for 3 turns.', up={'dodge': .25}, upT=3),
       mv('Solar Wind', 'Solar Wind', 98, .85, 'Rides a blast of solar wind, 85% accuracy: drains 30% of the damage dealt back as HP.', drain=.3)],
 121: [mv('Star Dot', 'Star Dot', 60, 1, 'Connects the dots, never misses.'),
       mv('Starline Strike', 'Starline', 92, .85, 'Draws a star line straight through the enemy, 85% accuracy; high critical chance.', crit=.3),
       mv('New Pose', 'New Pose', 0, 1, 'Rearranges its stars: heals 25% HP and DEF +15% for 2 turns.', heal=.25, up={'def': .15}, upT=2),
       mv('Star Map', 'Star Map', 95, 1, 'Plots a perfect course: never misses and ignores 20% DEF.', pierce=.2)],
 110: [mv('Little Gulp', 'Little Gulp', 58, .95, 'Takes a bite out of the enemy, 95% accuracy.'),
       mv('Event Horizon', 'Horizon', 100, .82, 'Pulls the enemy past the point of no return, 82% accuracy; ignores 25% DEF.', pierce=.25),
       mv('Spaghettify', 'Spaghettify', 0, 1, 'Stretches the enemy like spaghetti: enemy DEF -25% for 2 turns.', down={'def': .25}, downT=2),
       mv('Singularity', 'Singularity', 108, .82, 'Swallows everything nearby, 82% accuracy: drains 35% of the damage dealt back as HP.', drain=.35)],
 122: [mv('Sunbeam', 'Sunbeam', 58, .95, 'Lazy sunbeam, 95% accuracy.'),
       mv('Solar Flare', 'Solar Flare', 102, .82, 'Too-cool solar flare, 82% accuracy: burns the enemy 8% HP per turn for 3 turns.', burn=.08, burnT=3),
       mv('Shades On', 'Shades On', 0, 1, 'Puts on its shades: DMG +30% for 3 turns.', up={'dmg': .3}, upT=3),
       mv('Full Power', 'Full Power', 106, .84, 'Takes the shades off for one blinding second, 84% accuracy; high critical chance.', crit=.3)],
 123: [mv('Red Dust', 'Red Dust', 58, .95, 'Kicks red dust in the enemy\'s eyes, 95% accuracy: enemy accuracy -15% for 2 turns.', down={'acc': .15}, downT=2),
       mv('Moon Prank', 'Moon Prank', 90, .85, 'Its two moons tag-team the enemy, 85% accuracy: hits twice.', hits=[2, 2]),
       mv('Dust Cover', 'Dust Cover', 0, 1, 'Kicks up a dust storm to hide in: dodge +40% for 2 turns.', up={'dodge': .4}, upT=2),
       mv('Dust Storm', 'Dust Storm', 105, .82, 'Planet-wide dust storm, 82% accuracy: enemy accuracy -30% for 2 turns.', down={'acc': .3}, downT=2)],
 124: [mv('Pop', 'Pop', 60, .95, 'Startled little pop, 95% accuracy; 20% chance to stun 1 turn.', stun=.2, stunT=1),
       mv('Shockwave', 'Shockwave', 104, .82, 'Blasts out a ring of star-stuff, 82% accuracy; 10% recoil.', recoil=.1),
       mv('Deep Breath', 'Deep Breath', 0, 1, 'Takes a deep, shocked breath: heals 35% HP and DMG +20% for 2 turns.', heal=.35, up={'dmg': .2}, upT=2),
       mv('Supernova', 'Supernova', 108, .8, 'Goes off all over again, 80% accuracy: burns the enemy 8% HP per turn for 3 turns.', burn=.08, burnT=3)],
 125: [mv('Peekaboo', 'Peekaboo', 56, .98, 'Peeks out and bonks, 98% accuracy.'),
       mv('Shell Roll', 'Shell Roll', 90, .85, 'Rolls at the enemy inside its cosmic egg, 85% accuracy; 20% chance to stun 1 turn.', stun=.2, stunT=1),
       mv('Shell Hide', 'Shell Hide', 0, 1, 'Ducks back into its egg: heals 30% HP and DEF +35% for 2 turns.', heal=.3, up={'def': .35}, upT=2),
       mv('First Light', 'First Light', 0, 1, 'Shines for the very first time: heals 35% HP, clears burns, DMG +25% for 2 turns.', heal=.35, up={'dmg': .25}, upT=2, clear=1)],
 128: [mv('Starlight Scepter', 'Scepter', 62, .98, 'Royal starlight strike, 98% accuracy; ignores 20% DEF.', pierce=.2),
       mv('Spiral Arm', 'Spiral Arm', 110, .85, 'Sweeps a whole spiral arm across the field, 85% accuracy.'),
       mv('Galactic Core', 'Core Glow', 0, 1, 'Its glowing core flares: heals 30% HP and clears debuffs.', heal=.3, clear=1),
       mv('Hundred Billion Stars', '100B Stars', 108, .9, 'Summons a hundred billion stars at once, 90% accuracy; 25% chance to stun 1 turn.', stun=.25, stunT=1)],

 129: [mv('Gravity Lash', 'Gravity Lash', 62, .97, 'Unseen gravity whip, 97% accuracy; ignores 15% DEF.', pierce=.15),
       mv('Halo Crush', 'Halo Crush', 110, .85, 'Drops a whole galactic halo on the enemy, 85% accuracy.'),
       mv('Phase Shift', 'Phase Shift', 0, 1, 'Slips out of sight: dodge +35% and DEF +20% for 2 turns.', up={'dodge': .35, 'def': .2}, upT=2),
       mv('Dark Flow', 'Dark Flow', 108, .9, 'Drags the enemy into an unseen current, 90% accuracy: drains 25% of the damage dealt back as HP.', drain=.25)],
 130: [mv('Ember Fist', 'Ember Fist', 64, .96, 'Flaming fist, 96% accuracy.'),
       mv('Supergiant Slam', 'Supergiant', 112, .85, 'Swells to a hundred times its size and drops, 85% accuracy.'),
       mv('Fuel Burn', 'Fuel Burn', 0, 1, 'Burns through its last fuel: heals 20% HP and DMG +25% for 2 turns.', heal=.2, up={'dmg': .25}, upT=2),
       mv('Stellar Expansion', 'Expansion', 104, .86, 'Balloons into a wall of flame, 86% accuracy: burns the enemy 10% HP per turn for 3 turns.', burn=.1, burnT=3)],
 131: [mv('Rock Chuck', 'Rock Chuck', 62, .96, 'Chucks a chunk of itself, 96% accuracy.'),
       mv('Impact Event', 'Impact', 110, .82, 'Extinction-level slam, 82% accuracy; ignores 20% DEF.', pierce=.2),
       mv('Debris Ring', 'Debris Ring', 0, 1, 'Pulls a ring of rubble around itself: heals 20% HP and DEF +30% for 2 turns.', heal=.2, up={'def': .3}, upT=2),
       mv('Extinction Event', 'Extinction', 112, .84, 'The dinosaur-ending impact, 84% accuracy: 25% chance to stun 1 turn.', stun=.25, stunT=1)],
}

# spawnTimes, timeBoost, spawnWeather, weatherBoost, why
SPAWN = {
 104: (['day'], 1.8, ['clear'], 1.6, 'Launches on clear sunny days.'),
 105: (['dawn', 'night'], 2.0, ['wind', 'clear'], 1.8, 'Streaks past at dawn and at night, best on clear or windy skies.'),
 106: (['night'], 2.2, ['clear'], 1.5, 'Grumbles out at night, best under clear skies.'),
 108: (['day', 'dusk'], 1.6, ['cloudy'], 1.5, 'Beeps around by day and dusk, likes overcast skies.'),
 109: (['night'], 2.4, ['clear'], 1.8, 'Twinkles on clear nights.'),
 115: (['night'], 1.6, ['wind'], 1.6, 'Tumbles in on windy nights.'),
 116: (['dusk', 'night'], 1.8, ['fog', 'cloudy'], 2.0, 'Drifts in with fog and cloud at dusk and night.'),
 126: (['day'], 1.5, ['rain', 'drizzle'], 1.8, 'Clatters around on rainy days.'),
 107: (['dusk'], 1.8, ['clear'], 1.6, 'Rolls out at dusk on clear evenings.'),
 111: (['night'], 2.5, ['fog'], 2.0, 'Hovers over foggy fields late at night.'),
 112: (['night'], 2.0, ['thunderstorm'], 2.4, 'Picks up thunderstorm static at night.'),
 113: (['dawn', 'day'], 1.7, ['clear'], 1.5, 'Bounces around on clear mornings and days.'),
 118: (['night'], 2.2, ['snow'], 2.6, 'Comes out on cold snowy nights.'),
 127: (['dawn'], 2.0, ['snow', 'clear'], 1.6, 'Sparkles at dawn, best in snow or clear frost.'),
 114: (['day', 'night'], 1.6, ['clear'], 1.8, 'Orbits overhead under clear skies, day or night.'),
 117: (['day'], 2.0, ['wind'], 2.2, 'Rolls around on windy days.'),
 119: (['dusk'], 1.8, ['fog'], 2.0, 'Wobbles down at dusk, often in fog.'),
 120: (['night'], 2.6, ['snow', 'clear'], 1.8, 'Glows on cold clear or snowy nights.'),
 121: (['night'], 2.4, ['clear'], 2.0, 'Only really shines on clear nights.'),
 110: (['night'], 2.2, ['heavy_rain', 'thunderstorm'], 2.0, 'Swallows storms at night.'),
 122: (['day'], 2.4, ['clear'], 2.2, 'Shows off on hot clear days.'),
 123: (['dusk'], 1.8, ['wind'], 2.4, 'Kicks up dust on windy evenings.'),
 124: (['night'], 1.8, ['thunderstorm'], 3.0, 'Goes off in thunderstorms.'),
 125: (['dawn'], 2.5, ['clear'], 1.6, 'Hatches at first light on clear mornings.'),
 128: (['night'], 2.0, ['clear'], 1.5, 'Legendary galaxy. Stronger on clear nights. Very rare, Pilot Lv.20+.'),
 129: (['night'], 2.4, ['fog', 'clear'], 1.5, 'Legendary dark-matter titan. Night only, a little more often in fog or clear skies. Very rare, Pilot Lv.20+.', {'onlyTimes': True}),
 130: (['day', 'dusk'], 2.0, ['clear'], 1.8, 'Legendary red giant. Stronger on clear days and at dusk. Very rare, Pilot Lv.20+.'),
 131: (['dusk', 'night'], 1.6, ['wind', 'thunderstorm'], 2.4, 'Legendary asteroid golem. Rides in on windy or stormy skies, best at dusk and night. Very rare, Pilot Lv.20+.'),
}
SPAWN_W = {'common': 10, 'uncommon': 5.2, 'rare': 2.3, 'epic': 0.75, 'mythic': 0.2}
SPAWN_MIN = {'common': 1, 'uncommon': 1, 'rare': 1, 'epic': 4, 'mythic': 20}
# Pilot-level gate per species (data.js minLvlByNum), taken from Gen 1's spread of gates for the same rarity.
MIN_LVL = {104: 1, 105: 1, 106: 2, 108: 4, 109: 5, 115: 7, 116: 8, 126: 11,
           107: 4, 111: 5, 112: 7, 113: 8, 118: 10, 127: 12,
           114: 11, 117: 12, 119: 13, 120: 14, 121: 15,
           110: 15, 122: 16, 123: 17, 124: 18, 125: 19, 128: 20, 129: 20, 130: 20, 131: 20}
SLOTS = ['basic', 'charged', 'special1', 'special2']
KEY_ORDER = ['num', 'slug', 'name', 'type', 'icon', 'rarity', 'rarityLabel', 'starter', 'evo', 'creature', 'desc', 'stats', 'partsColor', 'moves', 'spawn']


def load_gen1():
    src = MON_JS.read_text(encoding='utf-8')
    js = 'global.window={};require(process.argv[1]);process.stdout.write(JSON.stringify(window.WS_MONSTERS))'
    out = subprocess.run(['node', '-e', js, str(MON_JS)], capture_output=True, text=True, check=True).stdout
    return src, json.loads(out)


def build(roster):
    out = []
    for r in sorted(roster, key=lambda x: x['num']):
        n = r['num']; myth = r['rarity'] == 'mythic'
        hp, dmg, df, spd = STATS[n]
        moves = []
        for slot, m in zip(SLOTS, MOVES[n]):
            sig = slot == 'special2'
            moves.append({'name': m['name'], 'short': m['short'], 'pow': m['pow'], 'text': m['text'], 'sig': sig,
                          'slot': slot, 'lockedUntilEvo': bool(sig and not myth), 'fx': m['fx']})
        t, tb, w, wb, why, *xtra = SPAWN[n]
        spawn = {'spawnTimes': t, **(xtra[0] if xtra else {}), 'timeBoost': tb, 'spawnWeather': w, 'weatherBoost': wb,
                 'w': SPAWN_W[r['rarity']], 'why': why, 'minLvl': SPAWN_MIN[r['rarity']]}
        e = {'num': n, 'slug': r['slug'], 'name': r['name'], 'type': r['type'], 'icon': r['icon'], 'rarity': r['rarity'],
             'rarityLabel': 'Legendary' if myth else r['rarity'].capitalize(), 'starter': False,
             'evo': 'Legendary · does not evolve' if myth else (f"Evolves into {EVOLUTIONS[r['num']][0]}" if r['num'] in EVOLUTIONS else ''), 'creature': r['creature'], 'desc': r['desc'],
             'stats': {'hp': hp, 'dmg': dmg, 'def': df, 'spd': spd}, 'partsColor': r['partsColor'], 'moves': moves, 'spawn': spawn}
        out.append({k: e[k] for k in KEY_ORDER})
    return out


def validate(gen1, gen2):
    errs = []
    g1 = [m for m in gen1 if m['num'] <= 100 and not m.get('starter')]
    keys1 = list(gen1[0].keys())
    weathers = {w for m in gen1 for w in m['spawn'].get('spawnWeather', [])}
    times = {w for m in gen1 for w in m['spawn'].get('spawnTimes', [])}
    fxkeys = {k for m in gen1 for mv_ in m['moves'] for k in mv_['fx']}
    if [m['num'] for m in gen2] != list(range(104, 132)): errs.append('nums not 104..131')
    names1 = {m['name'].lower() for m in gen1} | {mv_['name'].lower() for m in gen1 for mv_ in m['moves']}
    for m in gen2:
        if list(m.keys()) != keys1: errs.append(f"{m['num']} keys differ from Gen 1")
        same = [x for x in g1 if x['rarity'] == m['rarity']]
        for s in ('hp', 'dmg', 'def', 'spd'):
            lo = min(x['stats'][s] for x in same); hi = max(x['stats'][s] for x in same)
            if not lo <= m['stats'][s] <= hi: errs.append(f"{m['num']} {s}={m['stats'][s]} outside Gen 1 {m['rarity']} [{lo},{hi}]")
        if m['name'].lower() in names1: errs.append(f"{m['num']} name clashes with Gen 1")
        for slot in SLOTS:
            mv_ = next(x for x in m['moves'] if x['slot'] == slot)
            pool = [x for g in same for x in g['moves'] if x['slot'] == slot]
            hi = max(x['pow'] for x in pool)
            if mv_['pow'] > hi: errs.append(f"{m['num']} {slot} pow {mv_['pow']} > Gen 1 {m['rarity']} max {hi}")
            if len(mv_['short']) > 12: errs.append(f"{m['num']} short too long: {mv_['short']}")
            bad = set(mv_['fx']) - fxkeys
            if bad: errs.append(f"{m['num']} {slot} new fx keys {bad}")
            pct = re.findall(r'(\d+)% accuracy', mv_['text'])
            if pct and int(pct[0]) != round(mv_['fx']['acc'] * 100): errs.append(f"{m['num']} {slot} text accuracy mismatch")
            if mv_['name'].lower() in names1: errs.append(f"{m['num']} move '{mv_['name']}' clashes with a Gen 1 name")
        if set(m['spawn']['spawnWeather']) - weathers or set(m['spawn']['spawnTimes']) - times: errs.append(f"{m['num']} unknown time/weather")
    enames = [v[0] for v in EVOLUTIONS.values()]
    if sorted(EVOLUTIONS) != list(range(104, 128)): errs.append('evolutions must cover 104..127')
    if len(set(enames)) != len(enames): errs.append('duplicate evolution names')
    for n_ in enames:
        if re.search(r'\d', n_): errs.append(f'evolution name has a number: {n_}')
        if n_.lower() in names1 or n_.lower() in {m['name'].lower() for m in gen2}: errs.append(f'evolution name clashes: {n_}')
    mvnames = [mv_['name'] for m in gen2 for mv_ in m['moves']]
    dup = {x for x in mvnames if mvnames.count(x) > 1}
    if dup: errs.append(f'duplicate move names {dup}')
    # rarity means must not creep above Gen 1 by more than 1 point
    for rar in SPAWN_W:
        a = [x for x in g1 if x['rarity'] == rar]; b = [x for x in gen2 if x['rarity'] == rar]
        for s in ('hp', 'dmg', 'def'):
            ma = st.mean(x['stats'][s] for x in a); mb = st.mean(x['stats'][s] for x in b)
            if mb > ma + 1.0: errs.append(f'{rar} mean {s} {mb:.1f} creeps above Gen 1 {ma:.1f}')
    return errs


def main():
    check = '--check' in sys.argv
    roster = json.loads(ROSTER.read_text(encoding='utf-8'))['drones']
    src, allmon = load_gen1()
    gen1 = [m for m in allmon if m['num'] <= GEN1_LAST]
    gen2 = build(roster)
    errs = validate(gen1, gen2)
    if errs:
        print('\n'.join('FAIL ' + e for e in errs)); sys.exit(1)
    print(f'OK: {len(gen2)} Gen 2 entries validated against {len(gen1)} Gen 1 entries')
    if check: return
    # cut any previous Gen 2 block textually so Gen 1 bytes stay identical
    cut = re.search(r',\n \{\n  "num": 104,', src)
    head = src[:cut.start()] if cut else src[:src.rindex('\n]')]
    block = json.dumps(gen2, indent=1, ensure_ascii=False)[1:-2]   # strip '[' and '\n]'
    MON_JS.write_text(head + ',' + block + '\n];\n', encoding='utf-8')
    (HERE / 'gen2_monsters.json').write_text(json.dumps(gen2, indent=1, ensure_ascii=False) + '\n', encoding='utf-8')
    print('wrote', MON_JS)
    write_evolutions(gen2)


def write_evolutions(gen2):
    """Appends/replaces the Gen 2 entries (#104-#127) in game-web/js/evolutions.js, same shape as Gen 1's."""
    src = EVO_JS.read_text(encoding='utf-8')
    cut = re.search(r',\n "104": \{', src)
    head = src[:cut.start()] if cut else src[:src.rindex('\n};')]
    ents = []
    for m in gen2:
        if m['num'] not in EVOLUTIONS: continue
        name, grounded, creature = EVOLUTIONS[m['num']]
        art = 'an' if creature[0] in 'aeiou' else 'a'
        desc = f"The evolved form of {m['name']}: {art} {creature}." + (' It carries its motors and stomps along instead of hovering.' if grounded else '')
        ents.append(f' "{m["num"]}": ' + json.dumps({'name': name, 'base': m['name'], 'grounded': grounded, 'creature': creature, 'desc': desc}, indent=1, ensure_ascii=False).replace('\n', '\n '))
    EVO_JS.write_text(head + ',\n' + ',\n'.join(ents) + '\n};\n', encoding='utf-8')
    print('wrote', EVO_JS)


if __name__ == '__main__':
    main()
