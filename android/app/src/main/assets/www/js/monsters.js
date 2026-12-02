window.WS_MONSTERS = [
  {
    "num": 1,
    "slug": "spark-nugget-65",
    "name": "Spark",
    "type": "LiPo",
    "icon": "\u26A1",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": true,
    "evo": "Evolves into Sparkolt",
    "creature": "electric jellybean robot",
    "desc": "A 1S jellybean that crackles with static and cannot sit still.",
    "stats": {
      "hp": 72,
      "dmg": 18,
      "def": 12,
      "spd": 21
    },
    "partsColor": {
      "p": "#FDD40F",
      "a": "#715625"
    },
    "moves": [
      {
        "name": "1S Zip",
        "short": "1S Zip",
        "pow": 50,
        "text": "Quick static dart; always strikes first.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95,
          "first": 1
        }
      },
      {
        "name": "Voltage Sag",
        "short": "Voltage Sag",
        "pow": 75,
        "text": "Surging pack slam, 90% accuracy: enemy DMG -15% for 2 turns.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.9,
          "down": {
            "dmg": 0.15
          },
          "downT": 2
        }
      },
      {
        "name": "Balance Charge",
        "short": "Balance",
        "pow": 0,
        "text": "Heals 25% HP and boosts its next LiPo move +30%.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.25,
          "up": {
            "dmg": 0.3
          },
          "upT": 1
        }
      },
      {
        "name": "XT30 Snap",
        "short": "XT30 Snap",
        "pow": 95,
        "text": "Plugs in hard with a massive spark, 85% accuracy.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.85
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "thunderstorm"
      ],
      "weatherBoost": 2,
      "w": 10,
      "why": "Starter. Storms charge it up.",
      "minLvl": 10,
      "starterFactor": 0.25
    }
  },
  {
    "num": 2,
    "slug": "lipozilla",
    "name": "Lipoz",
    "type": "LiPo",
    "icon": "\u26A1",
    "rarity": "epic",
    "rarityLabel": "Epic",
    "starter": true,
    "evo": "Evolves into Lipozilla",
    "creature": "fire-breathing kaiju lizard made from a puffed LiPo battery",
    "desc": "A puffed-up LiPo kaiju: poke it wrong and it breathes fire, just like a damaged real pack.",
    "stats": {
      "hp": 98,
      "dmg": 26,
      "def": 15,
      "spd": 19
    },
    "partsColor": {
      "p": "#FD9F19",
      "a": "#C42C22"
    },
    "moves": [
      {
        "name": "Balance Lead Lash",
        "short": "Balance",
        "pow": 55,
        "text": "Whips its balance lead, 95% accuracy; 20% chance to stun 1 turn.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95,
          "stun": 0.2,
          "stunT": 1
        }
      },
      {
        "name": "Thermal Runaway",
        "short": "Thermal",
        "pow": 105,
        "text": "Fire breath, 80% accuracy: burns the enemy 8% HP per turn for 3 turns; 10% recoil.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.8,
          "burn": 0.08,
          "burnT": 3,
          "recoil": 0.1
        }
      },
      {
        "name": "Puff Up",
        "short": "Puff Up",
        "pow": 0,
        "text": "Swells like a puffed pack: DEF +40% for 3 turns, loses 5% HP each turn for 3 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "def": 0.4
          },
          "upT": 3,
          "selfBurn": 0.05,
          "selfBurnT": 3
        }
      },
      {
        "name": "Storage Charge",
        "short": "Storage",
        "pow": 0,
        "text": "Calms to storage voltage: heals 35% HP, clears burns, and DMG +25% for 2 turns.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 1,
          "heal": 0.35,
          "up": {
            "dmg": 0.25
          },
          "upT": 2,
          "clear": 1
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "day"
      ],
      "timeBoost": 1.5,
      "spawnWeather": [
        "clear"
      ],
      "weatherBoost": 1.4,
      "w": 0.75,
      "why": "Starter. Hot sunny days.",
      "minLvl": 10,
      "starterFactor": 0.25
    }
  },
  {
    "num": 3,
    "slug": "cine-puff-85",
    "name": "Cinepuff",
    "type": "Digital",
    "icon": "\u{1F3A5}",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": true,
    "evo": "Evolves into Cinebulk",
    "creature": "pufferfish",
    "desc": "A gentle pufferfish cinewhoop that inflates its foam guards when spooked.",
    "stats": {
      "hp": 92,
      "dmg": 18,
      "def": 18,
      "spd": 14
    },
    "partsColor": {
      "p": "#8DEBC4",
      "a": "#1BB0A1"
    },
    "moves": [
      {
        "name": "4K Flash",
        "short": "4K Flash",
        "pow": 50,
        "text": "Crisp lens flash, 95% accuracy: 20% chance to lower enemy accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95,
          "downChance": 0.2,
          "down": {
            "acc": 0.2
          },
          "downT": 2
        }
      },
      {
        "name": "Smooth Pan",
        "short": "Smooth Pan",
        "pow": 80,
        "text": "Full-speed sweeping cine slam, 90% accuracy: DEF +15% for 2 turns.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.9,
          "up": {
            "def": 0.15
          },
          "upT": 2
        }
      },
      {
        "name": "DVR Rewind",
        "short": "DVR Rewind",
        "pow": 0,
        "text": "Rewinds the footage: heals 30% HP.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.3
        }
      },
      {
        "name": "Puff Guard",
        "short": "Puff Guard",
        "pow": 0,
        "text": "Inflates armored foam prop guards: DEF +50% and DMG +25% for 2 turns.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 1,
          "up": {
            "dmg": 0.25,
            "def": 0.5
          },
          "upT": 2
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "fog",
        "cloudy"
      ],
      "weatherBoost": 2,
      "w": 10,
      "why": "Starter. Soft cine light in fog and overcast.",
      "minLvl": 10,
      "starterFactor": 0.25
    }
  },
  {
    "num": 4,
    "slug": "duct-sprite-65",
    "name": "Orangie",
    "type": "Brushless",
    "icon": "\u{1F300}",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": false,
    "evo": "Evolves into Orangiant",
    "creature": "fairy sprite",
    "desc": "A giggly hallway fairy that lives in ducts and bounces off doorframes.",
    "stats": {
      "hp": 74,
      "dmg": 17,
      "def": 13,
      "spd": 19
    },
    "partsColor": {
      "p": "#2B8BBD",
      "a": "#F59114"
    },
    "moves": [
      {
        "name": "Prop Wash",
        "short": "Prop Wash",
        "pow": 50,
        "text": "Choppy duct gust, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "Hallway Bounce",
        "short": "Hallway",
        "pow": 80,
        "text": "High-speed wall ricochet, 88% accuracy; +15% dodge next turn.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88,
          "up": {
            "dodge": 0.15
          },
          "upT": 2
        }
      },
      {
        "name": "Turtle Mode",
        "short": "Turtle Mode",
        "pow": 0,
        "text": "Flips upright: clears stun, DEF +30% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "def": 0.3
          },
          "upT": 2,
          "clear": 1
        }
      },
      {
        "name": "Pixie Ductstorm",
        "short": "Pixie",
        "pow": 90,
        "text": "All four ducts whip up a glitter gale, 85% accuracy: 30% chance to lower enemy accuracy.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.85,
          "downChance": 0.3,
          "down": {
            "acc": 0.2
          },
          "downT": 2
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dawn",
        "day"
      ],
      "timeBoost": 2,
      "spawnWeather": [
        "wind"
      ],
      "weatherBoost": 1.8,
      "w": 10,
      "why": "Daytime pixie that loves a breeze.",
      "minLvl": 1
    }
  },
  {
    "num": 5,
    "slug": "fuzzy-bee-75",
    "name": "Bumblebutt",
    "type": "LiPo",
    "icon": "\u26A1",
    "rarity": "uncommon",
    "rarityLabel": "Uncommon",
    "starter": false,
    "evo": "Evolves into Bumblebrute",
    "creature": "bumblebee",
    "desc": "A buzzy bumblebee whoop that hums a 48kHz ESC tune.",
    "stats": {
      "hp": 78,
      "dmg": 20,
      "def": 13,
      "spd": 23
    },
    "partsColor": {
      "p": "#444950",
      "a": "#FBCC1E"
    },
    "moves": [
      {
        "name": "48kHz Hum",
        "short": "48kHz Hum",
        "pow": 52,
        "text": "ESC whine buzz, 95% accuracy; 20% chance to stun 1 turn.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95,
          "stun": 0.2,
          "stunT": 1
        }
      },
      {
        "name": "2S Twin Punch",
        "short": "2S Twin Punch",
        "pow": 80,
        "text": "Two quick buzzing strikes, 90% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.9,
          "hits": [
            2,
            2
          ]
        }
      },
      {
        "name": "Hive Hot-Swap",
        "short": "Hive Hot-Swap",
        "pow": 0,
        "text": "Swaps to a fresh pack: heals 30% HP.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.3
        }
      },
      {
        "name": "Stinger Thrust",
        "short": "Stinger",
        "pow": 95,
        "text": "Full-throttle stinger jab, 85% accuracy; high critical chance.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.85,
          "crit": 0.3
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dawn",
        "day"
      ],
      "timeBoost": 2.5,
      "spawnWeather": [
        "clear"
      ],
      "weatherBoost": 1.6,
      "w": 5.2,
      "why": "Bees fly on sunny days.",
      "minLvl": 1
    }
  },
  {
    "num": 6,
    "slug": "loop-gremlin-75",
    "name": "Grem",
    "type": "Brushless",
    "icon": "\u{1F300}",
    "rarity": "uncommon",
    "rarityLabel": "Uncommon",
    "starter": false,
    "evo": "Evolves into Gremlock",
    "creature": "gremlin",
    "desc": "A mischievous gremlin that unscrews your prop nuts when you are not looking.",
    "stats": {
      "hp": 80,
      "dmg": 19,
      "def": 13,
      "spd": 24
    },
    "partsColor": {
      "p": "#804EE2",
      "a": "#33339E"
    },
    "moves": [
      {
        "name": "Throttle Punch",
        "short": "Throttle",
        "pow": 55,
        "text": "Crisp throttle jab, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "Power Loop",
        "short": "Power Loop",
        "pow": 92,
        "text": "Huge overhead loop slam, 80% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.8
        }
      },
      {
        "name": "Air Mode",
        "short": "Air Mode",
        "pow": 0,
        "text": "Zero-throttle hang time: SPD and dodge +25% for 3 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dodge": 0.25
          },
          "upT": 3
        }
      },
      {
        "name": "Loose Prop Nut",
        "short": "Loose",
        "pow": 75,
        "text": "Sneakily loosens the enemy prop nut: enemy DMG -25% for 3 turns.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.95,
          "down": {
            "dmg": 0.25
          },
          "downT": 3
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dusk",
        "night"
      ],
      "timeBoost": 2.2,
      "w": 5.2,
      "why": "Gremlins come out after dark.",
      "minLvl": 1
    }
  },
  {
    "num": 7,
    "slug": "pocket-mite-65",
    "name": "Mite",
    "type": "Carbon",
    "icon": "\u{1F6E1}\uFE0F",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": false,
    "evo": "Evolves into Miteclad",
    "creature": "armored beetle bug",
    "desc": "A tiny armored beetle that treats concrete walls like landing pads.",
    "stats": {
      "hp": 82,
      "dmg": 17,
      "def": 17,
      "spd": 14
    },
    "partsColor": {
      "p": "#E0614A",
      "a": "#355362"
    },
    "moves": [
      {
        "name": "Bumper Bash",
        "short": "Bumper Bash",
        "pow": 50,
        "text": "Head-on duct ram, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "Gate Clip",
        "short": "Gate Clip",
        "pow": 82,
        "text": "Hard carbon corner slam, 85% accuracy; ignores 20% DEF.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.85,
          "pierce": 0.2
        }
      },
      {
        "name": "TPU Shell",
        "short": "TPU Shell",
        "pow": 0,
        "text": "Hides in its bendy TPU shell: incoming damage -40% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "def": 0.6
          },
          "upT": 2
        }
      },
      {
        "name": "Mite Bite",
        "short": "Mite Bite",
        "pow": 85,
        "text": "Armored mandibles clamp down, 85% accuracy: 40% chance to lower enemy DEF.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.85,
          "downChance": 0.4,
          "down": {
            "def": 0.2
          },
          "downT": 2
        }
      }
    ],
    "spawn": {
      "w": 10,
      "why": 'Everywhere, any time (the "pigeon" of the roster).',
      "minLvl": 1
    }
  },
  {
    "num": 8,
    "slug": "carbon-viper-85",
    "name": "Carbon Viper",
    "type": "Carbon",
    "icon": "\u{1F6E1}\uFE0F",
    "rarity": "uncommon",
    "rarityLabel": "Uncommon",
    "starter": false,
    "evo": "Evolves into CarboCobra",
    "creature": "viper snake",
    "desc": "A sleek racing serpent that threads park gaps without blinking.",
    "stats": {
      "hp": 90,
      "dmg": 22,
      "def": 17,
      "spd": 21
    },
    "partsColor": {
      "p": "#3B3145",
      "a": "#E03B4A"
    },
    "moves": [
      {
        "name": "Tail Whip",
        "short": "Tail Whip",
        "pow": 55,
        "text": "Fast carbon-fin flick, 98% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.98
        }
      },
      {
        "name": "Split-S Strike",
        "short": "Split-S",
        "pow": 90,
        "text": "Inverted dive, 85% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.85
        }
      },
      {
        "name": "Shed Frame",
        "short": "Shed Frame",
        "pow": 0,
        "text": "Swaps a cracked arm: heals 25% and clears debuffs.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.25,
          "clear": 1
        }
      },
      {
        "name": "Viper Fang",
        "short": "Viper Fang",
        "pow": 95,
        "text": "Razor carbon-edge bite, 85% accuracy: ignores 35% of enemy DEF.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.85,
          "pierce": 0.35
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "day"
      ],
      "timeBoost": 1.8,
      "spawnWeather": [
        "clear"
      ],
      "weatherBoost": 1.5,
      "w": 5.2,
      "why": "Basks on sunny days.",
      "minLvl": 1
    }
  },
  {
    "num": 9,
    "slug": "bando-rhino",
    "name": "Brhino",
    "type": "Carbon",
    "icon": "\u{1F6E1}\uFE0F",
    "rarity": "epic",
    "rarityLabel": "Epic",
    "starter": false,
    "evo": "Evolves into Brhinox",
    "creature": "rhinoceros",
    "desc": "A bando-bashing rhino tank that bounces off concrete pillars and keeps flying.",
    "stats": {
      "hp": 118,
      "dmg": 22,
      "def": 24,
      "spd": 13
    },
    "partsColor": {
      "p": "#B95213",
      "a": "#414C5E"
    },
    "moves": [
      {
        "name": "Horn Tap",
        "short": "Horn Tap",
        "pow": 55,
        "text": "Armored nose-horn jab, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "Bando Charge",
        "short": "Bando Charge",
        "pow": 90,
        "text": "Head-down full-speed charge, 85% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.85
        }
      },
      {
        "name": "Rubble Shrug",
        "short": "Rubble Shrug",
        "pow": 0,
        "text": "Shakes off debris: heals 25% and clears stun.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.25,
          "clear": 1
        }
      },
      {
        "name": "Concrete Kiss",
        "short": "Concrete Kiss",
        "pow": 105,
        "text": "Slams a pillar-hard hit, 80% accuracy: ignores 25% DEF; 25% stun.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.8,
          "stun": 0.25,
          "stunT": 1,
          "pierce": 0.25
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "cloudy",
        "fog"
      ],
      "weatherBoost": 2,
      "w": 0.75,
      "why": "Grey bando days.",
      "minLvl": 4
    }
  },
  {
    "num": 10,
    "slug": "gap-goblin-75",
    "name": "Gablin",
    "type": "Analog",
    "icon": "\u{1F4E1}",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": false,
    "evo": "Evolves into Gablorg",
    "creature": "goblin",
    "desc": "A cheeky fence-hole goblin that slips through gaps before you see it.",
    "stats": {
      "hp": 76,
      "dmg": 18,
      "def": 13,
      "spd": 22
    },
    "partsColor": {
      "p": "#C46DD2",
      "a": "#8038A4"
    },
    "moves": [
      {
        "name": "Whip Flick",
        "short": "Whip Flick",
        "pow": 50,
        "text": "Snappy antenna lash, 98% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.98
        }
      },
      {
        "name": "Squeeze Gap",
        "short": "Squeeze Gap",
        "pow": 85,
        "text": "Slips through a tiny gap, 85% accuracy; high critical chance.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.85,
          "crit": 0.3
        }
      },
      {
        "name": "Channel Hop",
        "short": "Channel Hop",
        "pow": 0,
        "text": "Jumps to a clean channel: dodge +30% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dodge": 0.3
          },
          "upT": 2
        }
      },
      {
        "name": "Snow Fuzz",
        "short": "Snow Fuzz",
        "pow": 75,
        "text": "Analog static burst, 90% accuracy: enemy accuracy -25% for 2 turns.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.9,
          "down": {
            "acc": 0.25
          },
          "downT": 2
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dusk",
        "night"
      ],
      "timeBoost": 2.2,
      "spawnWeather": [
        "drizzle",
        "rain",
        "heavy_rain"
      ],
      "weatherBoost": 1.6,
      "w": 10,
      "why": "Goblin hour and drizzle.",
      "minLvl": 1
    }
  },
  {
    "num": 11,
    "slug": "static-phantom",
    "name": "Static",
    "type": "Analog",
    "icon": "\u{1F4E1}",
    "rarity": "rare",
    "rarityLabel": "Rare",
    "starter": false,
    "evo": "Evolves into Staticore",
    "creature": "ghost",
    "desc": "A giggling signal ghost that vanishes into VTX static.",
    "stats": {
      "hp": 82,
      "dmg": 21,
      "def": 13,
      "spd": 25
    },
    "partsColor": {
      "p": "#403999",
      "a": "#A083E0"
    },
    "moves": [
      {
        "name": "25mW Sneak",
        "short": "25mW Sneak",
        "pow": 55,
        "text": "Pit-mode tap that never misses.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1
        }
      },
      {
        "name": "VTX Blast",
        "short": "VTX Blast",
        "pow": 85,
        "text": "Full-power RF pulse, 85% accuracy; 25% chance to stun 1 turn.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.85,
          "stun": 0.25,
          "stunT": 1
        }
      },
      {
        "name": "Squelch Jam",
        "short": "Squelch Jam",
        "pow": 0,
        "text": "Signal squelch: enemy DMG -25% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "down": {
            "dmg": 0.25
          },
          "downT": 2
        }
      },
      {
        "name": "Multipath Ghosting",
        "short": "Multipath",
        "pow": 95,
        "text": "Splits into ghost echoes, 85% accuracy: the next enemy attack has a 50% miss chance.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.85,
          "down": {
            "acc": 0.5
          },
          "downT": 1
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dusk",
        "night"
      ],
      "timeBoost": 2.6,
      "spawnWeather": [
        "fog",
        "thunderstorm"
      ],
      "weatherBoost": 2.2,
      "w": 2.3,
      "why": "Signal ghost: night, fog and storms.",
      "minLvl": 1
    }
  },
  {
    "num": 12,
    "slug": "failsafe-banshee",
    "name": "Failshee",
    "type": "Analog",
    "icon": "\u{1F4E1}",
    "rarity": "epic",
    "rarityLabel": "Epic",
    "starter": false,
    "evo": "Evolves into Failshriek",
    "creature": "screaming banshee",
    "desc": "A long-range screamer whose lost-signal wail drops whoops out of the sky.",
    "stats": {
      "hp": 88,
      "dmg": 25,
      "def": 13,
      "spd": 24
    },
    "partsColor": {
      "p": "#5F1171",
      "a": "#E0349B"
    },
    "moves": [
      {
        "name": "Static Shriek",
        "short": "Static Shriek",
        "pow": 55,
        "text": "Sharp RF screech, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "RSSI Scream",
        "short": "RSSI Scream",
        "pow": 88,
        "text": "High-gain scream, 88% accuracy: enemy DMG -15% for 2 turns.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88,
          "down": {
            "dmg": 0.15
          },
          "downT": 2
        }
      },
      {
        "name": "Lost Model Beeper",
        "short": "Lost",
        "pow": 0,
        "text": "Shrill beeper: heals 25% and lowers enemy accuracy.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.25,
          "down": {
            "acc": 0.2
          },
          "downT": 2
        }
      },
      {
        "name": "Failsafe Wail",
        "short": "Failsafe Wail",
        "pow": 105,
        "text": "Lost-signal scream, 78% accuracy: 30% chance the enemy drops out of the sky (stunned 2 turns).",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.78,
          "stun": 0.3,
          "stunT": 2
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "night"
      ],
      "timeBoost": 2.5,
      "spawnWeather": [
        "thunderstorm",
        "fog",
        "heavy_rain"
      ],
      "weatherBoost": 2.4,
      "w": 0.75,
      "why": "Wails at night and in bad weather.",
      "minLvl": 4
    }
  },
  {
    "num": 13,
    "slug": "yaw-yeti-85",
    "name": "Yawti",
    "type": "Brushless",
    "icon": "\u{1F300}",
    "rarity": "rare",
    "rarityLabel": "Rare",
    "starter": false,
    "evo": "Evolves into Yawlanche",
    "creature": "yeti",
    "desc": "A big fuzzy snow beast whose motors roar like a snowblower.",
    "stats": {
      "hp": 105,
      "dmg": 22,
      "def": 16,
      "spd": 17
    },
    "partsColor": {
      "p": "#72C1E7",
      "a": "#275D9A"
    },
    "moves": [
      {
        "name": "Prop Hurricane",
        "short": "Prop",
        "pow": 60,
        "text": "Twin-duct frost gale, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "Motor Desync",
        "short": "Motor Desync",
        "pow": 95,
        "text": "Wild desync spin, 80% accuracy; 10% recoil.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.8,
          "recoil": 0.1
        }
      },
      {
        "name": "Snowbank Landing",
        "short": "Snowbank",
        "pow": 0,
        "text": "Soft crash into snow: heals 25% HP and DEF +15% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.25,
          "up": {
            "def": 0.15
          },
          "upT": 2
        }
      },
      {
        "name": "Yaw Spin Blizzard",
        "short": "Yaw Spin Bli\u2026",
        "pow": 95,
        "text": "Spins in place whipping up snow, 85% accuracy: 30% chance to freeze the enemy for 1 turn.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.85,
          "stun": 0.3,
          "stunT": 1
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "snow",
        "fog"
      ],
      "weatherBoost": 3.5,
      "w": 2.3,
      "why": "Yeti: snow (and cold fog).",
      "minLvl": 1
    }
  },
  {
    "num": 14,
    "slug": "gimbal-drake-95",
    "name": "Gimbal Drake 95",
    "type": "Digital",
    "icon": "\u{1F3A5}",
    "rarity": "rare",
    "rarityLabel": "Rare",
    "starter": false,
    "evo": "Evolves into Gimbal Drake 155",
    "creature": "dragon",
    "desc": "A proud sky dragon carrying a camera that never drops a frame.",
    "stats": {
      "hp": 100,
      "dmg": 21,
      "def": 18,
      "spd": 18
    },
    "partsColor": {
      "p": "#2B6A58",
      "a": "#C8BF66"
    },
    "moves": [
      {
        "name": "Wingover Pan",
        "short": "Wingover Pan",
        "pow": 60,
        "text": "Swooping cinematic hit, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "Bitrate Breath",
        "short": "Bitrate",
        "pow": 90,
        "text": "HD beam, 85% accuracy: enemy SPD -20%.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.85,
          "down": {
            "acc": 0.1
          },
          "downT": 2
        }
      },
      {
        "name": "ND Filter Scales",
        "short": "ND Filter Sc\u2026",
        "pow": 0,
        "text": "DEF +30% for 2 turns and clears debuffs.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "def": 0.3
          },
          "upT": 2,
          "clear": 1
        }
      },
      {
        "name": "Gyroflow Lock",
        "short": "Gyroflow Lock",
        "pow": 95,
        "text": "Stabilized hyper-strike that never misses and ignores 20% DEF.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 1,
          "pierce": 0.2
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "day"
      ],
      "timeBoost": 1.5,
      "spawnWeather": [
        "wind",
        "clear"
      ],
      "weatherBoost": 2,
      "w": 2.3,
      "why": "Soars on windy, clear days.",
      "minLvl": 1
    }
  },
  {
    "num": 15,
    "slug": "infinity-90",
    "name": "Infinity",
    "type": "Digital",
    "icon": "\u{1F3A5}",
    "rarity": "mythic",
    "rarityLabel": "Legendary",
    "starter": false,
    "evo": "Legendary \xB7 does not evolve",
    "creature": "golden angel mascot",
    "desc": "The golden mascot of the 90 Percenters, said to fly endless infinity loops on one pack.",
    "stats": {
      "hp": 115,
      "dmg": 27,
      "def": 21,
      "spd": 25
    },
    "partsColor": {
      "p": "#26634E",
      "a": "#65C8AD"
    },
    "moves": [
      {
        "name": "Golden Bitrate",
        "short": "Golden",
        "pow": 65,
        "text": "Unmissable beam; ignores 25% DEF.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "pierce": 0.25
        }
      },
      {
        "name": "90% Send",
        "short": "90% Send",
        "pow": 115,
        "text": "Full-throttle mythic send, 82% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.82
        }
      },
      {
        "name": "PID Perfection",
        "short": "PID Perfecti\u2026",
        "pow": 0,
        "text": "Flawless tune: heals 30% and clears debuffs.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.3,
          "clear": 1
        }
      },
      {
        "name": "Infinity Loop",
        "short": "Infinity Loop",
        "pow": 105,
        "text": "Endless figure-8 dive, 90% accuracy: all stats +15% for 3 turns.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.9,
          "up": {
            "dmg": 0.15,
            "def": 0.15
          },
          "upT": 3
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dawn",
        "dusk"
      ],
      "timeBoost": 2,
      "spawnWeather": [
        "clear"
      ],
      "weatherBoost": 1.5,
      "w": 0.2,
      "why": "Legendary golden-hour send. Very rare, Pilot Lv.20+.",
      "minLvl": 20
    }
  },
  {
    "num": 16,
    "slug": "propula",
    "name": "Propula",
    "type": "Analog",
    "icon": "\u{1F4E1}",
    "rarity": "rare",
    "rarityLabel": "Rare",
    "starter": false,
    "evo": "Evolves into Proculord",
    "creature": "vampire bat (Dracula)",
    "desc": "A vampire whoop that only flies after sunset and chews on other drones' props.",
    "stats": {
      "hp": 86,
      "dmg": 22,
      "def": 14,
      "spd": 22
    },
    "partsColor": {
      "p": "#4A1828",
      "a": "#D52128"
    },
    "moves": [
      {
        "name": "Bat Swarm Spin",
        "short": "Bat Swarm Sp\u2026",
        "pow": 58,
        "text": "Splits into tiny bats: hits 2 to 3 times, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95,
          "hits": [
            2,
            3
          ]
        }
      },
      {
        "name": "Night Fang Dive",
        "short": "Night",
        "pow": 88,
        "text": "Crimson dive-bomb, 85% accuracy; high critical chance.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.85,
          "crit": 0.3
        }
      },
      {
        "name": "Night Vision VTX",
        "short": "Night",
        "pow": 0,
        "text": "Analog night flying: accuracy and dodge +25% for 3 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dodge": 0.25
          },
          "upT": 3
        }
      },
      {
        "name": "Prop Bite",
        "short": "Prop Bite",
        "pow": 90,
        "text": "Chomps the enemy props, 85% accuracy: drains 50% of the damage dealt back as HP.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.85,
          "drain": 0.5
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "night"
      ],
      "onlyTimes": true,
      "timeBoost": 1,
      "w": 2.3,
      "why": "Vampire: night only.",
      "minLvl": 1
    }
  },
  {
    "num": 17,
    "slug": "shellflip",
    "name": "Shellflip",
    "type": "Carbon",
    "icon": "\u{1F6E1}\uFE0F",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": false,
    "evo": "Evolves into Shellfort",
    "creature": "sea turtle",
    "desc": "A slow, sturdy turtle that never stays upside-down for long.",
    "stats": {
      "hp": 88,
      "dmg": 17,
      "def": 20,
      "spd": 12
    },
    "partsColor": {
      "p": "#585949",
      "a": "#88BF5D"
    },
    "moves": [
      {
        "name": "Shell Slam",
        "short": "Shell Slam",
        "pow": 52,
        "text": "Shell-first bonk, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "Snap Reverse",
        "short": "Snap Reverse",
        "pow": 82,
        "text": "Motors reversed lunge, 88% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88
        }
      },
      {
        "name": "Prop Guard Tuck",
        "short": "Prop",
        "pow": 0,
        "text": "Tucks in: incoming damage -40% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "def": 0.6
          },
          "upT": 2
        }
      },
      {
        "name": "Turtle Mode",
        "short": "Turtle Mode",
        "pow": 0,
        "text": "Flips back upright: clears stun and status, heals 30%, DEF +30% for 2 turns.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 1,
          "heal": 0.3,
          "up": {
            "def": 0.3
          },
          "upT": 2,
          "clear": 1
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "drizzle",
        "rain",
        "heavy_rain"
      ],
      "weatherBoost": 2.6,
      "w": 10,
      "why": "Turtle loves puddles.",
      "minLvl": 1
    }
  },
  {
    "num": 18,
    "slug": "propwash-kraken",
    "name": "Propraken",
    "type": "Brushless",
    "icon": "\u{1F300}",
    "rarity": "epic",
    "rarityLabel": "Epic",
    "starter": false,
    "evo": "Evolves into Proprakhan",
    "creature": "octopus kraken",
    "desc": "A deep-sea kraken whose prop-tipped tentacles churn up wobbling propwash.",
    "stats": {
      "hp": 104,
      "dmg": 24,
      "def": 15,
      "spd": 18
    },
    "partsColor": {
      "p": "#13A2B2",
      "a": "#04667D"
    },
    "moves": [
      {
        "name": "Tentacle Tangle",
        "short": "Tentacle",
        "pow": 60,
        "text": "Snags like a prop strike, 95% accuracy: enemy SPD -25%.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95,
          "down": {
            "acc": 0.1
          },
          "downT": 2
        }
      },
      {
        "name": "Wash-Out Dive",
        "short": "Wash-Out Dive",
        "pow": 92,
        "text": "Plunges through its own wash, 85% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.85
        }
      },
      {
        "name": "Ink Smoke",
        "short": "Ink Smoke",
        "pow": 0,
        "text": "Inky cloud: dodge +40% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dodge": 0.4
          },
          "upT": 2
        }
      },
      {
        "name": "Propwash Vortex",
        "short": "Propwash",
        "pow": 105,
        "text": "Churns violent propwash, 82% accuracy: enemy wobbles, accuracy -30% for 2 turns.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.82,
          "down": {
            "acc": 0.3
          },
          "downT": 2
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "rain",
        "heavy_rain",
        "thunderstorm"
      ],
      "weatherBoost": 2.8,
      "w": 0.75,
      "why": "Kraken rises in heavy rain and storms.",
      "minLvl": 4
    }
  },
  {
    "num": 19,
    "slug": "lumoth",
    "name": "Lumoth",
    "type": "Analog",
    "icon": "\u{1F4E1}",
    "rarity": "uncommon",
    "rarityLabel": "Uncommon",
    "starter": false,
    "evo": "Evolves into Lumothra",
    "creature": "fuzzy moth",
    "desc": "A fuzzy moth whoop drawn to glowing goggles and VTX lights.",
    "stats": {
      "hp": 78,
      "dmg": 18,
      "def": 13,
      "spd": 21
    },
    "partsColor": {
      "p": "#237ABF",
      "a": "#ECD08A"
    },
    "moves": [
      {
        "name": "Dust Wing",
        "short": "Dust Wing",
        "pow": 52,
        "text": "Wing dust flick, 95% accuracy: enemy accuracy -20% for 2 turns.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95,
          "down": {
            "acc": 0.2
          },
          "downT": 2
        }
      },
      {
        "name": "Lightchase",
        "short": "Lightchase",
        "pow": 82,
        "text": "Zooms at the brightest signal, 88% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88
        }
      },
      {
        "name": "Cocoon Pit Mode",
        "short": "Cocoon",
        "pow": 0,
        "text": "Wraps up in pit mode: heals 25%, DEF +25% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.25,
          "up": {
            "def": 0.25
          },
          "upT": 2
        }
      },
      {
        "name": "Goggle Glare",
        "short": "Goggle Glare",
        "pow": 85,
        "text": "Wings flash like a VTX in your goggles, 85% accuracy: 35% chance to stun 1 turn.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.85,
          "stun": 0.35,
          "stunT": 1
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "night"
      ],
      "onlyTimes": true,
      "timeBoost": 1,
      "w": 5.2,
      "why": "Moth: night only.",
      "minLvl": 1
    }
  },
  {
    "num": 20,
    "slug": "kaptomb",
    "name": "Kaptomb",
    "type": "Carbon",
    "icon": "\u{1F6E1}\uFE0F",
    "rarity": "uncommon",
    "rarityLabel": "Uncommon",
    "starter": false,
    "evo": "Evolves into Kaphraraoh",
    "creature": "mummy",
    "desc": "An ancient whoop mummified in amber Kapton tape, held together by tape and hope.",
    "stats": {
      "hp": 84,
      "dmg": 18,
      "def": 19,
      "spd": 13
    },
    "partsColor": {
      "p": "#C2600F",
      "a": "#6B5133"
    },
    "moves": [
      {
        "name": "Tape Lash",
        "short": "Tape Lash",
        "pow": 54,
        "text": "Loose tape whip, 95% accuracy: enemy SPD -20%.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95,
          "down": {
            "acc": 0.1
          },
          "downT": 2
        }
      },
      {
        "name": "Tomb Tumble",
        "short": "Tomb Tumble",
        "pow": 84,
        "text": "Rolls out of the sarcophagus, 88% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88
        }
      },
      {
        "name": "Curse of the Zip Tie",
        "short": "Curse",
        "pow": 60,
        "text": "Zip-ties the enemy: enemy DMG -20% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95,
          "down": {
            "dmg": 0.2
          },
          "downT": 2
        }
      },
      {
        "name": "Kapton Wrap",
        "short": "Kapton Wrap",
        "pow": 0,
        "text": "Re-tapes itself: heals 30% and DEF +35% for 2 turns.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 1,
          "heal": 0.3,
          "up": {
            "def": 0.35
          },
          "upT": 2
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dusk",
        "night"
      ],
      "timeBoost": 2.4,
      "w": 5.2,
      "why": "Mummy wakes at dusk.",
      "minLvl": 1
    }
  },
  {
    "num": 21,
    "slug": "frankenquad",
    "name": "Frankenquad",
    "type": "LiPo",
    "icon": "\u26A1",
    "rarity": "rare",
    "rarityLabel": "Rare",
    "starter": false,
    "evo": "Evolves into Frankenframe",
    "creature": "Frankenstein monster",
    "desc": "A patchwork whoop rebuilt from crashed parts and jolted back to life by a LiPo.",
    "stats": {
      "hp": 94,
      "dmg": 21,
      "def": 16,
      "spd": 15
    },
    "partsColor": {
      "p": "#77BCB4",
      "a": "#4D4066"
    },
    "moves": [
      {
        "name": "Scrap Swing",
        "short": "Scrap Swing",
        "pow": 58,
        "text": "Swings a spare arm, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "Bolt Shock",
        "short": "Bolt Shock",
        "pow": 88,
        "text": "Neck-bolt surge, 85% accuracy; 25% chance to stun 1 turn.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.85,
          "stun": 0.25,
          "stunT": 1
        }
      },
      {
        "name": "Solder Stitch",
        "short": "Solder Stitch",
        "pow": 0,
        "text": "Quick field solder: heals 25% HP.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.25
        }
      },
      {
        "name": "It's Alive!",
        "short": "It's Alive!",
        "pow": 0,
        "text": "Once per fight: LiPo jolt heals 50% and DMG +25% for 3 turns.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 1,
          "heal": 0.5,
          "up": {
            "dmg": 0.25
          },
          "upT": 3,
          "once": 1
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "thunderstorm"
      ],
      "weatherBoost": 4,
      "spawnTimes": [
        "night"
      ],
      "timeBoost": 1.6,
      "w": 2.3,
      "why": `"It's alive!": lightning storms, a little at night.`,
      "minLvl": 1
    }
  },
  {
    "num": 22,
    "slug": "smokejinn",
    "name": "Smokejinn",
    "type": "LiPo",
    "icon": "\u26A1",
    "rarity": "uncommon",
    "rarityLabel": "Uncommon",
    "starter": false,
    "evo": "Evolves into Smokeifrit",
    "creature": "genie made of magic smoke",
    "desc": "A genie made of the magic smoke that escapes a burnt ESC; once it is out, it is not going back in.",
    "stats": {
      "hp": 80,
      "dmg": 19,
      "def": 13,
      "spd": 20
    },
    "partsColor": {
      "p": "#8D8198",
      "a": "#564B65"
    },
    "moves": [
      {
        "name": "Spark Puff",
        "short": "Spark Puff",
        "pow": 52,
        "text": "Hot smoke snap, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "ESC Pop",
        "short": "ESC Pop",
        "pow": 85,
        "text": "Pops a hot ESC, 88% accuracy; 10% recoil.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88,
          "recoil": 0.1
        }
      },
      {
        "name": "Three Wishes",
        "short": "Three Wishes",
        "pow": 0,
        "text": "Random wish: heal 30%, DMG +30%, or DEF +30%.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dmg": 0.3,
            "def": 0.3
          },
          "upT": 3,
          "wish": 1
        }
      },
      {
        "name": "Let the Smoke Out",
        "short": "Let the Smok\u2026",
        "pow": 95,
        "text": "Burst of magic smoke, 85% accuracy: enemy accuracy -25% for 2 turns.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.85,
          "down": {
            "acc": 0.25
          },
          "downT": 2
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "fog",
        "wind"
      ],
      "weatherBoost": 2.6,
      "w": 5.2,
      "why": "Magic smoke drifts in fog and wind.",
      "minLvl": 1
    }
  },
  {
    "num": 23,
    "slug": "howlrotor",
    "name": "Howlrotor",
    "type": "Brushless",
    "icon": "\u{1F300}",
    "rarity": "rare",
    "rarityLabel": "Rare",
    "starter": false,
    "evo": "Evolves into Howlreign",
    "creature": "werewolf",
    "desc": "A werewolf whoop whose motors howl louder under a full moon.",
    "stats": {
      "hp": 92,
      "dmg": 23,
      "def": 14,
      "spd": 22
    },
    "partsColor": {
      "p": "#6B7B9B",
      "a": "#243756"
    },
    "moves": [
      {
        "name": "Motor Whine Bite",
        "short": "Motor",
        "pow": 58,
        "text": "Feral prop bite, 95% accuracy; 20% chance the enemy flinches.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95,
          "stun": 0.2,
          "stunT": 1
        }
      },
      {
        "name": "Moonlit Pounce",
        "short": "Moonlit",
        "pow": 92,
        "text": "High-speed leap, 82% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.82
        }
      },
      {
        "name": "Claw Slash",
        "short": "Claw Slash",
        "pow": 70,
        "text": "Razor prop-claw swipe; high critical chance.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95,
          "crit": 0.3
        }
      },
      {
        "name": "Full Moon Howl",
        "short": "Full",
        "pow": 0,
        "text": "Motor-whine howl: DMG +40% for 3 turns and enemy DEF -15%.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 1,
          "up": {
            "dmg": 0.4
          },
          "upT": 3,
          "down": {
            "def": 0.15
          },
          "downT": 3
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "night"
      ],
      "onlyTimes": true,
      "timeBoost": 1,
      "spawnWeather": [
        "clear"
      ],
      "weatherBoost": 1.5,
      "w": 2.3,
      "why": "Werewolf: night only, likes clear moonlit skies.",
      "minLvl": 1
    }
  },
  {
    "num": 24,
    "slug": "hootbox",
    "name": "Hootbox",
    "type": "Digital",
    "icon": "\u{1F3A5}",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": false,
    "evo": "Evolves into Hootchive",
    "creature": "owl",
    "desc": "A wise owl whoop that logs every flight to its blackbox and replays your mistakes.",
    "stats": {
      "hp": 78,
      "dmg": 18,
      "def": 15,
      "spd": 16
    },
    "partsColor": {
      "p": "#BD6F2E",
      "a": "#66442F"
    },
    "moves": [
      {
        "name": "Night Hoot",
        "short": "Night Hoot",
        "pow": 50,
        "text": "Sonar pulse, 95% accuracy: enemy accuracy -15%.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95,
          "down": {
            "acc": 0.15
          },
          "downT": 2
        }
      },
      {
        "name": "Talon Grab",
        "short": "Talon Grab",
        "pow": 80,
        "text": "Diving snatch strike, 88% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88
        }
      },
      {
        "name": "DVR Head-Turn",
        "short": "DVR Head-Turn",
        "pow": 0,
        "text": "270-degree look-around: dodge and SPD +20%.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "spd": 0.2,
            "dodge": 0.2
          },
          "upT": 3
        }
      },
      {
        "name": "Blackbox Replay",
        "short": "Blackbox",
        "pow": 0,
        "text": "Reads the log: copies the enemy's last move at full power.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 1,
          "copy": 1
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dusk",
        "night"
      ],
      "timeBoost": 2.8,
      "w": 10,
      "why": "Owl: dusk and night.",
      "minLvl": 1
    }
  },
  {
    "num": 25,
    "slug": "lagjaw",
    "name": "Lagjaw",
    "type": "Digital",
    "icon": "\u{1F3A5}",
    "rarity": "epic",
    "rarityLabel": "Epic",
    "starter": false,
    "evo": "Evolves into Lagjaws",
    "creature": "shark",
    "desc": "A digital shark that chomps video packets and leaves you staring at a frozen screen.",
    "stats": {
      "hp": 100,
      "dmg": 25,
      "def": 14,
      "spd": 23
    },
    "partsColor": {
      "p": "#27456E",
      "a": "#3C8BCA"
    },
    "moves": [
      {
        "name": "Fin Cut",
        "short": "Fin Cut",
        "pow": 60,
        "text": "Razor fin slice, 95% accuracy: ignores 25% DEF.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95,
          "pierce": 0.25
        }
      },
      {
        "name": "Latency Lunge",
        "short": "Latency Lunge",
        "pow": 88,
        "text": "Low-latency lunge, 90% accuracy: always strikes first.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.9,
          "first": 1
        }
      },
      {
        "name": "Bitrate Frenzy",
        "short": "Bitrate",
        "pow": 0,
        "text": "Overclocks stream: DMG +30% for 3 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dmg": 0.3
          },
          "upT": 3
        }
      },
      {
        "name": "Packet Chomp",
        "short": "Packet Chomp",
        "pow": 105,
        "text": "Bites the video feed, 82% accuracy: 30% chance of a frozen frame (enemy skips next turn).",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.82,
          "stun": 0.3,
          "stunT": 1
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "drizzle",
        "rain",
        "heavy_rain"
      ],
      "weatherBoost": 2.6,
      "w": 0.75,
      "why": "Shark: rain.",
      "minLvl": 4
    }
  },
  {
    "num": 26,
    "slug": "ampere-ant",
    "name": "Milliant",
    "type": "LiPo",
    "icon": "\u26A1",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": false,
    "evo": "Evolves into Milliarch",
    "creature": "cheerful crimson-red and copper ant",
    "desc": "A tiny field ant that hauls 1S packs twice its body weight back to the charging bag.",
    "stats": {
      "hp": 74,
      "dmg": 18,
      "def": 13,
      "spd": 22
    },
    "partsColor": {
      "p": "#741D17",
      "a": "#DC321F"
    },
    "moves": [
      {
        "name": "1S Carry",
        "short": "1S Carry",
        "pow": 50,
        "text": "Quick current dart, 95% accuracy; always strikes first.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95,
          "first": 1
        }
      },
      {
        "name": "PH2.0 Pinch",
        "short": "PH2.0 Pinch",
        "pow": 78,
        "text": "Snappy battery-pinch clamp, 90% accuracy: enemy DEF -15% for 2 turns.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.9,
          "down": {
            "def": 0.15
          },
          "downT": 2
        }
      },
      {
        "name": "Top-Off Sip",
        "short": "Top-Off Sip",
        "pow": 0,
        "text": "Sips trickle current: heals 25% HP.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.25
        }
      },
      {
        "name": "Amp Swarm",
        "short": "Amp Swarm",
        "pow": 90,
        "text": "Full-colony amp surge, 85% accuracy: hits 2 to 3 times.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.85,
          "hits": [
            2,
            3
          ]
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dawn",
        "day"
      ],
      "timeBoost": 1.8,
      "w": 10,
      "why": "Forages 1S packs on sunny mornings.",
      "minLvl": 1
    }
  },
  {
    "num": 27,
    "slug": "cellgator",
    "name": "Cellgator",
    "type": "LiPo",
    "icon": "\u26A1",
    "rarity": "uncommon",
    "rarityLabel": "Uncommon",
    "starter": false,
    "evo": "Evolves into Cellodile",
    "creature": "swamp alligator",
    "desc": "A grinning gator whose ribbed 4S spine lights up bright green when ready to punch out.",
    "stats": {
      "hp": 88,
      "dmg": 20,
      "def": 16,
      "spd": 17
    },
    "partsColor": {
      "p": "#226643",
      "a": "#7C6B2B"
    },
    "moves": [
      {
        "name": "XT60 Snap",
        "short": "XT60 Snap",
        "pow": 54,
        "text": "Heavy connector bite, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "4S Punch-Out",
        "short": "4S Punch-Out",
        "pow": 86,
        "text": "Swamp-surge tackle, 88% accuracy; 15% chance to stun 1 turn.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88,
          "stun": 0.15,
          "stunT": 1
        }
      },
      {
        "name": "Swamp Cool-Down",
        "short": "Swamp",
        "pow": 0,
        "text": "Submerges to cool cells: heals 25% and DEF +25% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.25,
          "up": {
            "def": 0.25
          },
          "upT": 2
        }
      },
      {
        "name": "Gator Discharge",
        "short": "Gator",
        "pow": 96,
        "text": "High-C chomp, 85% accuracy: drains 30% of the damage dealt back as HP.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.85,
          "drain": 0.3
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "drizzle",
        "rain",
        "heavy_rain"
      ],
      "weatherBoost": 2.5,
      "w": 5.2,
      "why": "Swamp gator loves rain and puddles.",
      "minLvl": 1
    }
  },
  {
    "num": 28,
    "slug": "solder-frog",
    "name": "Frolder",
    "type": "LiPo",
    "icon": "\u26A1",
    "rarity": "uncommon",
    "rarityLabel": "Uncommon",
    "starter": false,
    "evo": "Evolves into Froldire",
    "creature": "tree frog",
    "desc": "A chubby pond frog whose glowing orange tongue melts cold solder joints in one lick.",
    "stats": {
      "hp": 82,
      "dmg": 19,
      "def": 15,
      "spd": 19
    },
    "partsColor": {
      "p": "#1B7769",
      "a": "#6EDAA8"
    },
    "moves": [
      {
        "name": "Flux Flick",
        "short": "Flux Flick",
        "pow": 52,
        "text": "Tacky rosin slap, 95% accuracy: enemy accuracy -15% for 2 turns.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95,
          "down": {
            "acc": 0.15
          },
          "downT": 2
        }
      },
      {
        "name": "Tin Blob Drop",
        "short": "Tin Blob Drop",
        "pow": 82,
        "text": "Hot molten solder splat, 88% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88
        }
      },
      {
        "name": "Brass Sponge",
        "short": "Brass Sponge",
        "pow": 0,
        "text": "Wipes tip clean: heals 25% and clears debuffs.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.25,
          "clear": 1
        }
      },
      {
        "name": "63/37 Tongue",
        "short": "63/37 Tongue",
        "pow": 92,
        "text": "Instant eutectic zap, 90% accuracy: burns the enemy 8% HP per turn for 3 turns.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.9,
          "burn": 0.08,
          "burnT": 3
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "drizzle",
        "rain",
        "fog"
      ],
      "weatherBoost": 2.4,
      "w": 5.2,
      "why": "Pond frog comes out in mist and rain.",
      "minLvl": 1
    }
  },
  {
    "num": 29,
    "slug": "surge-phoenix",
    "name": "Surge",
    "type": "LiPo",
    "icon": "\u26A1",
    "rarity": "epic",
    "rarityLabel": "Epic",
    "starter": false,
    "evo": "Evolves into Surgeflare",
    "creature": "fiery phoenix",
    "desc": "A dazzling 6S phoenix reborn every time a pack recovers from sag.",
    "stats": {
      "hp": 98,
      "dmg": 25,
      "def": 15,
      "spd": 23
    },
    "partsColor": {
      "p": "#E03815",
      "a": "#762D27"
    },
    "moves": [
      {
        "name": "Arc Feather",
        "short": "Arc Feather",
        "pow": 58,
        "text": "Crackling wing lash, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "6S Overvolt",
        "short": "6S Overvolt",
        "pow": 102,
        "text": "Blazing high-voltage dive, 82% accuracy; 10% recoil.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.82,
          "recoil": 0.1
        }
      },
      {
        "name": "Pack Rebound",
        "short": "Pack Rebound",
        "pow": 0,
        "text": "Bounces back from voltage sag: heals 35% HP and DMG +20% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.35,
          "up": {
            "dmg": 0.2
          },
          "upT": 2
        }
      },
      {
        "name": "Solar C-Rating",
        "short": "Solar",
        "pow": 106,
        "text": "Unleashes maximum discharge, 84% accuracy: burns the enemy 8% HP per turn for 3 turns.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.84,
          "burn": 0.08,
          "burnT": 3
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dawn",
        "dusk"
      ],
      "timeBoost": 2.2,
      "spawnWeather": [
        "clear"
      ],
      "weatherBoost": 1.6,
      "w": 0.75,
      "why": "Blazes at sunrise and sunset.",
      "minLvl": 4
    }
  },
  {
    "num": 30,
    "slug": "volt-lynx",
    "name": "Voltynx",
    "type": "LiPo",
    "icon": "\u26A1",
    "rarity": "epic",
    "rarityLabel": "Epic",
    "starter": false,
    "evo": "Evolves into Voltigris",
    "creature": "electric snow lynx",
    "desc": "A sleek 6S mountain lynx whose copper-tipped ear tufts sense voltage spikes miles away.",
    "stats": {
      "hp": 100,
      "dmg": 25,
      "def": 16,
      "spd": 23
    },
    "partsColor": {
      "p": "#D9B144",
      "a": "#3BB2E6"
    },
    "moves": [
      {
        "name": "Arc Pounce",
        "short": "Arc Pounce",
        "pow": 58,
        "text": "Swift static claw leap, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "6S Discharge",
        "short": "6S Discharge",
        "pow": 100,
        "text": "Focused battery surge, 85% accuracy; 20% chance to stun 1 turn.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.85,
          "stun": 0.2,
          "stunT": 1
        }
      },
      {
        "name": "Balance Charge",
        "short": "Balance",
        "pow": 0,
        "text": "Evens out cell voltage: heals 30% and SPD +25% for 3 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.3,
          "up": {
            "spd": 0.25
          },
          "upT": 3
        }
      },
      {
        "name": "High-C Blitz",
        "short": "High-C Blitz",
        "pow": 106,
        "text": "Full-send LiPo blitz, 84% accuracy; 8% pack recoil.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.84
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "day",
        "dusk"
      ],
      "timeBoost": 2,
      "spawnWeather": [
        "clear",
        "wind"
      ],
      "weatherBoost": 1.8,
      "w": 0.75,
      "why": "Hunts open ridges in clear or breezy weather.",
      "minLvl": 4
    }
  },
  {
    "num": 31,
    "slug": "micro-fox",
    "name": "Foxel",
    "type": "Brushless",
    "icon": "\u{1F300}",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": false,
    "evo": "Evolves into Foxonic",
    "creature": "fennec fox",
    "desc": "A zippy fennec fox whose huge spinning-fan ears hear propwash a mile away.",
    "stats": {
      "hp": 74,
      "dmg": 18,
      "def": 12,
      "spd": 23
    },
    "partsColor": {
      "p": "#E07047",
      "a": "#FABC64"
    },
    "moves": [
      {
        "name": "Ear Gust",
        "short": "Ear Gust",
        "pow": 50,
        "text": "Snappy twin-ear breeze, 98% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.98
        }
      },
      {
        "name": "Split-S Dash",
        "short": "Split-S Dash",
        "pow": 80,
        "text": "Agile fox pounce, 90% accuracy; always strikes first.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.9,
          "first": 1
        }
      },
      {
        "name": "Fox Tail Hover",
        "short": "Fox Tail Hov\u2026",
        "pow": 0,
        "text": "Fluffy hover balance: dodge +30% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dodge": 0.3
          },
          "upT": 2
        }
      },
      {
        "name": "65mm Blitz",
        "short": "65mm Blitz",
        "pow": 86,
        "text": "Full-throttle indoor dash, 90% accuracy: +20% dodge next turn.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.9,
          "up": {
            "dodge": 0.2
          },
          "upT": 2
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dawn",
        "day"
      ],
      "timeBoost": 1.9,
      "spawnWeather": [
        "wind",
        "clear"
      ],
      "weatherBoost": 1.6,
      "w": 10,
      "why": "Zips through parks on breezy mornings.",
      "minLvl": 1
    }
  },
  {
    "num": 32,
    "slug": "hover-toad",
    "name": "Toader",
    "type": "Brushless",
    "icon": "\u{1F300}",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": false,
    "evo": "Evolves into Toaduct",
    "creature": "mossy pond toad",
    "desc": "A plump pond toad that hovers three inches off the grass like a stubborn ducted brick.",
    "stats": {
      "hp": 86,
      "dmg": 18,
      "def": 18,
      "spd": 13
    },
    "partsColor": {
      "p": "#4C5426",
      "a": "#98A13B"
    },
    "moves": [
      {
        "name": "Belly Blower",
        "short": "Belly Blower",
        "pow": 52,
        "text": "Downwash puff, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "Pond Bellyflop",
        "short": "Pond",
        "pow": 84,
        "text": "Heavy hover slam, 85% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.85
        }
      },
      {
        "name": "Ground Effect",
        "short": "Ground Effect",
        "pow": 0,
        "text": "Cushions on air: DEF +35% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "def": 0.35
          },
          "upT": 2
        }
      },
      {
        "name": "Croak Turbine",
        "short": "Croak Turbine",
        "pow": 82,
        "text": "Sonic duct croak, 88% accuracy: 25% chance to stun 1 turn.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.88,
          "stun": 0.25,
          "stunT": 1
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "drizzle",
        "rain",
        "heavy_rain"
      ],
      "weatherBoost": 2.2,
      "w": 10,
      "why": "Hovers low over wet grass.",
      "minLvl": 1
    }
  },
  {
    "num": 33,
    "slug": "gale-falcon",
    "name": "Galeforce",
    "type": "Brushless",
    "icon": "\u{1F300}",
    "rarity": "rare",
    "rarityLabel": "Rare",
    "starter": false,
    "evo": "Evolves into Galefury",
    "creature": "peregrine falcon",
    "desc": "A streamlined peregrine whoop built on high-KV motors for screaming straightaways.",
    "stats": {
      "hp": 92,
      "dmg": 23,
      "def": 14,
      "spd": 25
    },
    "partsColor": {
      "p": "#416590",
      "a": "#093672"
    },
    "moves": [
      {
        "name": "High-KV Dive",
        "short": "High-KV Dive",
        "pow": 58,
        "text": "Blistering straightaway strike, 95% accuracy; always strikes first.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95,
          "first": 1
        }
      },
      {
        "name": "0802 Screamer",
        "short": "0802 Screamer",
        "pow": 94,
        "text": "Full-throttle motor shriek dive, 85% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.85
        }
      },
      {
        "name": "Feather Trim",
        "short": "Feather Trim",
        "pow": 0,
        "text": "Trims prop balance: DMG +25% and dodge +15% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dmg": 0.25,
            "dodge": 0.15
          },
          "upT": 2
        }
      },
      {
        "name": "Mach Pullout",
        "short": "Mach Pullout",
        "pow": 98,
        "text": "Supersonic dive pullout, 88% accuracy: high critical chance.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.88,
          "crit": 0.3
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "day"
      ],
      "timeBoost": 1.8,
      "spawnWeather": [
        "wind",
        "clear"
      ],
      "weatherBoost": 2,
      "w": 2.3,
      "why": "Soars in fast daytime tailwinds.",
      "minLvl": 1
    }
  },
  {
    "num": 34,
    "slug": "rotor-stag",
    "name": "Rahlie",
    "type": "Brushless",
    "icon": "\u{1F300}",
    "rarity": "epic",
    "rarityLabel": "Epic",
    "starter": false,
    "evo": "Evolves into Rahliant",
    "creature": "forest stag",
    "desc": "A noble woodland stag whose glowing prop-antlers slice silently through tree branches.",
    "stats": {
      "hp": 104,
      "dmg": 23,
      "def": 18,
      "spd": 20
    },
    "partsColor": {
      "p": "#1B643E",
      "a": "#806B34"
    },
    "moves": [
      {
        "name": "Antler Sweep",
        "short": "Antler Sweep",
        "pow": 58,
        "text": "Crisp brushless antler slash, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "Canopy Charge",
        "short": "Canopy Charge",
        "pow": 96,
        "text": "Forest-gap charge, 85% accuracy; ignores 20% DEF.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.85,
          "pierce": 0.2
        }
      },
      {
        "name": "Breeze Grace",
        "short": "Breeze Grace",
        "pow": 0,
        "text": "Gentle woodland updraft: heals 30% and clears debuffs.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.3,
          "clear": 1
        }
      },
      {
        "name": "Aurora Cyclone",
        "short": "Aurora",
        "pow": 104,
        "text": "Spinning antler whirlwind, 84% accuracy: enemy DMG -25% for 3 turns.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.84,
          "down": {
            "dmg": 0.25
          },
          "downT": 3
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dawn",
        "dusk"
      ],
      "timeBoost": 2.4,
      "spawnWeather": [
        "fog",
        "wind"
      ],
      "weatherBoost": 1.8,
      "w": 0.75,
      "why": "Woodland stag in dawn mist and twilight.",
      "minLvl": 4
    }
  },
  {
    "num": 35,
    "slug": "cyclone-oni",
    "name": "Psyclone",
    "type": "Brushless",
    "icon": "\u{1F300}",
    "rarity": "rare",
    "rarityLabel": "Rare",
    "starter": false,
    "evo": "Evolves into Psytempest",
    "creature": "storm oni ogre",
    "desc": "A boisterous storm ogre carrying dual turbine drums to stir up wicked propwash.",
    "stats": {
      "hp": 96,
      "dmg": 22,
      "def": 16,
      "spd": 21
    },
    "partsColor": {
      "p": "#23337B",
      "a": "#3178CC"
    },
    "moves": [
      {
        "name": "Drum Thump",
        "short": "Drum Thump",
        "pow": 56,
        "text": "Booming rotor beat, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "Vortex Smash",
        "short": "Vortex Smash",
        "pow": 92,
        "text": "Twin-drum slam, 84% accuracy; 20% chance to stun 1 turn.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.84,
          "stun": 0.2,
          "stunT": 1
        }
      },
      {
        "name": "Spinning Drum",
        "short": "Spinning Drum",
        "pow": 0,
        "text": "Spins up turbines: DMG +30% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dmg": 0.3
          },
          "upT": 2
        }
      },
      {
        "name": "Typhoon Bash",
        "short": "Typhoon Bash",
        "pow": 96,
        "text": "Wild storm surge, 85% accuracy: 30% chance to lower enemy accuracy.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.85,
          "downChance": 0.3,
          "down": {
            "acc": 0.2
          },
          "downT": 2
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "wind",
        "heavy_rain",
        "thunderstorm"
      ],
      "weatherBoost": 2.6,
      "w": 2.3,
      "why": "Stirs up storms and heavy gusts.",
      "minLvl": 1
    }
  },
  {
    "num": 36,
    "slug": "hex-crab",
    "name": "Crabon",
    "type": "Carbon",
    "icon": "\u{1F6E1}\uFE0F",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": false,
    "evo": "Evolves into Crabonite",
    "creature": "hermit crab",
    "desc": "A feisty hermit crab that moved into a glossy 3K woven carbon canopy.",
    "stats": {
      "hp": 84,
      "dmg": 17,
      "def": 19,
      "spd": 13
    },
    "partsColor": {
      "p": "#2F3549",
      "a": "#C93230"
    },
    "moves": [
      {
        "name": "Hex Pinch",
        "short": "Hex Pinch",
        "pow": 50,
        "text": "Snappy M2-bolt pinch, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "Canopy Slam",
        "short": "Canopy Slam",
        "pow": 80,
        "text": "Hard shell ram, 88% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88
        }
      },
      {
        "name": "Crawl Tuck",
        "short": "Crawl Tuck",
        "pow": 0,
        "text": "Pulls into 3K shell: DEF +35% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "def": 0.35
          },
          "upT": 2
        }
      },
      {
        "name": "Screwdriver Snip",
        "short": "Screwdriver",
        "pow": 85,
        "text": "Tightens down hard, 88% accuracy: ignores 25% DEF.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.88,
          "pierce": 0.25
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "clear",
        "cloudy"
      ],
      "weatherBoost": 1.5,
      "w": 10,
      "why": "Scuttles around rocky spots any time.",
      "minLvl": 1
    }
  },
  {
    "num": 37,
    "slug": "armordillo",
    "name": "Amperedillo",
    "type": "Carbon",
    "icon": "\u{1F6E1}\uFE0F",
    "rarity": "uncommon",
    "rarityLabel": "Uncommon",
    "starter": false,
    "evo": "Evolves into Amperedon",
    "creature": "armadillo",
    "desc": "A bouncy armadillo coated in matte carbon plates that rolls straight out of concrete crashes.",
    "stats": {
      "hp": 90,
      "dmg": 19,
      "def": 20,
      "spd": 15
    },
    "partsColor": {
      "p": "#505363",
      "a": "#B1955B"
    },
    "moves": [
      {
        "name": "Plate Roll",
        "short": "Plate Roll",
        "pow": 54,
        "text": "Tumbled bash, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "Unibody Crash",
        "short": "Unibody Crash",
        "pow": 86,
        "text": "Curled carbon sphere slam, 88% accuracy; DEF +15% for 2 turns.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88,
          "up": {
            "def": 0.15
          },
          "upT": 2
        }
      },
      {
        "name": "Blue Loctite",
        "short": "Blue Loctite",
        "pow": 0,
        "text": "Locks every bolt tight: clears debuffs and incoming damage -35% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "def": 0.52
          },
          "upT": 2,
          "clear": 1
        }
      },
      {
        "name": "Ballistic Bounce",
        "short": "Ballistic",
        "pow": 90,
        "text": "Ricochets off walls, 85% accuracy: 25% chance to stun 1 turn.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.85,
          "stun": 0.25,
          "stunT": 1
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "day",
        "dusk"
      ],
      "timeBoost": 1.6,
      "w": 5.2,
      "why": "Rolls across concrete lots.",
      "minLvl": 1
    }
  },
  {
    "num": 38,
    "slug": "standoff-mantis",
    "name": "Standtis",
    "type": "Carbon",
    "icon": "\u{1F6E1}\uFE0F",
    "rarity": "rare",
    "rarityLabel": "Rare",
    "starter": false,
    "evo": "Evolves into Standtitan",
    "creature": "praying mantis",
    "desc": "A razor-sharp praying mantis wielding purple anodized aluminum standoffs like twin blades.",
    "stats": {
      "hp": 90,
      "dmg": 23,
      "def": 16,
      "spd": 22
    },
    "partsColor": {
      "p": "#85A242",
      "a": "#423663"
    },
    "moves": [
      {
        "name": "Standoff Slice",
        "short": "Standoff",
        "pow": 58,
        "text": "Clean anodized slash, 95% accuracy; high critical chance.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95,
          "crit": 0.3
        }
      },
      {
        "name": "M3 Cross-Cut",
        "short": "M3 Cross-Cut",
        "pow": 92,
        "text": "Twin standoff scissor strike, 85% accuracy: ignores 30% DEF.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.85,
          "pierce": 0.3
        }
      },
      {
        "name": "Frame Parry",
        "short": "Frame Parry",
        "pow": 0,
        "text": "Crosses carbon blades: Reflects 25% and DEF +25% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "def": 0.25
          },
          "upT": 1
        }
      },
      {
        "name": "3K Razor Flurry",
        "short": "3K Razor Flu\u2026",
        "pow": 96,
        "text": "Rapid twin blade combo, 88% accuracy: hits 2 to 3 times.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.88,
          "hits": [
            2,
            3
          ]
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "day"
      ],
      "timeBoost": 1.8,
      "spawnWeather": [
        "clear"
      ],
      "weatherBoost": 1.7,
      "w": 2.3,
      "why": "Hunts sunny park gaps.",
      "minLvl": 1
    }
  },
  {
    "num": 39,
    "slug": "grizzframe",
    "name": "Grizzon",
    "type": "Carbon",
    "icon": "\u{1F6E1}\uFE0F",
    "rarity": "epic",
    "rarityLabel": "Epic",
    "starter": false,
    "evo": "Evolves into Grizziron",
    "creature": "grizzly bear",
    "desc": "An unstoppable bando grizzly built from thick 5mm carbon arms and titanium skid plates.",
    "stats": {
      "hp": 114,
      "dmg": 24,
      "def": 22,
      "spd": 14
    },
    "partsColor": {
      "p": "#373C46",
      "a": "#FCF1A8"
    },
    "moves": [
      {
        "name": "Skid Swipe",
        "short": "Skid Swipe",
        "pow": 60,
        "text": "Titanium paw slap, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "5mm Maul",
        "short": "5mm Maul",
        "pow": 100,
        "text": "Crushing carbon bear hug, 84% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.84
        }
      },
      {
        "name": "Bando Hibernation",
        "short": "Bando",
        "pow": 0,
        "text": "Rests behind concrete: heals 35% HP and clears stun.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.35,
          "clear": 1
        }
      },
      {
        "name": "Roll-Cage Crush",
        "short": "Roll-Cage",
        "pow": 104,
        "text": "Full-weight carbon slam, 82% accuracy: 30% chance to lower enemy DEF.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.82,
          "downChance": 0.3,
          "down": {
            "def": 0.2
          },
          "downT": 2
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "cloudy",
        "fog",
        "snow"
      ],
      "weatherBoost": 2.2,
      "w": 0.75,
      "why": "Big bando bear in cool overcast weather.",
      "minLvl": 4
    }
  },
  {
    "num": 40,
    "slug": "carbon-ankylo",
    "name": "Carbrex",
    "type": "Carbon",
    "icon": "\u{1F6E1}\uFE0F",
    "rarity": "epic",
    "rarityLabel": "Epic",
    "starter": false,
    "evo": "Evolves into Carbrexon",
    "creature": "armored ankylosaur",
    "desc": "A stubby 6mm-carbon ankylosaur whose woven shell shrugs off concrete bando crashes.",
    "stats": {
      "hp": 112,
      "dmg": 23,
      "def": 23,
      "spd": 15
    },
    "partsColor": {
      "p": "#383B42",
      "a": "#7D835C"
    },
    "moves": [
      {
        "name": "Tail Bumper",
        "short": "Tail Bumper",
        "pow": 58,
        "text": "Heavy carbon tail club, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "Woven Shell Slam",
        "short": "Woven",
        "pow": 98,
        "text": "Armored ram into concrete, 85% accuracy; ignores 20% DEF.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.85,
          "pierce": 0.2
        }
      },
      {
        "name": "Locknut Brace",
        "short": "Locknut Brace",
        "pow": 0,
        "text": "Torques down frame bolts: DEF +35% for 3 turns and clears debuffs.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "def": 0.35
          },
          "upT": 3,
          "clear": 1
        }
      },
      {
        "name": "Concrete Ricochet",
        "short": "Concrete",
        "pow": 104,
        "text": "Rebounds off rebar pillars, 84% accuracy: 30% chance to lower enemy DMG.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.84,
          "downChance": 0.3,
          "down": {
            "dmg": 0.2
          },
          "downT": 2
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "cloudy",
        "rain",
        "wind"
      ],
      "weatherBoost": 2,
      "w": 0.75,
      "why": "Tanks gusty overcast bando runs.",
      "minLvl": 4
    }
  },
  {
    "num": 41,
    "slug": "static-gecko",
    "name": "Stecko",
    "type": "Analog",
    "icon": "\u{1F4E1}",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": false,
    "evo": "Evolves into Steckon",
    "creature": "neon gecko lizard",
    "desc": "A wall-climbing gecko whose curly lollipop-antenna tail picks up static through concrete.",
    "stats": {
      "hp": 76,
      "dmg": 18,
      "def": 13,
      "spd": 22
    },
    "partsColor": {
      "p": "#73546D",
      "a": "#44D7BE"
    },
    "moves": [
      {
        "name": "Wall Cling Tap",
        "short": "Wall",
        "pow": 50,
        "text": "Quick wall-crawl jab, 98% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.98
        }
      },
      {
        "name": "Snowstorm Tail",
        "short": "Snowstorm",
        "pow": 82,
        "text": "Static-charged tail whip, 88% accuracy; enemy accuracy -15% for 2 turns.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88,
          "down": {
            "acc": 0.15
          },
          "downT": 2
        }
      },
      {
        "name": "Squelch Blink",
        "short": "Squelch Blink",
        "pow": 0,
        "text": "Fades into static: dodge +30% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dodge": 0.3
          },
          "upT": 2
        }
      },
      {
        "name": "RHCP Lash",
        "short": "RHCP Lash",
        "pow": 86,
        "text": "Circular-polarized tail snap, 90% accuracy: high critical chance.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.9,
          "crit": 0.3
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dusk",
        "night"
      ],
      "timeBoost": 1.9,
      "w": 10,
      "why": "Climbs walls from dusk through night.",
      "minLvl": 1
    }
  },
  {
    "num": 42,
    "slug": "squelch-skunk",
    "name": "Skuelch",
    "type": "Analog",
    "icon": "\u{1F4E1}",
    "rarity": "uncommon",
    "rarityLabel": "Uncommon",
    "starter": false,
    "evo": "Evolves into Skuelcher",
    "creature": "skunk",
    "desc": "A sassy skunk that blasts dirty RF noise across every Raceband channel nearby.",
    "stats": {
      "hp": 82,
      "dmg": 20,
      "def": 15,
      "spd": 20
    },
    "partsColor": {
      "p": "#24264D",
      "a": "#815AB3"
    },
    "moves": [
      {
        "name": "Band Puff",
        "short": "Band Puff",
        "pow": 52,
        "text": "Messy RF puff, 95% accuracy: enemy accuracy -20% for 2 turns.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95,
          "down": {
            "acc": 0.2
          },
          "downT": 2
        }
      },
      {
        "name": "800mW Blast",
        "short": "800mW Blast",
        "pow": 86,
        "text": "Overpowered VTX burst, 86% accuracy; 10% recoil.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.86,
          "recoil": 0.1
        }
      },
      {
        "name": "Squelch Cloud",
        "short": "Squelch Cloud",
        "pow": 0,
        "text": "Thick interference haze: dodge +35% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dodge": 0.35
          },
          "upT": 2
        }
      },
      {
        "name": "IMD Bleed",
        "short": "IMD Bleed",
        "pow": 90,
        "text": "Spills across all channels, 85% accuracy: enemy DMG -25% for 2 turns.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.85,
          "down": {
            "dmg": 0.25
          },
          "downT": 2
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dusk",
        "night"
      ],
      "timeBoost": 2.3,
      "w": 5.2,
      "why": "Skunk sprays RF static after sunset.",
      "minLvl": 1
    }
  },
  {
    "num": 43,
    "slug": "rssi-raven",
    "name": "Braven",
    "type": "Analog",
    "icon": "\u{1F4E1}",
    "rarity": "rare",
    "rarityLabel": "Rare",
    "starter": false,
    "evo": "Evolves into Bravencrest",
    "creature": "raven crow",
    "desc": "A sharp-eyed raven wearing a golden directional patch crest that spots weak links miles out.",
    "stats": {
      "hp": 88,
      "dmg": 22,
      "def": 15,
      "spd": 23
    },
    "partsColor": {
      "p": "#1C214F",
      "a": "#BD9934"
    },
    "moves": [
      {
        "name": "Link Peck",
        "short": "Link Peck",
        "pow": 58,
        "text": "Pinpoint RF beak strike, 95% accuracy; never misses.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1
        }
      },
      {
        "name": "Long-Range Swoop",
        "short": "Long-Range",
        "pow": 92,
        "text": "Out-and-back dive, 85% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.85
        }
      },
      {
        "name": "Diversity Lock",
        "short": "Diversity",
        "pow": 0,
        "text": "Switches to best antenna: accuracy and dodge +25% for 3 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dodge": 0.25
          },
          "upT": 3
        }
      },
      {
        "name": "dBm Talon",
        "short": "dBm Talon",
        "pow": 96,
        "text": "High-gain talon slash, 88% accuracy: ignores 30% DEF.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.88,
          "pierce": 0.3
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dawn",
        "dusk"
      ],
      "timeBoost": 2.2,
      "spawnWeather": [
        "cloudy",
        "wind"
      ],
      "weatherBoost": 1.8,
      "w": 2.3,
      "why": "Perches on towers in wind and twilight.",
      "minLvl": 1
    }
  },
  {
    "num": 44,
    "slug": "chirp-chameleon",
    "name": "Chyrp",
    "type": "Analog",
    "icon": "\u{1F4E1}",
    "rarity": "uncommon",
    "rarityLabel": "Uncommon",
    "starter": false,
    "evo": "Evolves into Chyrpatic",
    "creature": "chameleon",
    "desc": "A colorful chameleon that changes hue every time someone flips an OSD menu page.",
    "stats": {
      "hp": 84,
      "dmg": 19,
      "def": 16,
      "spd": 19
    },
    "partsColor": {
      "p": "#DE6789",
      "a": "#69536D"
    },
    "moves": [
      {
        "name": "OSD Tongue",
        "short": "OSD Tongue",
        "pow": 54,
        "text": "Snappy SmartAudio tongue tap, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "Channel Shift",
        "short": "Channel Shift",
        "pow": 84,
        "text": "Color-camo pounce, 88% accuracy; +15% dodge next turn.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88,
          "up": {
            "dodge": 0.15
          },
          "upT": 2
        }
      },
      {
        "name": "SmartAudio Tune",
        "short": "SmartAudio",
        "pow": 0,
        "text": "Reads telemetry mid-flight: heals 25% and DMG +20% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.25,
          "up": {
            "dmg": 0.2
          },
          "upT": 2
        }
      },
      {
        "name": "Chroma Static",
        "short": "Chroma Static",
        "pow": 90,
        "text": "Shifting rainbow pulse, 86% accuracy: Wipes all enemy buffs.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.86,
          "wipe": 1
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "fog",
        "drizzle",
        "cloudy"
      ],
      "weatherBoost": 2.1,
      "w": 5.2,
      "why": "Shifts colors in misty skies.",
      "minLvl": 1
    }
  },
  {
    "num": 45,
    "slug": "signal-hydra",
    "name": "Groundstation",
    "type": "Analog",
    "icon": "\u{1F4E1}",
    "rarity": "epic",
    "rarityLabel": "Epic",
    "starter": false,
    "evo": "Evolves into Hydrastation",
    "creature": "three-headed mini hydra",
    "desc": "A rowdy three-headed hydra whose triple SMA lollipop crowns cancel every multipath bounce.",
    "stats": {
      "hp": 102,
      "dmg": 25,
      "def": 16,
      "spd": 20
    },
    "partsColor": {
      "p": "#18B9C5",
      "a": "#3F4967"
    },
    "moves": [
      {
        "name": "Triple Diversity",
        "short": "Triple",
        "pow": 60,
        "text": "Three-head ping, 95% accuracy: hits 2 to 3 times.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95,
          "hits": [
            2,
            3
          ]
        }
      },
      {
        "name": "1W Crossfire",
        "short": "1W Crossfire",
        "pow": 98,
        "text": "Full-watt RF beam, 84% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.84
        }
      },
      {
        "name": "Tri-Band Shield",
        "short": "Tri-Band",
        "pow": 0,
        "text": "Syncs all three receivers: incoming damage -40% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "def": 0.6
          },
          "upT": 2
        }
      },
      {
        "name": "Multipath Chorus",
        "short": "Multipath",
        "pow": 104,
        "text": "Triple analog screech, 82% accuracy: 30% chance to stun 1 turn.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.82,
          "stun": 0.3,
          "stunT": 1
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "night"
      ],
      "onlyTimes": true,
      "timeBoost": 1,
      "spawnWeather": [
        "fog",
        "thunderstorm"
      ],
      "weatherBoost": 1.8,
      "w": 0.75,
      "why": "Night-only triple-head signal hydra.",
      "minLvl": 4
    }
  },
  {
    "num": 46,
    "slug": "pixel-panda",
    "name": "Pando",
    "type": "Digital",
    "icon": "\u{1F3A5}",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": false,
    "evo": "Evolves into Pandexel",
    "creature": "panda bear",
    "desc": "A cuddly panda wearing a glowing cyan HD action-cam headband that records every bamboo bump.",
    "stats": {
      "hp": 84,
      "dmg": 18,
      "def": 16,
      "spd": 15
    },
    "partsColor": {
      "p": "#284E6D",
      "a": "#4C8EB5"
    },
    "moves": [
      {
        "name": "Bamboo Boop",
        "short": "Bamboo Boop",
        "pow": 50,
        "text": "Cuddly camera-first tap, 98% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.98
        }
      },
      {
        "name": "1080p Roll",
        "short": "1080p Roll",
        "pow": 80,
        "text": "Chunky somersault slam, 88% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88
        }
      },
      {
        "name": "Auto Focus",
        "short": "Auto Focus",
        "pow": 0,
        "text": "Locks exposure cleanly: DMG +25% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dmg": 0.25
          },
          "upT": 2
        }
      },
      {
        "name": "60fps Flurry",
        "short": "60fps Flurry",
        "pow": 86,
        "text": "Crisp frame-locked paws, 90% accuracy: hits 2 to 3 times.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.9,
          "hits": [
            2,
            3
          ]
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "day"
      ],
      "timeBoost": 1.7,
      "w": 10,
      "why": "Playful daytime bamboo flyer.",
      "minLvl": 1
    }
  },
  {
    "num": 47,
    "slug": "bitrate-bunny",
    "name": "Bitrate",
    "type": "Digital",
    "icon": "\u{1F3A5}",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": false,
    "evo": "Evolves into Gigahop",
    "creature": "lop-eared bunny rabbit",
    "desc": "A hyper-bouncy rabbit with twin stubby 5.8GHz antenna ears streaming crisp 50Mbps hops.",
    "stats": {
      "hp": 74,
      "dmg": 18,
      "def": 13,
      "spd": 24
    },
    "partsColor": {
      "p": "#96D9F7",
      "a": "#45657F"
    },
    "moves": [
      {
        "name": "Stubby Hop",
        "short": "Stubby Hop",
        "pow": 50,
        "text": "Rapid hop kick; always strikes first.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95,
          "first": 1
        }
      },
      {
        "name": "50Mbps Bound",
        "short": "50Mbps Bound",
        "pow": 82,
        "text": "High-bitrate bounce slam, 90% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.9
        }
      },
      {
        "name": "Low-Latency Dodge",
        "short": "Low-Latency",
        "pow": 0,
        "text": "20ms reflex leap: dodge +35% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dodge": 0.35
          },
          "upT": 2
        }
      },
      {
        "name": "Twin Antenna Thump",
        "short": "Twin",
        "pow": 88,
        "text": "Double ear-pop slam, 88% accuracy: 20% chance to stun 1 turn.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.88,
          "stun": 0.2,
          "stunT": 1
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dawn",
        "day"
      ],
      "timeBoost": 1.9,
      "spawnWeather": [
        "clear"
      ],
      "weatherBoost": 1.5,
      "w": 10,
      "why": "Bounces through sunny mornings.",
      "minLvl": 1
    }
  },
  {
    "num": 48,
    "slug": "gimbal-penguin",
    "name": "Peep",
    "type": "Digital",
    "icon": "\u{1F3A5}",
    "rarity": "uncommon",
    "rarityLabel": "Uncommon",
    "starter": false,
    "evo": "Evolves into Empeepor",
    "creature": "emperor penguin",
    "desc": "A dapper penguin sliding on belly ice while its chest gimbal keeps the horizon dead level.",
    "stats": {
      "hp": 88,
      "dmg": 19,
      "def": 18,
      "spd": 16
    },
    "partsColor": {
      "p": "#172E51",
      "a": "#427899"
    },
    "moves": [
      {
        "name": "Horizon Slide",
        "short": "Horizon Slide",
        "pow": 54,
        "text": "Level-locked belly slide, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "3-Axis Flipper",
        "short": "3-Axis",
        "pow": 84,
        "text": "Stabilized flipper slap, 90% accuracy; DEF +15% for 2 turns.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.9,
          "up": {
            "def": 0.15
          },
          "upT": 2
        }
      },
      {
        "name": "Horizon Lock",
        "short": "Horizon Lock",
        "pow": 0,
        "text": "Levels out completely: clears stun and heals 25% HP.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.25,
          "clear": 1
        }
      },
      {
        "name": "4K Belly Torpedo",
        "short": "4K Belly Tor\u2026",
        "pow": 92,
        "text": "Dead-level ice missile, 90% accuracy: ignores 20% DEF.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.9,
          "pierce": 0.2
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "snow",
        "rain",
        "drizzle"
      ],
      "weatherBoost": 2.8,
      "w": 5.2,
      "why": "Slides in snow and cold rain.",
      "minLvl": 1
    }
  },
  {
    "num": 49,
    "slug": "codec-koala",
    "name": "Codec",
    "type": "Digital",
    "icon": "\u{1F3A5}",
    "rarity": "rare",
    "rarityLabel": "Rare",
    "starter": false,
    "evo": "Evolves into Codexl",
    "creature": "koala bear",
    "desc": "A sleepy silver koala hugging a glowing 4K microSD eucalyptus leaf so no flight clip is ever lost.",
    "stats": {
      "hp": 96,
      "dmg": 21,
      "def": 18,
      "spd": 17
    },
    "partsColor": {
      "p": "#314752",
      "a": "#21BDAB"
    },
    "moves": [
      {
        "name": "SD Card Toss",
        "short": "SD Card Toss",
        "pow": 56,
        "text": "Sharp microSD flick, 96% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96
        }
      },
      {
        "name": "H.265 Squeeze",
        "short": "H.265 Squeeze",
        "pow": 90,
        "text": "Tight compression hug, 86% accuracy; enemy DMG -15% for 2 turns.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.86,
          "down": {
            "dmg": 0.15
          },
          "downT": 2
        }
      },
      {
        "name": "Buffer Nap",
        "short": "Buffer Nap",
        "pow": 0,
        "text": "Caches frames gently: heals 35% HP.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.35
        }
      },
      {
        "name": "Lossless Crackle",
        "short": "Lossless",
        "pow": 95,
        "text": "Uncompressed bitrate blast, 90% accuracy: never misses.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 1
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dusk",
        "night"
      ],
      "timeBoost": 2,
      "spawnWeather": [
        "cloudy",
        "fog"
      ],
      "weatherBoost": 1.8,
      "w": 2.3,
      "why": "Cozy night-owl koala.",
      "minLvl": 1
    }
  },
  {
    "num": 50,
    "slug": "holo-griffin",
    "name": "Hiffin",
    "type": "Digital",
    "icon": "\u{1F3A5}",
    "rarity": "epic",
    "rarityLabel": "Epic",
    "starter": false,
    "evo": "Evolves into Holiffin",
    "creature": "winged griffin",
    "desc": "A radiant sky griffin whose holographic wingtips project crisp OSD reticles across the clouds.",
    "stats": {
      "hp": 100,
      "dmg": 25,
      "def": 17,
      "spd": 23
    },
    "partsColor": {
      "p": "#7ADCF4",
      "a": "#385D6E"
    },
    "moves": [
      {
        "name": "Reticle Talon",
        "short": "Reticle Talon",
        "pow": 60,
        "text": "Target-locked slash, 96% accuracy; ignores 20% DEF.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96,
          "pierce": 0.2
        }
      },
      {
        "name": "Holo Dive",
        "short": "Holo Dive",
        "pow": 98,
        "text": "Prism-wing power dive, 86% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.86
        }
      },
      {
        "name": "OSD Overclock",
        "short": "OSD Overclock",
        "pow": 0,
        "text": "Boosts digital feed: DMG +30% and accuracy +20% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dmg": 0.3
          },
          "upT": 2
        }
      },
      {
        "name": "4K Prism Burst",
        "short": "4K Prism Bur\u2026",
        "pow": 106,
        "text": "Dazzling holographic flare, 85% accuracy: 25% chance to stun 1 turn.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.85,
          "stun": 0.25,
          "stunT": 1
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dawn",
        "day"
      ],
      "timeBoost": 1.9,
      "spawnWeather": [
        "clear",
        "wind"
      ],
      "weatherBoost": 2,
      "w": 0.75,
      "why": "Soars through crisp daytime skies.",
      "minLvl": 4
    }
  },
  {
    "num": 51,
    "slug": "volt-chinchilla",
    "name": "Whoopichu",
    "type": "LiPo",
    "icon": "\u26A1",
    "rarity": "uncommon",
    "rarityLabel": "Uncommon",
    "starter": false,
    "evo": "Evolves into Whoopicharge",
    "creature": "electric chinchilla",
    "desc": "A plush 2S-charged chinchilla whose static cheeks spark every time it does a powerloop.",
    "stats": {
      "hp": 84,
      "dmg": 21,
      "def": 14,
      "spd": 24
    },
    "partsColor": {
      "p": "#7C5D31",
      "a": "#D48736"
    },
    "moves": [
      {
        "name": "Static Spark",
        "short": "Static Spark",
        "pow": 54,
        "text": "Quick electric cheek zap, 96% accuracy; always strikes first.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96,
          "first": 1
        }
      },
      {
        "name": "2S Cheek Slam",
        "short": "2S Cheek Slam",
        "pow": 84,
        "text": "Twin-cell static tackle, 88% accuracy: enemy DMG -15% for 2 turns.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88,
          "down": {
            "dmg": 0.15
          },
          "downT": 2
        }
      },
      {
        "name": "Fluff Insulation",
        "short": "Fluff",
        "pow": 0,
        "text": "Puffs static fur: DEF +30% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "def": 0.3
          },
          "upT": 2
        }
      },
      {
        "name": "Volt Ricochet",
        "short": "Volt Ricochet",
        "pow": 92,
        "text": "Zig-zags off walls, 85% accuracy: 25% chance to stun 1 turn.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.85,
          "stun": 0.25,
          "stunT": 1
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "thunderstorm",
        "wind"
      ],
      "weatherBoost": 2,
      "w": 5.2,
      "why": "Static fur loves dry wind and storms.",
      "minLvl": 1
    }
  },
  {
    "num": 52,
    "slug": "arc-jaguar",
    "name": "Arguar",
    "type": "LiPo",
    "icon": "\u26A1",
    "rarity": "rare",
    "rarityLabel": "Rare",
    "starter": false,
    "evo": "Evolves into Arguaron",
    "creature": "lightning jaguar",
    "desc": "A blindingly fast 4S predator whose cobalt spots crackle with high-discharge lightning.",
    "stats": {
      "hp": 96,
      "dmg": 26,
      "def": 15,
      "spd": 27
    },
    "partsColor": {
      "p": "#195B91",
      "a": "#8F6928"
    },
    "moves": [
      {
        "name": "Arc Claw",
        "short": "Arc Claw",
        "pow": 58,
        "text": "High-C discharge swipe, 96% accuracy; always strikes first.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96,
          "first": 1
        }
      },
      {
        "name": "4S Blitz Pounce",
        "short": "4S Blitz Pou\u2026",
        "pow": 94,
        "text": "Full-throttle lightning leap, 86% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.86
        }
      },
      {
        "name": "Discharge Surge",
        "short": "Discharge",
        "pow": 0,
        "text": "Pre-warms the pack: DMG +30% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dmg": 0.3
          },
          "upT": 2
        }
      },
      {
        "name": "Storm Cell Fang",
        "short": "Storm",
        "pow": 100,
        "text": "Massive voltage bite, 85% accuracy: 30% chance to stun 1 turn.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.85,
          "stun": 0.3,
          "stunT": 1
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dusk",
        "night"
      ],
      "timeBoost": 1.9,
      "spawnWeather": [
        "thunderstorm"
      ],
      "weatherBoost": 2.4,
      "w": 2.3,
      "why": "Hunts under evening storm cells.",
      "minLvl": 1
    }
  },
  {
    "num": 53,
    "slug": "solder-slug",
    "name": "Slolder",
    "type": "LiPo",
    "icon": "\u26A1",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": false,
    "evo": "Evolves into Slolden",
    "creature": "molten solder slug",
    "desc": "A gooey workbench slug that oozes shiny rosin flux and heats up pads with its antennae.",
    "stats": {
      "hp": 78,
      "dmg": 18,
      "def": 16,
      "spd": 13
    },
    "partsColor": {
      "p": "#E98D20",
      "a": "#694932"
    },
    "moves": [
      {
        "name": "Flux Spit",
        "short": "Flux Spit",
        "pow": 50,
        "text": "Sticky rosin splash, 96% accuracy: enemy SPD -15%.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96,
          "down": {
            "acc": 0.1
          },
          "downT": 2
        }
      },
      {
        "name": "Blob Joint",
        "short": "Blob Joint",
        "pow": 78,
        "text": "Hot molten solder drop, 88% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88
        }
      },
      {
        "name": "Tinning Coat",
        "short": "Tinning Coat",
        "pow": 0,
        "text": "Coats shell in fresh solder: DEF +35% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "def": 0.35
          },
          "upT": 2
        }
      },
      {
        "name": "60/40 Splash",
        "short": "60/40 Splash",
        "pow": 86,
        "text": "Sizzling alloy wave, 86% accuracy: burns the enemy 8% HP per turn for 3 turns.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.86,
          "burn": 0.08,
          "burnT": 3
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "drizzle",
        "rain",
        "fog"
      ],
      "weatherBoost": 2.2,
      "w": 10,
      "why": "Slithers out on damp workbench mornings.",
      "minLvl": 1
    }
  },
  {
    "num": 54,
    "slug": "cell-finch",
    "name": "Cinch",
    "type": "LiPo",
    "icon": "\u26A1",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": false,
    "evo": "Evolves into Cincharge",
    "creature": "electric songbird",
    "desc": "A chirpy canary-yellow songbird whose XT30 beak clicks whenever a pack finishes charging.",
    "stats": {
      "hp": 72,
      "dmg": 19,
      "def": 12,
      "spd": 23
    },
    "partsColor": {
      "p": "#FED313",
      "a": "#896127"
    },
    "moves": [
      {
        "name": "Beak Snap",
        "short": "Beak Snap",
        "pow": 50,
        "text": "Crisp XT30 peck, 98% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.98
        }
      },
      {
        "name": "Amp Flutter",
        "short": "Amp Flutter",
        "pow": 78,
        "text": "Sparking wing rush, 90% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.9
        }
      },
      {
        "name": "4.35V Chirp",
        "short": "4.35V Chirp",
        "pow": 0,
        "text": "HV top-off song: heals 25% HP.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.25
        }
      },
      {
        "name": "Balance Chirp",
        "short": "Balance Chirp",
        "pow": 84,
        "text": "Twin-tone shockwave, 90% accuracy: enemy DMG -20% for 2 turns.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.9,
          "down": {
            "dmg": 0.2
          },
          "downT": 2
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dawn",
        "day"
      ],
      "timeBoost": 1.9,
      "w": 10,
      "why": "Morning songbird checking charged packs.",
      "minLvl": 1
    }
  },
  {
    "num": 55,
    "slug": "capacitor-crab",
    "name": "Cappi",
    "type": "LiPo",
    "icon": "\u26A1",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": false,
    "evo": "Evolves into Cappitan",
    "creature": "capacitor hermit crab",
    "desc": "A sturdy beach crab carrying a giant blue 1000uF electrolytic capacitor on its back.",
    "stats": {
      "hp": 82,
      "dmg": 17,
      "def": 20,
      "spd": 14
    },
    "partsColor": {
      "p": "#CA532D",
      "a": "#1B6290"
    },
    "moves": [
      {
        "name": "Clip Pinch",
        "short": "Clip Pinch",
        "pow": 52,
        "text": "Alligator-clip snap, 96% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96
        }
      },
      {
        "name": "Spike Filter",
        "short": "Spike Filter",
        "pow": 80,
        "text": "Absorbs and blasts voltage spikes, 88% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88
        }
      },
      {
        "name": "Cap Bank",
        "short": "Cap Bank",
        "pow": 0,
        "text": "Stores clean power: DEF +35% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "def": 0.35
          },
          "upT": 2
        }
      },
      {
        "name": "ESR Discharge",
        "short": "ESR Discharge",
        "pow": 88,
        "text": "Dumps full capacitor charge, 85% accuracy: ignores 25% DEF.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.85,
          "pierce": 0.25
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "clear",
        "cloudy"
      ],
      "weatherBoost": 1.5,
      "w": 10,
      "why": "Scuttles near lots and beaches anytime.",
      "minLvl": 1
    }
  },
  {
    "num": 56,
    "slug": "fuse-badger",
    "name": "Fadger",
    "type": "LiPo",
    "icon": "\u26A1",
    "rarity": "uncommon",
    "rarityLabel": "Uncommon",
    "starter": false,
    "evo": "Evolves into Fadgerox",
    "creature": "honey badger",
    "desc": "A fearless little badger with a glowing copper SmokeStopper fuse stripe down its back.",
    "stats": {
      "hp": 86,
      "dmg": 21,
      "def": 17,
      "spd": 19
    },
    "partsColor": {
      "p": "#253752",
      "a": "#B47E38"
    },
    "moves": [
      {
        "name": "Breaker Swipe",
        "short": "Breaker Swipe",
        "pow": 54,
        "text": "Short-circuit claw slash, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "Amp Slam",
        "short": "Amp Slam",
        "pow": 86,
        "text": "Heavy fearless charge, 86% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.86
        }
      },
      {
        "name": "Smoke Stopper",
        "short": "Smoke Stopper",
        "pow": 0,
        "text": "Trips safe mode: incoming damage -40% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "def": 0.6
          },
          "upT": 2
        }
      },
      {
        "name": "Short Trip",
        "short": "Short Trip",
        "pow": 92,
        "text": "Instant overload burst, 85% accuracy: 25% chance to stun 1 turn.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.85,
          "stun": 0.25,
          "stunT": 1
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "day",
        "dusk"
      ],
      "timeBoost": 1.7,
      "w": 5.2,
      "why": "Fearless daytime tinkerer.",
      "minLvl": 1
    }
  },
  {
    "num": 57,
    "slug": "flux-axolotl",
    "name": "Fluxolotl",
    "type": "LiPo",
    "icon": "\u26A1",
    "rarity": "uncommon",
    "rarityLabel": "Uncommon",
    "starter": false,
    "evo": "Evolves into Fluxoloth",
    "creature": "axolotl",
    "desc": "A bubbly rosy-pink axolotl that thrives in warm rosin-core solder puddles.",
    "stats": {
      "hp": 84,
      "dmg": 20,
      "def": 15,
      "spd": 20
    },
    "partsColor": {
      "p": "#FEB2B2",
      "a": "#D18975"
    },
    "moves": [
      {
        "name": "Rosin Bubble",
        "short": "Rosin Bubble",
        "pow": 52,
        "text": "Warm flux pop, 98% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.98
        }
      },
      {
        "name": "Sizzle Tail",
        "short": "Sizzle Tail",
        "pow": 84,
        "text": "Hot tail splash, 88% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88
        }
      },
      {
        "name": "Clean Board",
        "short": "Clean Board",
        "pow": 0,
        "text": "Wipes away grime: heals 30% and clears debuffs.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.3,
          "clear": 1
        }
      },
      {
        "name": "Reflow Surge",
        "short": "Reflow Surge",
        "pow": 90,
        "text": "Molten golden wave, 86% accuracy: DMG +20% for 2 turns.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.86,
          "up": {
            "dmg": 0.2
          },
          "upT": 2
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "rain",
        "drizzle"
      ],
      "weatherBoost": 2.5,
      "w": 5.2,
      "why": "Splashes in warm puddles.",
      "minLvl": 1
    }
  },
  {
    "num": 58,
    "slug": "xt60-scorpion",
    "name": "XTScorpion",
    "type": "LiPo",
    "icon": "\u26A1",
    "rarity": "rare",
    "rarityLabel": "Rare",
    "starter": false,
    "evo": "Evolves into XTMonarch",
    "creature": "desert scorpion",
    "desc": "A snappy desert scorpion whose curved tail ends in a heavy-duty yellow XT60 power plug.",
    "stats": {
      "hp": 92,
      "dmg": 25,
      "def": 18,
      "spd": 22
    },
    "partsColor": {
      "p": "#B82719",
      "a": "#671C19"
    },
    "moves": [
      {
        "name": "Cable Clamp",
        "short": "Cable Clamp",
        "pow": 58,
        "text": "Insulated pincer crush, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "Hot Plug Strike",
        "short": "Hot Plug Str\u2026",
        "pow": 92,
        "text": "Sparks on contact, 86% accuracy; 20% chance to stun 1 turn.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.86,
          "stun": 0.2,
          "stunT": 1
        }
      },
      {
        "name": "Parallel Charge",
        "short": "Parallel",
        "pow": 0,
        "text": "Balances both rails: heals 25% and DMG +20% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.25,
          "up": {
            "dmg": 0.2
          },
          "upT": 2
        }
      },
      {
        "name": "Reverse Polarity",
        "short": "Reverse",
        "pow": 100,
        "text": "Brutal reversed-lead sting, 84% accuracy: ignores 30% DEF.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.84,
          "pierce": 0.3
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "day",
        "dusk"
      ],
      "timeBoost": 1.8,
      "spawnWeather": [
        "clear"
      ],
      "weatherBoost": 1.6,
      "w": 2.3,
      "why": "Basks on warm concrete.",
      "minLvl": 1
    }
  },
  {
    "num": 59,
    "slug": "esc-salamander",
    "name": "Ampamander",
    "type": "LiPo",
    "icon": "\u26A1",
    "rarity": "rare",
    "rarityLabel": "Rare",
    "starter": false,
    "evo": "Evolves into Ampamandor",
    "creature": "fire salamander",
    "desc": "A blazing MOSFET-plated salamander that sings startup melodies before unleashing heat.",
    "stats": {
      "hp": 90,
      "dmg": 25,
      "def": 16,
      "spd": 23
    },
    "partsColor": {
      "p": "#403B43",
      "a": "#E97D18"
    },
    "moves": [
      {
        "name": "BLHeli Beep",
        "short": "BLHeli Beep",
        "pow": 56,
        "text": "Crisp startup-tone zap, 98% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.98
        }
      },
      {
        "name": "MOSFET Flare",
        "short": "MOSFET Flare",
        "pow": 90,
        "text": "Overheated ESC burst, 88% accuracy: burns the enemy 8% HP per turn for 3 turns.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88,
          "burn": 0.08,
          "burnT": 3
        }
      },
      {
        "name": "Heat Sink",
        "short": "Heat Sink",
        "pow": 0,
        "text": "Cools down FETs: heals 30% and clears burns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.3,
          "clear": 1
        }
      },
      {
        "name": "DShot600 Dash",
        "short": "DShot600 Dash",
        "pow": 98,
        "text": "High-speed packet blaze, 86% accuracy; high critical chance.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.86,
          "crit": 0.3
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "day"
      ],
      "timeBoost": 1.7,
      "spawnWeather": [
        "clear",
        "wind"
      ],
      "weatherBoost": 1.7,
      "w": 2.3,
      "why": "Cools hot MOSFETs in a breeze.",
      "minLvl": 1
    }
  },
  {
    "num": 60,
    "slug": "overvolt-raiju",
    "name": "Voltpup",
    "type": "LiPo",
    "icon": "\u26A1",
    "rarity": "epic",
    "rarityLabel": "Epic",
    "starter": false,
    "evo": "Evolves into Voltwolf",
    "creature": "thunder wolf spirit",
    "desc": "A majestic 6S storm wolf cloaked in crackling cobalt lightning clouds.",
    "stats": {
      "hp": 110,
      "dmg": 28,
      "def": 18,
      "spd": 26
    },
    "partsColor": {
      "p": "#375275",
      "a": "#E5C540"
    },
    "moves": [
      {
        "name": "6S Arc Bite",
        "short": "6S Arc Bite",
        "pow": 62,
        "text": "Crisp crackling fang strike, 96% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96
        }
      },
      {
        "name": "Thunderhead Slam",
        "short": "Thunderhead",
        "pow": 102,
        "text": "Storm-cloud tackle, 84% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.84
        }
      },
      {
        "name": "High-C Overclock",
        "short": "High-C",
        "pow": 0,
        "text": "Pushes past burst rating: DMG +35% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dmg": 0.35
          },
          "upT": 2
        }
      },
      {
        "name": "Megavolt Tempest",
        "short": "Megavolt",
        "pow": 110,
        "text": "Cataclysmic 6S lightning howl, 82% accuracy: 30% chance to stun 1 turn.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.82,
          "stun": 0.3,
          "stunT": 1
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "thunderstorm"
      ],
      "weatherBoost": 3.2,
      "spawnTimes": [
        "dusk",
        "night"
      ],
      "timeBoost": 1.6,
      "w": 0.75,
      "why": "Rides lightning storms.",
      "minLvl": 4
    }
  },
  {
    "num": 61,
    "slug": "cine-dolphin",
    "name": "Cinefin",
    "type": "Digital",
    "icon": "\u{1F3A5}",
    "rarity": "uncommon",
    "rarityLabel": "Uncommon",
    "starter": false,
    "evo": "Evolves into Cinefinback",
    "creature": "acrobatic dolphin",
    "desc": "A silky turquoise dolphin with a crystal-clear 4K dome lens built right into its snout.",
    "stats": {
      "hp": 86,
      "dmg": 20,
      "def": 17,
      "spd": 23
    },
    "partsColor": {
      "p": "#5CC6F7",
      "a": "#1D6AAA"
    },
    "moves": [
      {
        "name": "4K Splash",
        "short": "4K Splash",
        "pow": 54,
        "text": "Crisp HD lens wave, 96% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96
        }
      },
      {
        "name": "Gimbal Barrel Roll",
        "short": "Gimbal",
        "pow": 86,
        "text": "Stabilized corkscrew strike, 90% accuracy: DEF +15% for 2 turns.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.9,
          "up": {
            "def": 0.15
          },
          "upT": 2
        }
      },
      {
        "name": "RockSteady Glide",
        "short": "RockSteady",
        "pow": 0,
        "text": "Locks horizon smooth: heals 30% HP.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.3
        }
      },
      {
        "name": "120fps Breach",
        "short": "120fps Breach",
        "pow": 92,
        "text": "Ultra-smooth sky leap, 88% accuracy; never misses.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 1
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "rain",
        "drizzle",
        "fog"
      ],
      "weatherBoost": 2.3,
      "w": 5.2,
      "why": "Surfs misty air and coastal rain.",
      "minLvl": 1
    }
  },
  {
    "num": 62,
    "slug": "gyro-narwhal",
    "name": "Gyrwhal",
    "type": "Digital",
    "icon": "\u{1F3A5}",
    "rarity": "rare",
    "rarityLabel": "Rare",
    "starter": false,
    "evo": "Evolves into Gyrwhalon",
    "creature": "arctic narwhal",
    "desc": "A radiant sapphire narwhal whose spiral crystal horn stabilizes turbulence into glass-smooth footage.",
    "stats": {
      "hp": 98,
      "dmg": 25,
      "def": 19,
      "spd": 23
    },
    "partsColor": {
      "p": "#5EAEE3",
      "a": "#1A79CA"
    },
    "moves": [
      {
        "name": "Prism Horn",
        "short": "Prism Horn",
        "pow": 58,
        "text": "Crystal-stabilized jab, 96% accuracy; ignores 20% DEF.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96,
          "pierce": 0.2
        }
      },
      {
        "name": "Horizon Lock Beam",
        "short": "Horizon",
        "pow": 94,
        "text": "Laser-level HD beam, 88% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88
        }
      },
      {
        "name": "Gyroflow Shield",
        "short": "Gyroflow",
        "pow": 0,
        "text": "Digital horizon lock: DEF +35% and clears debuffs.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "def": 0.35
          },
          "upT": 3,
          "clear": 1
        }
      },
      {
        "name": "4K Superview Spear",
        "short": "4K Superview\u2026",
        "pow": 102,
        "text": "Dazzling ultra-wide pierce, 86% accuracy: ignores 35% DEF.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.86,
          "pierce": 0.35
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "snow",
        "fog",
        "rain"
      ],
      "weatherBoost": 2.5,
      "w": 2.3,
      "why": "Glides through cold mist and snow.",
      "minLvl": 1
    }
  },
  {
    "num": 63,
    "slug": "pixel-gecko",
    "name": "Pecko",
    "type": "Digital",
    "icon": "\u{1F3A5}",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": false,
    "evo": "Evolves into Pecksel",
    "creature": "gecko lizard",
    "desc": "A bright neon-teal gecko whose scaly spots shift like crisp OSD telemetry pixels.",
    "stats": {
      "hp": 74,
      "dmg": 18,
      "def": 14,
      "spd": 22
    },
    "partsColor": {
      "p": "#2F7D76",
      "a": "#3DCED6"
    },
    "moves": [
      {
        "name": "OSD Flick",
        "short": "OSD Flick",
        "pow": 50,
        "text": "Snappy pixel tongue tap, 98% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.98
        }
      },
      {
        "name": "Voxel Pounce",
        "short": "Voxel Pounce",
        "pow": 78,
        "text": "Glitch-step wall leap, 90% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.9
        }
      },
      {
        "name": "Pixel Camo",
        "short": "Pixel Camo",
        "pow": 0,
        "text": "Blends into bitrate: dodge +30% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dodge": 0.3
          },
          "upT": 2
        }
      },
      {
        "name": "Telemetry Tap",
        "short": "Telemetry Tap",
        "pow": 84,
        "text": "Sharp data strike, 88% accuracy: enemy accuracy -20% for 2 turns.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.88,
          "down": {
            "acc": 0.2
          },
          "downT": 2
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "day"
      ],
      "timeBoost": 1.8,
      "w": 10,
      "why": "Basks in crisp daylight.",
      "minLvl": 1
    }
  },
  {
    "num": 64,
    "slug": "bitrate-finch",
    "name": "Binch",
    "type": "Digital",
    "icon": "\u{1F3A5}",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": false,
    "evo": "Evolves into Binchorus",
    "creature": "azure songbird",
    "desc": "A plump sky-blue bird that tweets crisp 50Mbps packets between park trees.",
    "stats": {
      "hp": 72,
      "dmg": 19,
      "def": 13,
      "spd": 24
    },
    "partsColor": {
      "p": "#3E5F80",
      "a": "#75D7FD"
    },
    "moves": [
      {
        "name": "Packet Peck",
        "short": "Packet Peck",
        "pow": 50,
        "text": "Snappy digital peck; always strikes first.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95,
          "first": 1
        }
      },
      {
        "name": "50Mbps Dive",
        "short": "50Mbps Dive",
        "pow": 78,
        "text": "Fast clear-link swoop, 90% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.9
        }
      },
      {
        "name": "Buffer Clear",
        "short": "Buffer Clear",
        "pow": 0,
        "text": "Flushes dropped frames: heals 25% and clears debuffs.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.25,
          "clear": 1
        }
      },
      {
        "name": "Focus Chirp",
        "short": "Focus Chirp",
        "pow": 85,
        "text": "Crystal-clear pulse, 92% accuracy; high critical chance.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.92,
          "crit": 0.3
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dawn",
        "day"
      ],
      "timeBoost": 1.9,
      "spawnWeather": [
        "clear"
      ],
      "weatherBoost": 1.5,
      "w": 10,
      "why": "Morning park chatterbox.",
      "minLvl": 1
    }
  },
  {
    "num": 65,
    "slug": "shutter-beetle",
    "name": "Shutterbug",
    "type": "Digital",
    "icon": "\u{1F3A5}",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": false,
    "evo": "Evolves into Shutterrex",
    "creature": "iridescent scarab beetle",
    "desc": "A dapper sapphire beetle wearing a dark ND-filter visor shell over its eyes.",
    "stats": {
      "hp": 80,
      "dmg": 18,
      "def": 19,
      "spd": 15
    },
    "partsColor": {
      "p": "#35A7DF",
      "a": "#0652A7"
    },
    "moves": [
      {
        "name": "ND Bonk",
        "short": "ND Bonk",
        "pow": 52,
        "text": "Polarized headbutt, 96% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96
        }
      },
      {
        "name": "Shutter Snap",
        "short": "Shutter Snap",
        "pow": 80,
        "text": "1/120th motion-blur bash, 88% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88
        }
      },
      {
        "name": "ND16 Tint",
        "short": "ND16 Tint",
        "pow": 0,
        "text": "Cuts harsh glare: DEF +35% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "def": 0.35
          },
          "upT": 2
        }
      },
      {
        "name": "Motion Blur Bash",
        "short": "Motion",
        "pow": 88,
        "text": "Silky cinematic ram, 86% accuracy: enemy accuracy -20% for 2 turns.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.86,
          "down": {
            "acc": 0.2
          },
          "downT": 2
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "day"
      ],
      "timeBoost": 2,
      "spawnWeather": [
        "clear"
      ],
      "weatherBoost": 1.8,
      "w": 10,
      "why": "ND visor loves bright sunlight.",
      "minLvl": 1
    }
  },
  {
    "num": 66,
    "slug": "dvr-ferret",
    "name": "Derret",
    "type": "Digital",
    "icon": "\u{1F3A5}",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": false,
    "evo": "Evolves into Derretrove",
    "creature": "striped ferret",
    "desc": "A curious bandit-masked ferret that hoards shiny microSD cards in secret tree hollows.",
    "stats": {
      "hp": 78,
      "dmg": 19,
      "def": 14,
      "spd": 22
    },
    "partsColor": {
      "p": "#295659",
      "a": "#078D8F"
    },
    "moves": [
      {
        "name": "SD Swipe",
        "short": "SD Swipe",
        "pow": 52,
        "text": "Playful paw swipe, 96% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96
        }
      },
      {
        "name": "Clip Vault Slam",
        "short": "Clip",
        "pow": 82,
        "text": "Dives carrying its DVR hoard, 88% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88
        }
      },
      {
        "name": "Auto-Record",
        "short": "Auto-Record",
        "pow": 0,
        "text": "Saves flight data: heals 25% and dodge +15% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.25,
          "up": {
            "dodge": 0.15
          },
          "upT": 2
        }
      },
      {
        "name": "Playback Rush",
        "short": "Playback Rush",
        "pow": 86,
        "text": "Hits 2 to 3 times replaying clips, 90% accuracy.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.9
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dusk",
        "night"
      ],
      "timeBoost": 1.8,
      "w": 10,
      "why": "Collects shiny SD cards at twilight.",
      "minLvl": 1
    }
  },
  {
    "num": 67,
    "slug": "osd-chimp",
    "name": "Mulky",
    "type": "Digital",
    "icon": "\u{1F3A5}",
    "rarity": "uncommon",
    "rarityLabel": "Uncommon",
    "starter": false,
    "evo": "Evolves into Mulkong",
    "creature": "capuchin monkey",
    "desc": "A cheeky park monkey sporting glowing digital FPV goggles and live battery readouts.",
    "stats": {
      "hp": 84,
      "dmg": 21,
      "def": 15,
      "spd": 23
    },
    "partsColor": {
      "p": "#914D1F",
      "a": "#1894A2"
    },
    "moves": [
      {
        "name": "Stick Flick",
        "short": "Stick Flick",
        "pow": 54,
        "text": "Quick gimbal thumb flick, 96% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96
        }
      },
      {
        "name": "Canopy Swing",
        "short": "Canopy Swing",
        "pow": 86,
        "text": "Acrobatic branch dive, 88% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88
        }
      },
      {
        "name": "Low-Batt Beep",
        "short": "Low-Batt Beep",
        "pow": 0,
        "text": "Reads OSD warning: DMG +25% and dodge +15% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dmg": 0.25,
            "dodge": 0.15
          },
          "upT": 2
        }
      },
      {
        "name": "Reticle Toss",
        "short": "Reticle Toss",
        "pow": 92,
        "text": "Target-locked fruit toss, 88% accuracy: ignores 20% DEF.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.88,
          "pierce": 0.2
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "day"
      ],
      "timeBoost": 1.7,
      "spawnWeather": [
        "clear",
        "wind"
      ],
      "weatherBoost": 1.6,
      "w": 5.2,
      "why": "Swings through sunny canopies.",
      "minLvl": 1
    }
  },
  {
    "num": 68,
    "slug": "sensor-lynx",
    "name": "Sensynx",
    "type": "Digital",
    "icon": "\u{1F3A5}",
    "rarity": "uncommon",
    "rarityLabel": "Uncommon",
    "starter": false,
    "evo": "Evolves into Sensynxor",
    "creature": "snow lynx cat",
    "desc": "A sleek teal cyber-lynx that pounces off its X-frame racer, its starlight camera-lens monocle seeing cleanly at midnight.",
    "stats": {
      "hp": 86,
      "dmg": 23,
      "def": 15,
      "spd": 25
    },
    "partsColor": {
      "p": "#334F71",
      "a": "#6B7E97"
    },
    "moves": [
      {
        "name": "Low-Light Claw",
        "short": "Low-Light",
        "pow": 55,
        "text": "Crisp starlight swipe, 96% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96
        }
      },
      {
        "name": "Starlight Pounce",
        "short": "Starlight",
        "pow": 88,
        "text": "Tracks every move cleanly, 90% accuracy; never misses.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1
        }
      },
      {
        "name": "ISO Boost",
        "short": "ISO Boost",
        "pow": 0,
        "text": "Brightens the feed: accuracy and dodge +25% for 3 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dodge": 0.25
          },
          "upT": 3
        }
      },
      {
        "name": "Dynamic Range Fang",
        "short": "Dynamic",
        "pow": 94,
        "text": "High-contrast bite, 86% accuracy: ignores 25% DEF.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.86,
          "pierce": 0.25
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "night",
        "dusk"
      ],
      "timeBoost": 2.2,
      "w": 5.2,
      "why": "Starlight sensor thrives in low light.",
      "minLvl": 1
    }
  },
  {
    "num": 69,
    "slug": "4k-manta",
    "name": "Finnagin",
    "type": "Digital",
    "icon": "\u{1F3A5}",
    "rarity": "rare",
    "rarityLabel": "Rare",
    "starter": false,
    "evo": "Evolves into Finnagant",
    "creature": "ocean manta ray",
    "desc": "A graceful flying manta ray whose holographic teal wings project crisp sky maps.",
    "stats": {
      "hp": 98,
      "dmg": 22,
      "def": 20,
      "spd": 21
    },
    "partsColor": {
      "p": "#134B82",
      "a": "#4185AF"
    },
    "moves": [
      {
        "name": "Wing Sweep",
        "short": "Wing Sweep",
        "pow": 58,
        "text": "Wide silky wing slap, 96% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96
        }
      },
      {
        "name": "Bitrate Glide",
        "short": "Bitrate Glide",
        "pow": 92,
        "text": "Sweeping HD beam dive, 88% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88
        }
      },
      {
        "name": "Color Grade",
        "short": "Color Grade",
        "pow": 0,
        "text": "Balances exposure: heals 30% and DEF +20% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.3,
          "up": {
            "def": 0.2
          },
          "upT": 2
        }
      },
      {
        "name": "4K Horizon Wave",
        "short": "4K Horizon W\u2026",
        "pow": 100,
        "text": "Dazzling panoramic pulse, 86% accuracy: enemy DMG -20% for 3 turns.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.86,
          "down": {
            "dmg": 0.2
          },
          "downT": 3
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "wind",
        "cloudy",
        "fog"
      ],
      "weatherBoost": 2.2,
      "w": 2.3,
      "why": "Soars through misty overcast skies.",
      "minLvl": 1
    }
  },
  {
    "num": 70,
    "slug": "latency-leviathan",
    "name": "Levi",
    "type": "Digital",
    "icon": "\u{1F3A5}",
    "rarity": "epic",
    "rarityLabel": "Epic",
    "starter": false,
    "evo": "Evolves into Leviathan",
    "creature": "sea serpent",
    "desc": "An ultra-low-latency fiber-optic sea dragon that strikes before the screen even blinks.",
    "stats": {
      "hp": 112,
      "dmg": 27,
      "def": 19,
      "spd": 27
    },
    "partsColor": {
      "p": "#0F4285",
      "a": "#339EE0"
    },
    "moves": [
      {
        "name": "Zero-Lag Snap",
        "short": "Zero-Lag Snap",
        "pow": 62,
        "text": "Instant frame-zero strike; always strikes first.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95,
          "first": 1
        }
      },
      {
        "name": "Fiber-Optic Surge",
        "short": "Fiber-Optic",
        "pow": 102,
        "text": "Blazing azure beam slam, 86% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.86
        }
      },
      {
        "name": "120Hz Focus",
        "short": "120Hz Focus",
        "pow": 0,
        "text": "Locks ultra-low latency: DMG +30% and dodge +20% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dmg": 0.3,
            "dodge": 0.2
          },
          "upT": 2
        }
      },
      {
        "name": "Ultra Link Crush",
        "short": "Ultra",
        "pow": 110,
        "text": "Overwhelming 4K tidal burst, 84% accuracy: ignores 30% DEF.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.84,
          "pierce": 0.3
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "rain",
        "heavy_rain",
        "thunderstorm"
      ],
      "weatherBoost": 2.8,
      "w": 0.75,
      "why": "120fps serpent of stormy squalls.",
      "minLvl": 4
    }
  },
  {
    "num": 71,
    "slug": "kv-kitten",
    "name": "KVitten",
    "type": "Brushless",
    "icon": "\u{1F300}",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": false,
    "evo": "Evolves into KViger",
    "creature": "tabby kitten",
    "desc": "A hyper little tabby kitten whose purr sounds just like a 25,000KV micro motor.",
    "stats": {
      "hp": 74,
      "dmg": 19,
      "def": 13,
      "spd": 24
    },
    "partsColor": {
      "p": "#18629B",
      "a": "#69CBF5"
    },
    "moves": [
      {
        "name": "Motor Purr",
        "short": "Motor Purr",
        "pow": 50,
        "text": "High-KV vibrating swipe, 96% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96
        }
      },
      {
        "name": "Pounce Loop",
        "short": "Pounce Loop",
        "pow": 80,
        "text": "Bouncy throttle leap, 88% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88
        }
      },
      {
        "name": "Catnap Hover",
        "short": "Catnap Hover",
        "pow": 0,
        "text": "Gentle idle hover: heals 25% HP.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.25
        }
      },
      {
        "name": "30KKV Zoomies",
        "short": "30KKV Zoomies",
        "pow": 86,
        "text": "Sudden full-throttle dash, 90% accuracy; always strikes first.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.9,
          "first": 1
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dawn",
        "day"
      ],
      "timeBoost": 1.8,
      "w": 10,
      "why": "Playful morning zoomies.",
      "minLvl": 1
    }
  },
  {
    "num": 72,
    "slug": "stator-lynx",
    "name": "Stynx",
    "type": "Brushless",
    "icon": "\u{1F300}",
    "rarity": "uncommon",
    "rarityLabel": "Uncommon",
    "starter": false,
    "evo": "Evolves into Stynxar",
    "creature": "copper-wound bobcat",
    "desc": "A nimble bobcat wrapped in gleaming copper motor windings that hum with pure torque.",
    "stats": {
      "hp": 88,
      "dmg": 24,
      "def": 15,
      "spd": 25
    },
    "partsColor": {
      "p": "#0B4587",
      "a": "#9B5626"
    },
    "moves": [
      {
        "name": "Copper Claw",
        "short": "Copper Claw",
        "pow": 55,
        "text": "High-torque swipe, 96% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96
        }
      },
      {
        "name": "Stator Spin",
        "short": "Stator Spin",
        "pow": 88,
        "text": "Whirling brushless rush, 88% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88
        }
      },
      {
        "name": "Bearing Oil",
        "short": "Bearing Oil",
        "pow": 0,
        "text": "Smooths every spin: heals 25% and SPD and dodge +25% for 3 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.25,
          "up": {
            "dodge": 0.25
          },
          "upT": 3
        }
      },
      {
        "name": "Torque Tear",
        "short": "Torque Tear",
        "pow": 94,
        "text": "Violent magnetic slash, 86% accuracy: ignores 25% DEF.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.86,
          "pierce": 0.25
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dusk",
        "night"
      ],
      "timeBoost": 1.9,
      "w": 5.2,
      "why": "Prowls quiet twilight alleys.",
      "minLvl": 1
    }
  },
  {
    "num": 73,
    "slug": "bell-pup",
    "name": "Bellpup",
    "type": "Brushless",
    "icon": "\u{1F300}",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": false,
    "evo": "Evolves into Bellhound",
    "creature": "corgi puppy",
    "desc": "A cheerful corgi puppy wearing a gleaming titanium motor-bell collar that jingles in flight.",
    "stats": {
      "hp": 78,
      "dmg": 19,
      "def": 14,
      "spd": 21
    },
    "partsColor": {
      "p": "#4390B8",
      "a": "#FDAD2B"
    },
    "moves": [
      {
        "name": "Bark Burst",
        "short": "Bark Burst",
        "pow": 50,
        "text": "Breezy woof gust, 98% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.98
        }
      },
      {
        "name": "Rotor Fetch",
        "short": "Rotor Fetch",
        "pow": 80,
        "text": "Chases down enemies fast, 88% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88
        }
      },
      {
        "name": "Tail Spin",
        "short": "Tail Spin",
        "pow": 0,
        "text": "Happy hover spin: dodge +30% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dodge": 0.3
          },
          "upT": 2
        }
      },
      {
        "name": "Bell Bash",
        "short": "Bell Bash",
        "pow": 86,
        "text": "Hard titanium collar tackle, 88% accuracy: 20% chance to stun 1 turn.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.88,
          "stun": 0.2,
          "stunT": 1
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "day"
      ],
      "timeBoost": 1.8,
      "spawnWeather": [
        "clear"
      ],
      "weatherBoost": 1.5,
      "w": 10,
      "why": "Happy sunny-day park flyer.",
      "minLvl": 1
    }
  },
  {
    "num": 74,
    "slug": "torque-mole",
    "name": "Tormole",
    "type": "Brushless",
    "icon": "\u{1F300}",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": false,
    "evo": "Evolves into Tordrill",
    "creature": "digging mole",
    "desc": "A chunky underground mole using dual spinning brass prop-nuts like twin drills.",
    "stats": {
      "hp": 82,
      "dmg": 20,
      "def": 17,
      "spd": 15
    },
    "partsColor": {
      "p": "#594D39",
      "a": "#B79B67"
    },
    "moves": [
      {
        "name": "Nut Drill",
        "short": "Nut Drill",
        "pow": 52,
        "text": "Spinning M2-nut jab, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "Low-End Torque",
        "short": "Low-End",
        "pow": 82,
        "text": "Slow unstoppable upward punch, 88% accuracy; ignores 20% DEF.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88,
          "pierce": 0.2
        }
      },
      {
        "name": "Subsoil Hover",
        "short": "Subsoil Hover",
        "pow": 0,
        "text": "Kicks up dust cloud: enemy accuracy -25% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "down": {
            "acc": 0.25
          },
          "downT": 2
        }
      },
      {
        "name": "Full-Pitch Burrow",
        "short": "Full-Pitch",
        "pow": 88,
        "text": "Erupts from below, 86% accuracy.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.86
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "cloudy",
        "fog"
      ],
      "weatherBoost": 1.7,
      "w": 10,
      "why": "Pops out of soft dirt any overcast hour.",
      "minLvl": 1
    }
  },
  {
    "num": 75,
    "slug": "propwash-duck",
    "name": "Propwaddle",
    "type": "Brushless",
    "icon": "\u{1F300}",
    "rarity": "uncommon",
    "rarityLabel": "Uncommon",
    "starter": false,
    "evo": "Evolves into Propwaddlex",
    "creature": "mallard duck",
    "desc": "A puffy pond duck that somehow flies smoother inside its own turbulent propwash.",
    "stats": {
      "hp": 86,
      "dmg": 20,
      "def": 17,
      "spd": 18
    },
    "partsColor": {
      "p": "#0C7153",
      "a": "#D8A85F"
    },
    "moves": [
      {
        "name": "Quack Gust",
        "short": "Quack Gust",
        "pow": 54,
        "text": "Choppy wing-and-prop blast, 96% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96
        }
      },
      {
        "name": "Washout Splash",
        "short": "Washout",
        "pow": 86,
        "text": "Bouncy turbulent dive, 86% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.86
        }
      },
      {
        "name": "Duck Feather",
        "short": "Duck Feather",
        "pow": 0,
        "text": "Shakes off wobble: heals 25% and clears debuffs.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.25,
          "clear": 1
        }
      },
      {
        "name": "Vortex Quack",
        "short": "Vortex Quack",
        "pow": 92,
        "text": "Spiral downwash boom, 85% accuracy: 30% chance to lower enemy accuracy.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.85,
          "downChance": 0.3,
          "down": {
            "acc": 0.2
          },
          "downT": 2
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "rain",
        "drizzle",
        "wind"
      ],
      "weatherBoost": 2.2,
      "w": 5.2,
      "why": "Loves breezy ponds and rain.",
      "minLvl": 1
    }
  },
  {
    "num": 76,
    "slug": "airmode-squirrel",
    "name": "Squire",
    "type": "Brushless",
    "icon": "\u{1F300}",
    "rarity": "uncommon",
    "rarityLabel": "Uncommon",
    "starter": false,
    "evo": "Evolves into Squirex",
    "creature": "flying squirrel",
    "desc": "An acrobatic flying squirrel that floats upside-down at zero throttle between oak trees.",
    "stats": {
      "hp": 82,
      "dmg": 22,
      "def": 14,
      "spd": 26
    },
    "partsColor": {
      "p": "#54B5DF",
      "a": "#177BBE"
    },
    "moves": [
      {
        "name": "Acorn Drop",
        "short": "Acorn Drop",
        "pow": 54,
        "text": "Inverted dive drop, 96% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96
        }
      },
      {
        "name": "Inverted Hang",
        "short": "Inverted Hang",
        "pow": 86,
        "text": "Zero-throttle stall strike, 88% accuracy; dodge +20% for 2 turns.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88,
          "up": {
            "dodge": 0.2
          },
          "upT": 2
        }
      },
      {
        "name": "Acro Glide",
        "short": "Acro Glide",
        "pow": 0,
        "text": "Catches an updraft: dodge +35% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dodge": 0.35
          },
          "upT": 2
        }
      },
      {
        "name": "Bushy Barrel Roll",
        "short": "Bushy",
        "pow": 94,
        "text": "Dizzy inverted spin slam, 85% accuracy.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.85
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dawn",
        "dusk"
      ],
      "timeBoost": 2,
      "spawnWeather": [
        "wind"
      ],
      "weatherBoost": 2.2,
      "w": 5.2,
      "why": "Glides on dusk breezes.",
      "minLvl": 1
    }
  },
  {
    "num": 77,
    "slug": "triblade-toucan",
    "name": "Tooki",
    "type": "Brushless",
    "icon": "\u{1F300}",
    "rarity": "rare",
    "rarityLabel": "Rare",
    "starter": false,
    "evo": "Evolves into Tookannon",
    "creature": "tropical toucan",
    "desc": "A colorful jungle toucan whose oversized beak spins into a rainbow tri-blade propeller.",
    "stats": {
      "hp": 92,
      "dmg": 25,
      "def": 16,
      "spd": 24
    },
    "partsColor": {
      "p": "#104D56",
      "a": "#58A97F"
    },
    "moves": [
      {
        "name": "Beak Slice",
        "short": "Beak Slice",
        "pow": 58,
        "text": "Crisp prop-tip slash, 96% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96
        }
      },
      {
        "name": "Triblade Twister",
        "short": "Triblade",
        "pow": 94,
        "text": "Three-blade tropical gale, 86% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.86
        }
      },
      {
        "name": "Blade Pitch",
        "short": "Blade Pitch",
        "pow": 0,
        "text": "Tunes prop pitch: DMG +30% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dmg": 0.3
          },
          "upT": 2
        }
      },
      {
        "name": "Rainbow Rotor",
        "short": "Rainbow Rotor",
        "pow": 100,
        "text": "Hits 2 to 3 times with dazzling wind arcs, 88% accuracy.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.88
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "day"
      ],
      "timeBoost": 1.9,
      "spawnWeather": [
        "clear"
      ],
      "weatherBoost": 1.6,
      "w": 2.3,
      "why": "Bright daylight canopy flyer.",
      "minLvl": 1
    }
  },
  {
    "num": 78,
    "slug": "magneto-ram",
    "name": "Magneram",
    "type": "Brushless",
    "icon": "\u{1F300}",
    "rarity": "rare",
    "rarityLabel": "Rare",
    "starter": false,
    "evo": "Evolves into Magnehorn",
    "creature": "bighorn ram",
    "desc": "A stubborn mountain ram with curved N52-neodymium horns that pull sparks from thin air.",
    "stats": {
      "hp": 96,
      "dmg": 24,
      "def": 21,
      "spd": 19
    },
    "partsColor": {
      "p": "#36506A",
      "a": "#7CADCB"
    },
    "moves": [
      {
        "name": "Magnet Tap",
        "short": "Magnet Tap",
        "pow": 58,
        "text": "Attracting horn bonk, 96% accuracy; never misses.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1
        }
      },
      {
        "name": "N52 Headbutt",
        "short": "N52 Headbutt",
        "pow": 96,
        "text": "Heavy neodymium slam, 86% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.86
        }
      },
      {
        "name": "Flux Cage",
        "short": "Flux Cage",
        "pow": 0,
        "text": "Magnetic shell: DEF +40% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "def": 0.4
          },
          "upT": 2
        }
      },
      {
        "name": "Pole Reversal",
        "short": "Pole Reversal",
        "pow": 100,
        "text": "Shocking magnetic repulsion blast, 84% accuracy: 25% chance to stun 1 turn.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.84,
          "stun": 0.25,
          "stunT": 1
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "wind",
        "cloudy"
      ],
      "weatherBoost": 2.1,
      "w": 2.3,
      "why": "Butts heads on windy ridges.",
      "minLvl": 1
    }
  },
  {
    "num": 79,
    "slug": "thrust-wyvern",
    "name": "Airdrag",
    "type": "Brushless",
    "icon": "\u{1F300}",
    "rarity": "epic",
    "rarityLabel": "Epic",
    "starter": false,
    "evo": "Evolves into Airdragoon",
    "creature": "sky wyvern",
    "desc": "A streamlined emerald wyvern built around four roaring ducted turbines for pure thrust-to-weight.",
    "stats": {
      "hp": 106,
      "dmg": 27,
      "def": 18,
      "spd": 26
    },
    "partsColor": {
      "p": "#A6D07B",
      "a": "#147746"
    },
    "moves": [
      {
        "name": "Turbine Jet",
        "short": "Turbine Jet",
        "pow": 62,
        "text": "Searing prop-stream hit, 96% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96
        }
      },
      {
        "name": "Afterburner Dive",
        "short": "Afterburner",
        "pow": 104,
        "text": "Screaming high-KV dive, 84% accuracy; 10% recoil.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.84,
          "recoil": 0.1
        }
      },
      {
        "name": "10:1 Thrust",
        "short": "10:1 Thrust",
        "pow": 0,
        "text": "Full power-to-weight surge: DMG +35% and dodge +15% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dmg": 0.35,
            "dodge": 0.15
          },
          "upT": 2
        }
      },
      {
        "name": "Mach Hurricane",
        "short": "Mach",
        "pow": 110,
        "text": "Cataclysmic four-duct gale, 84% accuracy: enemy DMG -25% for 3 turns.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.84,
          "down": {
            "dmg": 0.25
          },
          "downT": 3
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "wind",
        "clear"
      ],
      "weatherBoost": 2.4,
      "spawnTimes": [
        "day",
        "dusk"
      ],
      "timeBoost": 1.6,
      "w": 0.75,
      "why": "Races high-altitude tailwinds.",
      "minLvl": 4
    }
  },
  {
    "num": 80,
    "slug": "desync-chimera",
    "name": "Dymera",
    "type": "Brushless",
    "icon": "\u{1F300}",
    "rarity": "epic",
    "rarityLabel": "Epic",
    "starter": false,
    "evo": "Evolves into Dymerax",
    "creature": "chimera beast",
    "desc": "A wild mythic beast whose three mismatched motors roar out of sync into unpredictable chaos.",
    "stats": {
      "hp": 108,
      "dmg": 28,
      "def": 17,
      "spd": 25
    },
    "partsColor": {
      "p": "#38407F",
      "a": "#66C9C2"
    },
    "moves": [
      {
        "name": "Odd-Pole Strike",
        "short": "Odd-Pole",
        "pow": 60,
        "text": "Wild off-beat claw hit, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "Chaos Throttle",
        "short": "Chaos",
        "pow": 102,
        "text": "Unpredictable twin-bell slam, 82% accuracy; high critical chance.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.82,
          "crit": 0.3
        }
      },
      {
        "name": "Over-Timing",
        "short": "Over-Timing",
        "pow": 0,
        "text": "Pushes motor timing: DMG +30% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dmg": 0.3
          },
          "upT": 2
        }
      },
      {
        "name": "Quad Desync Roar",
        "short": "Quad",
        "pow": 108,
        "text": "Ear-splitting rotor storm, 82% accuracy: 30% chance to stun 1 turn.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.82,
          "stun": 0.3,
          "stunT": 1
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "night",
        "dusk"
      ],
      "timeBoost": 2,
      "spawnWeather": [
        "thunderstorm",
        "wind"
      ],
      "weatherBoost": 2.2,
      "w": 0.75,
      "why": "Chaotic storm-night beast.",
      "minLvl": 4
    }
  },
  {
    "num": 81,
    "slug": "skid-roach",
    "name": "Skroach",
    "type": "Carbon",
    "icon": "\u{1F6E1}\uFE0F",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": false,
    "evo": "Evolves into Skroachor",
    "creature": "armored beetle-roach",
    "desc": "An unbreakable dark-carbon critter wearing neon TPU landing skids that survives any concrete drop.",
    "stats": {
      "hp": 80,
      "dmg": 17,
      "def": 20,
      "spd": 15
    },
    "partsColor": {
      "p": "#3A3F49",
      "a": "#F77A15"
    },
    "moves": [
      {
        "name": "Skid Slide",
        "short": "Skid Slide",
        "pow": 50,
        "text": "Low concrete-scraping tackle, 96% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96
        }
      },
      {
        "name": "Unbreakable Bonk",
        "short": "Unbreakable",
        "pow": 80,
        "text": "Full-frame crash hit, 88% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88
        }
      },
      {
        "name": "TPU Skids",
        "short": "TPU Skids",
        "pow": 0,
        "text": "Absorbs impacts: DEF +35% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "def": 0.35
          },
          "upT": 2
        }
      },
      {
        "name": "Concrete Bounce",
        "short": "Concrete",
        "pow": 85,
        "text": "Ricochets hard off pavement, 88% accuracy.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.88
        }
      }
    ],
    "spawn": {
      "w": 10,
      "why": "Indestructible anywhere, anytime.",
      "minLvl": 1
    }
  },
  {
    "num": 82,
    "slug": "canopy-hedgehog",
    "name": "Canopog",
    "type": "Carbon",
    "icon": "\u{1F6E1}\uFE0F",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": false,
    "evo": "Evolves into Canopogre",
    "creature": "hedgehog",
    "desc": "A round matte-carbon hedgehog whose spiky quills protect flight controllers from tree branches.",
    "stats": {
      "hp": 82,
      "dmg": 18,
      "def": 19,
      "spd": 16
    },
    "partsColor": {
      "p": "#3C4853",
      "a": "#F6D891"
    },
    "moves": [
      {
        "name": "Quill Jab",
        "short": "Quill Jab",
        "pow": 52,
        "text": "Sharp carbon-fiber poke, 96% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96
        }
      },
      {
        "name": "Canopy Tuck Roll",
        "short": "Canopy",
        "pow": 82,
        "text": "Curled carbon ball roll, 88% accuracy; DEF +15% for 2 turns.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88,
          "up": {
            "def": 0.15
          },
          "upT": 2
        }
      },
      {
        "name": "Brace Frame",
        "short": "Brace Frame",
        "pow": 0,
        "text": "Tucks quills tight: incoming damage -35% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "def": 0.52
          },
          "upT": 2
        }
      },
      {
        "name": "Spike Scatter",
        "short": "Spike Scatter",
        "pow": 86,
        "text": "Hits 2 to 3 times with carbon quills, 88% accuracy.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.88
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dawn",
        "dusk"
      ],
      "timeBoost": 1.8,
      "w": 10,
      "why": "Trots along park edges at dawn and dusk.",
      "minLvl": 1
    }
  },
  {
    "num": 83,
    "slug": "tpu-pug",
    "name": "Teepug-u",
    "type": "Carbon",
    "icon": "\u{1F6E1}\uFE0F",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": false,
    "evo": "Evolves into Teepug-X",
    "creature": "squishy pug puppy",
    "desc": "A wrinkly pug wearing a bouncy neon-orange 3D-printed TPU bumper around its whole snout.",
    "stats": {
      "hp": 84,
      "dmg": 18,
      "def": 21,
      "spd": 14
    },
    "partsColor": {
      "p": "#45464D",
      "a": "#D98839"
    },
    "moves": [
      {
        "name": "Bumper Boop",
        "short": "Bumper Boop",
        "pow": 50,
        "text": "Squishy nose bounce, 98% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.98
        }
      },
      {
        "name": "Wall Bounce",
        "short": "Wall Bounce",
        "pow": 80,
        "text": "Plows into a wall and rebounds, 90% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.9
        }
      },
      {
        "name": "95A Cushion",
        "short": "95A Cushion",
        "pow": 0,
        "text": "Squishy TPU armor: incoming damage -40% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "def": 0.6
          },
          "upT": 2
        }
      },
      {
        "name": "Pug Plow",
        "short": "Pug Plow",
        "pow": 86,
        "text": "Bouncy full-weight slam, 88% accuracy: 20% chance to stun 1 turn.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.88,
          "stun": 0.2,
          "stunT": 1
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "day"
      ],
      "timeBoost": 1.7,
      "w": 10,
      "why": "Bounces into walls all afternoon.",
      "minLvl": 1
    }
  },
  {
    "num": 84,
    "slug": "ziptie-iguana",
    "name": "Ziguana",
    "type": "Carbon",
    "icon": "\u{1F6E1}\uFE0F",
    "rarity": "uncommon",
    "rarityLabel": "Uncommon",
    "starter": false,
    "evo": "Evolves into Ziguanor",
    "creature": "green iguana",
    "desc": "A resourceful bando iguana holding its cracked carbon arms together with bright neon zip-ties.",
    "stats": {
      "hp": 86,
      "dmg": 20,
      "def": 20,
      "spd": 19
    },
    "partsColor": {
      "p": "#45534F",
      "a": "#A6D729"
    },
    "moves": [
      {
        "name": "Strap Lash",
        "short": "Strap Lash",
        "pow": 54,
        "text": "Snappy zip-tie tail whip, 96% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96
        }
      },
      {
        "name": "Field Fix Slam",
        "short": "Field",
        "pow": 86,
        "text": "Patched-up heavy bash, 88% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88
        }
      },
      {
        "name": "Zip-Tie Splint",
        "short": "Zip-Tie",
        "pow": 0,
        "text": "Cinched tight: heals 25% and DEF +25% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.25,
          "up": {
            "def": 0.25
          },
          "upT": 2
        }
      },
      {
        "name": "Snip Edge",
        "short": "Snip Edge",
        "pow": 92,
        "text": "Sharp trimmed zip-tie slash, 86% accuracy: ignores 25% DEF.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.86,
          "pierce": 0.25
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "day"
      ],
      "timeBoost": 1.8,
      "spawnWeather": [
        "clear"
      ],
      "weatherBoost": 1.6,
      "w": 5.2,
      "why": "Suns on warm concrete.",
      "minLvl": 1
    }
  },
  {
    "num": 85,
    "slug": "chamfer-tortoise",
    "name": "Chamfertoise",
    "type": "Carbon",
    "icon": "\u{1F6E1}\uFE0F",
    "rarity": "uncommon",
    "rarityLabel": "Uncommon",
    "starter": false,
    "evo": "Evolves into Chamfortress",
    "creature": "armored tortoise",
    "desc": "A heavy fortress tortoise with CNC-chamfered 6mm carbon armor plates that never delaminate.",
    "stats": {
      "hp": 94,
      "dmg": 19,
      "def": 24,
      "spd": 13
    },
    "partsColor": {
      "p": "#303C4C",
      "a": "#B77B24"
    },
    "moves": [
      {
        "name": "Bevel Bash",
        "short": "Bevel Bash",
        "pow": 54,
        "text": "Chamfered-edge bump, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "6mm Shell Drop",
        "short": "6mm Shell Dr\u2026",
        "pow": 88,
        "text": "Heavy unibody drop, 86% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.86
        }
      },
      {
        "name": "CA Glue Edge",
        "short": "CA Glue Edge",
        "pow": 0,
        "text": "Seals carbon edges: DEF +45% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "def": 0.45
          },
          "upT": 2
        }
      },
      {
        "name": "Titanium Rivet",
        "short": "Titanium",
        "pow": 92,
        "text": "Hard bolt-first smash, 86% accuracy: ignores 30% DEF.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.86,
          "pierce": 0.3
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "cloudy",
        "clear"
      ],
      "weatherBoost": 1.5,
      "w": 5.2,
      "why": "Plods steadily through lots.",
      "minLvl": 1
    }
  },
  {
    "num": 86,
    "slug": "standoff-porcupine",
    "name": "Sticupine",
    "type": "Carbon",
    "icon": "\u{1F6E1}\uFE0F",
    "rarity": "uncommon",
    "rarityLabel": "Uncommon",
    "starter": false,
    "evo": "Evolves into Sticupinex",
    "creature": "porcupine",
    "desc": "A bristling porcupine covered in shiny purple and gold anodized aluminum frame standoffs.",
    "stats": {
      "hp": 88,
      "dmg": 22,
      "def": 22,
      "spd": 17
    },
    "partsColor": {
      "p": "#353052",
      "a": "#A77DA5"
    },
    "moves": [
      {
        "name": "Knurl Poke",
        "short": "Knurl Poke",
        "pow": 55,
        "text": "Grip-textured standoff jab, 96% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96
        }
      },
      {
        "name": "Stack Smash",
        "short": "Stack Smash",
        "pow": 88,
        "text": "Reinforced-frame tackle, 86% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.86
        }
      },
      {
        "name": "Brace Standoffs",
        "short": "Brace",
        "pow": 0,
        "text": "Locks frame rigid: Reflects 25% contact damage and DEF +35% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "def": 0.25
          },
          "upT": 1
        }
      },
      {
        "name": "Anodized Volley",
        "short": "Anodized",
        "pow": 94,
        "text": "Launches spinning standoff darts, 85% accuracy: ignores 25% DEF.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.85,
          "pierce": 0.25
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dusk",
        "night"
      ],
      "timeBoost": 1.9,
      "w": 5.2,
      "why": "Forages quietly after sundown.",
      "minLvl": 1
    }
  },
  {
    "num": 87,
    "slug": "unibody-wolverine",
    "name": "Wolveryn",
    "type": "Carbon",
    "icon": "\u{1F6E1}\uFE0F",
    "rarity": "rare",
    "rarityLabel": "Rare",
    "starter": false,
    "evo": "Evolves into Wolverage",
    "creature": "wolverine",
    "desc": "A relentless scrapper carved from a single 5mm slab of aerospace carbon with razor claws.",
    "stats": {
      "hp": 96,
      "dmg": 26,
      "def": 20,
      "spd": 22
    },
    "partsColor": {
      "p": "#4F3B2B",
      "a": "#D79129"
    },
    "moves": [
      {
        "name": "Carbon Claw",
        "short": "Carbon Claw",
        "pow": 60,
        "text": "5mm unibody slash, 96% accuracy; high critical chance.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96,
          "crit": 0.3
        }
      },
      {
        "name": "Deadcat Shred",
        "short": "Deadcat Shred",
        "pow": 96,
        "text": "Wide-arm tearing rush, 86% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.86
        }
      },
      {
        "name": "Aerospace Grit",
        "short": "Aerospace",
        "pow": 0,
        "text": "Shrugs off hits: heals 25% and clears debuffs.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.25,
          "clear": 1
        }
      },
      {
        "name": "Unibody Rend",
        "short": "Unibody Rend",
        "pow": 102,
        "text": "Armor-splitting X-frame strike, 85% accuracy: ignores 35% DEF.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.85,
          "pierce": 0.35
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "night",
        "dusk"
      ],
      "timeBoost": 2,
      "spawnWeather": [
        "snow",
        "wind"
      ],
      "weatherBoost": 2,
      "w": 2.3,
      "why": "Fierce cold-weather scrapper.",
      "minLvl": 1
    }
  },
  {
    "num": 88,
    "slug": "gantry-gargoyle",
    "name": "Gargoytry",
    "type": "Carbon",
    "icon": "\u{1F6E1}\uFE0F",
    "rarity": "rare",
    "rarityLabel": "Rare",
    "starter": false,
    "evo": "Evolves into Gargoytron",
    "creature": "stone gargoyle",
    "desc": "A brooding bando gargoyle woven from steel rebar and dark carbon plates, guarding abandoned roofs.",
    "stats": {
      "hp": 98,
      "dmg": 23,
      "def": 23,
      "spd": 18
    },
    "partsColor": {
      "p": "#35373E",
      "a": "#3ECCC1"
    },
    "moves": [
      {
        "name": "Girder Swipe",
        "short": "Girder Swipe",
        "pow": 58,
        "text": "Heavy steel-and-carbon swipe, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "Rooftop Dive",
        "short": "Rooftop Dive",
        "pow": 94,
        "text": "Plummets from high gantry beams, 86% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.86
        }
      },
      {
        "name": "Concrete Perch",
        "short": "Concrete",
        "pow": 0,
        "text": "Turns stony hard: heals 25% and DEF +35% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.25,
          "up": {
            "def": 0.35
          },
          "upT": 2
        }
      },
      {
        "name": "Rebar Slam",
        "short": "Rebar Slam",
        "pow": 102,
        "text": "Crashes through concrete rubble, 84% accuracy: 25% chance to stun 1 turn.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.84,
          "stun": 0.25,
          "stunT": 1
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "night"
      ],
      "timeBoost": 2.3,
      "spawnWeather": [
        "fog",
        "cloudy"
      ],
      "weatherBoost": 2,
      "w": 2.3,
      "why": "Perches on dark bando roofs.",
      "minLvl": 1
    }
  },
  {
    "num": 89,
    "slug": "bando-behemoth",
    "name": "Bandimoth",
    "type": "Carbon",
    "icon": "\u{1F6E1}\uFE0F",
    "rarity": "epic",
    "rarityLabel": "Epic",
    "starter": false,
    "evo": "Evolves into Bandimothal",
    "creature": "armored war elephant",
    "desc": "A colossal carbon-armored elephant that plows straight through concrete parking garages unscathed.",
    "stats": {
      "hp": 118,
      "dmg": 25,
      "def": 26,
      "spd": 13
    },
    "partsColor": {
      "p": "#4A4032",
      "a": "#B58D5C"
    },
    "moves": [
      {
        "name": "Tusk Ram",
        "short": "Tusk Ram",
        "pow": 62,
        "text": "Reinforced ivory-and-carbon ram, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "Pillar Breaker",
        "short": "Pillar",
        "pow": 104,
        "text": "Unstoppable garage-pillar charge, 84% accuracy; ignores 25% DEF.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.84,
          "pierce": 0.25
        }
      },
      {
        "name": "8mm Monolith",
        "short": "8mm Monolith",
        "pow": 0,
        "text": "Locks 8mm carbon armor: DEF +50% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "def": 0.5
          },
          "upT": 2
        }
      },
      {
        "name": "Seismic Crash",
        "short": "Seismic Crash",
        "pow": 110,
        "text": "Ground-shaking concrete drop, 82% accuracy: 30% chance to stun 1 turn.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.82,
          "stun": 0.3,
          "stunT": 1
        }
      }
    ],
    "spawn": {
      "spawnWeather": [
        "cloudy",
        "heavy_rain",
        "wind"
      ],
      "weatherBoost": 2.3,
      "w": 0.75,
      "why": "Heavy armored stomper of stormy bandos.",
      "minLvl": 4
    }
  },
  {
    "num": 90,
    "slug": "snowgrain-mouse",
    "name": "Snouse",
    "type": "Analog",
    "icon": "\u{1F4E1}",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": false,
    "evo": "Evolves into Snousewire",
    "creature": "field mouse",
    "desc": "A twitchy little white-and-violet mouse whose curly tail acts as a 5.8GHz linear whip antenna.",
    "stats": {
      "hp": 72,
      "dmg": 18,
      "def": 12,
      "spd": 25
    },
    "partsColor": {
      "p": "#67D0E9",
      "a": "#694CA2"
    },
    "moves": [
      {
        "name": "Whip Squeak",
        "short": "Whip Squeak",
        "pow": 50,
        "text": "Tiny antenna flick; always strikes first.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95,
          "first": 1
        }
      },
      {
        "name": "Snow Scatter",
        "short": "Snow Scatter",
        "pow": 78,
        "text": "Analog snow-burst dash, 90% accuracy: enemy accuracy -15% for 2 turns.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.9,
          "down": {
            "acc": 0.15
          },
          "downT": 2
        }
      },
      {
        "name": "25mW Hide",
        "short": "25mW Hide",
        "pow": 0,
        "text": "Drops to pit mode: dodge +30% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dodge": 0.3
          },
          "upT": 2
        }
      },
      {
        "name": "Static Scurry",
        "short": "Static Scurry",
        "pow": 84,
        "text": "Rapid zipping bite, 90% accuracy.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.9
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dusk",
        "night"
      ],
      "timeBoost": 1.9,
      "w": 10,
      "why": "Scurries along fences after dusk.",
      "minLvl": 1
    }
  },
  {
    "num": 91,
    "slug": "osd-possum",
    "name": "Pohessdi",
    "type": "Analog",
    "icon": "\u{1F4E1}",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": false,
    "evo": "Evolves into Pohessdor",
    "creature": "opossum",
    "desc": "A goofy backyard opossum that plays dead in failsafe until your goggles lose lock.",
    "stats": {
      "hp": 78,
      "dmg": 18,
      "def": 14,
      "spd": 21
    },
    "partsColor": {
      "p": "#44297F",
      "a": "#A66DBD"
    },
    "moves": [
      {
        "name": "Static Hiss",
        "short": "Static Hiss",
        "pow": 50,
        "text": "Scratchy analog hiss, 96% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96
        }
      },
      {
        "name": "Band-Scan Bonk",
        "short": "Band-Scan",
        "pow": 80,
        "text": "Swings off its tail, 88% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88
        }
      },
      {
        "name": "Play Failsafe",
        "short": "Play Failsafe",
        "pow": 0,
        "text": "Fakes signal loss: dodge +35% and heals 20% HP.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.2,
          "up": {
            "dodge": 0.35
          },
          "upT": 3
        }
      },
      {
        "name": "CRT Roll",
        "short": "CRT Roll",
        "pow": 86,
        "text": "Horizontal-hold scramble, 88% accuracy: enemy accuracy -25% for 2 turns.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.88,
          "down": {
            "acc": 0.25
          },
          "downT": 2
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "night"
      ],
      "timeBoost": 2.2,
      "w": 10,
      "why": "Nocturnal backyard hangs.",
      "minLvl": 1
    }
  },
  {
    "num": 92,
    "slug": "vtx-firefly",
    "name": "Firefryd",
    "type": "Analog",
    "icon": "\u{1F4E1}",
    "rarity": "common",
    "rarityLabel": "Common",
    "starter": false,
    "evo": "Evolves into Firefryder",
    "creature": "glowing firefly",
    "desc": "A bright twilight firefly whose glowing abdomen pulses through all 48 Raceband channels.",
    "stats": {
      "hp": 74,
      "dmg": 19,
      "def": 13,
      "spd": 23
    },
    "partsColor": {
      "p": "#89286E",
      "a": "#F6DE6E"
    },
    "moves": [
      {
        "name": "Channel Blink",
        "short": "Channel Blink",
        "pow": 50,
        "text": "Flashing Raceband pulse, 98% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.98
        }
      },
      {
        "name": "200mW Flash",
        "short": "200mW Flash",
        "pow": 80,
        "text": "Bright RF flare dive, 88% accuracy: 20% chance to lower enemy accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88,
          "downChance": 0.2,
          "down": {
            "acc": 0.2
          },
          "downT": 2
        }
      },
      {
        "name": "SmartAudio",
        "short": "SmartAudio",
        "pow": 0,
        "text": "Tunes clean channel: DMG +25% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dmg": 0.25
          },
          "upT": 2
        }
      },
      {
        "name": "Raceband 8",
        "short": "Raceband 8",
        "pow": 86,
        "text": "Blinding channel-8 beam, 88% accuracy.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.88
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dusk",
        "night"
      ],
      "timeBoost": 2.5,
      "w": 10,
      "why": "Blinks 5.8G channel codes at dusk.",
      "minLvl": 1
    }
  },
  {
    "num": 93,
    "slug": "antenna-mantis",
    "name": "Antenntis",
    "type": "Analog",
    "icon": "\u{1F4E1}",
    "rarity": "uncommon",
    "rarityLabel": "Uncommon",
    "starter": false,
    "evo": "Evolves into Antennarch",
    "creature": "orchid mantis",
    "desc": "An elegant lilac orchid mantis crowned with dual circular-polarized pagoda antennas.",
    "stats": {
      "hp": 84,
      "dmg": 23,
      "def": 15,
      "spd": 23
    },
    "partsColor": {
      "p": "#CD62A8",
      "a": "#7A4A81"
    },
    "moves": [
      {
        "name": "Pagoda Slice",
        "short": "Pagoda Slice",
        "pow": 55,
        "text": "Circular-polarized slash, 96% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96
        }
      },
      {
        "name": "RHCP Cut",
        "short": "RHCP Cut",
        "pow": 88,
        "text": "Crisp right-hand spin strike, 88% accuracy; high critical chance.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88,
          "crit": 0.3
        }
      },
      {
        "name": "Polarized Guard",
        "short": "Polarized",
        "pow": 0,
        "text": "Blocks cross-band noise: DEF +30% and dodge +20% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "def": 0.3,
            "dodge": 0.2
          },
          "upT": 2
        }
      },
      {
        "name": "5.8G Cross-Cut",
        "short": "5.8G",
        "pow": 94,
        "text": "Interference-free double slash, 86% accuracy.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.86
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dawn",
        "day"
      ],
      "timeBoost": 1.8,
      "spawnWeather": [
        "clear",
        "wind"
      ],
      "weatherBoost": 1.7,
      "w": 5.2,
      "why": "Hunts cleanly in bright breezes.",
      "minLvl": 1
    }
  },
  {
    "num": 94,
    "slug": "multipath-lemur",
    "name": "Lemmi",
    "type": "Analog",
    "icon": "\u{1F4E1}",
    "rarity": "uncommon",
    "rarityLabel": "Uncommon",
    "starter": false,
    "evo": "Evolves into Lemmipath",
    "creature": "ring-tailed lemur",
    "desc": "A bouncy violet-ring-tailed lemur whose giant lollipop antennas catch echoes around concrete walls.",
    "stats": {
      "hp": 84,
      "dmg": 21,
      "def": 15,
      "spd": 24
    },
    "partsColor": {
      "p": "#402C4A",
      "a": "#84597D"
    },
    "moves": [
      {
        "name": "Echo Bounce",
        "short": "Echo Bounce",
        "pow": 54,
        "text": "Bounces signals off walls, 96% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96
        }
      },
      {
        "name": "Lollipop Whip",
        "short": "Lollipop Whip",
        "pow": 86,
        "text": "Twin-antenna tail spin, 88% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88
        }
      },
      {
        "name": "Ghost Echoes",
        "short": "Ghost Echoes",
        "pow": 0,
        "text": "Creates signal doubles: dodge +35% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dodge": 0.35
          },
          "upT": 2
        }
      },
      {
        "name": "Multipath Blur",
        "short": "Multipath",
        "pow": 92,
        "text": "Confusing ghost strike, 86% accuracy: next enemy attack has a 50% miss chance.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.86,
          "down": {
            "acc": 0.5
          },
          "downT": 1
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dusk",
        "night"
      ],
      "timeBoost": 2.1,
      "w": 5.2,
      "why": "Leaps between shadows.",
      "minLvl": 1
    }
  },
  {
    "num": 95,
    "slug": "failsafe-jackal",
    "name": "Frackal",
    "type": "Analog",
    "icon": "\u{1F4E1}",
    "rarity": "rare",
    "rarityLabel": "Rare",
    "starter": false,
    "evo": "Evolves into Frackalon",
    "creature": "desert jackal",
    "desc": "A razor-sharp desert jackal whose eerie RSSI howl warns pilots milliseconds before signal drop.",
    "stats": {
      "hp": 92,
      "dmg": 25,
      "def": 15,
      "spd": 26
    },
    "partsColor": {
      "p": "#36274E",
      "a": "#D996E9"
    },
    "moves": [
      {
        "name": "RSSI Bite",
        "short": "RSSI Bite",
        "pow": 58,
        "text": "Tracks weak signals fast, 96% accuracy; always strikes first.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96,
          "first": 1
        }
      },
      {
        "name": "Link Loss Lunge",
        "short": "Link",
        "pow": 94,
        "text": "Sudden drop-out pounce, 86% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.86
        }
      },
      {
        "name": "Beep-Beep Howl",
        "short": "Beep-Beep",
        "pow": 0,
        "text": "Lost-model siren: enemy DMG -25% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "down": {
            "dmg": 0.25
          },
          "downT": 2
        }
      },
      {
        "name": "Zero-dB Fang",
        "short": "Zero-dB Fang",
        "pow": 100,
        "text": "Cuts signal dead on hit, 84% accuracy: 25% chance to stun 1 turn.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.84,
          "stun": 0.25,
          "stunT": 1
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "night",
        "dusk"
      ],
      "timeBoost": 2.2,
      "spawnWeather": [
        "clear",
        "wind"
      ],
      "weatherBoost": 1.8,
      "w": 2.3,
      "why": "Howls across open night fields.",
      "minLvl": 1
    }
  },
  {
    "num": 96,
    "slug": "squelch-peacock",
    "name": "Mystycl",
    "type": "Analog",
    "icon": "\u{1F4E1}",
    "rarity": "rare",
    "rarityLabel": "Rare",
    "starter": false,
    "evo": "Evolves into Mystplume",
    "creature": "peacock",
    "desc": "A dazzling violet peacock whose giant tail feathers display swirling analog static snow.",
    "stats": {
      "hp": 94,
      "dmg": 23,
      "def": 17,
      "spd": 23
    },
    "partsColor": {
      "p": "#14247F",
      "a": "#5A3FB0"
    },
    "moves": [
      {
        "name": "Static Feather",
        "short": "Static",
        "pow": 58,
        "text": "Fires glowing scanline quills, 96% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96
        }
      },
      {
        "name": "Scanline Fan",
        "short": "Scanline Fan",
        "pow": 92,
        "text": "Sweeping analog dazzle, 88% accuracy: enemy accuracy -25% for 2 turns.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88,
          "down": {
            "acc": 0.25
          },
          "downT": 2
        }
      },
      {
        "name": "Clean Squelch",
        "short": "Clean Squelch",
        "pow": 0,
        "text": "Filters out noise: heals 30% and clears debuffs.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "heal": 0.3,
          "clear": 1
        }
      },
      {
        "name": "Snowstorm Plume",
        "short": "Snowstorm",
        "pow": 100,
        "text": "Overwhelming RF static burst, 85% accuracy.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.85
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dawn",
        "day"
      ],
      "timeBoost": 1.8,
      "spawnWeather": [
        "fog",
        "cloudy"
      ],
      "weatherBoost": 2,
      "w": 2.3,
      "why": "Displays static plumes in mist.",
      "minLvl": 1
    }
  },
  {
    "num": 97,
    "slug": "58g-sphinx",
    "name": "Jhinx",
    "type": "Analog",
    "icon": "\u{1F4E1}",
    "rarity": "epic",
    "rarityLabel": "Epic",
    "starter": false,
    "evo": "Evolves into Jhinxara",
    "creature": "royal sphinx",
    "desc": "An ancient gold-and-violet sphinx hovering over desert dunes on pure analog carrier waves.",
    "stats": {
      "hp": 106,
      "dmg": 26,
      "def": 20,
      "spd": 23
    },
    "partsColor": {
      "p": "#452584",
      "a": "#A08264"
    },
    "moves": [
      {
        "name": "Carrier Beam",
        "short": "Carrier Beam",
        "pow": 62,
        "text": "Steady 5.8GHz wave beam, 96% accuracy; never misses.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1
        }
      },
      {
        "name": "Helical Wrath",
        "short": "Helical Wrath",
        "pow": 102,
        "text": "High-gain directional blast, 85% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.85
        }
      },
      {
        "name": "1-Watt Crown",
        "short": "1-Watt Crown",
        "pow": 0,
        "text": "Boosts VTX output to max: DMG +35% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dmg": 0.35
          },
          "upT": 2
        }
      },
      {
        "name": "Analog Eclipse",
        "short": "Analog",
        "pow": 108,
        "text": "Scrambles enemy vision completely, 84% accuracy: 30% chance to stun 1 turn.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.84,
          "stun": 0.3,
          "stunT": 1
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dawn",
        "dusk"
      ],
      "timeBoost": 2.2,
      "spawnWeather": [
        "clear"
      ],
      "weatherBoost": 1.7,
      "w": 0.75,
      "why": "Guards twilight horizons.",
      "minLvl": 4
    }
  },
  {
    "num": 98,
    "slug": "osd-krakenling",
    "name": "Octoisdy",
    "type": "Analog",
    "icon": "\u{1F4E1}",
    "rarity": "epic",
    "rarityLabel": "Epic",
    "starter": false,
    "evo": "Evolves into Octoisdoom",
    "creature": "cosmic squid specter",
    "desc": "A spooky deep-space squid specter whose CRT-glowing eyes warp analog scanlines across the sky.",
    "stats": {
      "hp": 108,
      "dmg": 27,
      "def": 18,
      "spd": 24
    },
    "partsColor": {
      "p": "#1F1D78",
      "a": "#4D41AD"
    },
    "moves": [
      {
        "name": "Scanline Lash",
        "short": "Scanline Lash",
        "pow": 62,
        "text": "Warping CRT tentacle snap, 95% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.95
        }
      },
      {
        "name": "Roll-Bar Crush",
        "short": "Roll-Bar",
        "pow": 102,
        "text": "Desyncs enemy screen, 84% accuracy: enemy accuracy -30% for 2 turns.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.84,
          "down": {
            "acc": 0.3
          },
          "downT": 2
        }
      },
      {
        "name": "Blackout Mist",
        "short": "Blackout Mist",
        "pow": 0,
        "text": "Shrouds in signal snow: dodge +40% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dodge": 0.4
          },
          "upT": 2
        }
      },
      {
        "name": "Failsafe Abyss",
        "short": "Failsafe",
        "pow": 110,
        "text": "Drags enemy into static void, 82% accuracy: drains 35% of the damage dealt as HP.",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": true,
        "fx": {
          "acc": 0.82,
          "drain": 0.35
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "night"
      ],
      "timeBoost": 2.4,
      "spawnWeather": [
        "fog",
        "thunderstorm"
      ],
      "weatherBoost": 2.4,
      "w": 0.75,
      "why": "Cosmic analog specter of stormy nights.",
      "minLvl": 4
    }
  },
  {
    "num": 99,
    "slug": "iso",
    "name": "Iso",
    "type": "LiPo",
    "icon": "\u26A1",
    "rarity": "mythic",
    "rarityLabel": "Legendary",
    "starter": false,
    "evo": "Legendary \xB7 does not evolve",
    "creature": "super-buff gym ghost on a compact whoop (ectoplasm tail)",
    "desc": "It flexed so hard it phased through the rack, then picked the rack up anyway.",
    "stats": {
      "hp": 122,
      "dmg": 29,
      "def": 24,
      "spd": 16
    },
    "partsColor": {
      "p": "#5B21B6",
      "a": "#86EFAC"
    },
    "moves": [
      {
        "name": "Specter Curl",
        "short": "Specter Curl",
        "pow": 62,
        "text": "Haunted bicep bump, 96% accuracy.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96
        }
      },
      {
        "name": "Chain Slam",
        "short": "Chain Slam",
        "pow": 108,
        "text": "Overcharged lock-and-chain body blow, 86% accuracy: burns the enemy 8% HP per turn for 3 turns.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.86,
          "burn": 0.08,
          "burnT": 3
        }
      },
      {
        "name": "Pump Up",
        "short": "Pump Up",
        "pow": 0,
        "text": "Flex: DMG and DEF +20% for 3 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "up": {
            "dmg": 0.2,
            "def": 0.2
          },
          "upT": 3
        }
      },
      {
        "name": "Poltergains",
        "short": "Poltergains",
        "pow": 112,
        "text": "Spectral suplex, 90% accuracy: heals 15% HP (it gained from the lift).",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.9,
          "heal": 0.15
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "dusk",
        "night"
      ],
      "timeBoost": 1.5,
      "spawnWeather": [
        "fog",
        "cloudy"
      ],
      "onlyWeather": true,
      "weatherBoost": 1,
      "w": 0.2,
      "why": "Legendary gym ghost. Only in fog or overcast skies, stronger at dusk and night. Very rare, Pilot Lv.20+.",
      "minLvl": 20
    }
  },
  {
    "num": 100,
    "slug": "invertix",
    "name": "Invertix",
    "type": "Brushless",
    "icon": "\u{1F300}",
    "rarity": "mythic",
    "rarityLabel": "Legendary",
    "starter": false,
    "evo": "Legendary \xB7 does not evolve",
    "creature": "upside-down roosting bat on a flat whoop (3D-mode)",
    "desc": "It never rights itself. Mid-stick is just the pause between one inverted send and the next.",
    "stats": {
      "hp": 110,
      "dmg": 27,
      "def": 18,
      "spd": 32
    },
    "partsColor": {
      "p": "#2E1F5E",
      "a": "#22D3EE"
    },
    "moves": [
      {
        "name": "Tic-Toc",
        "short": "Tic-Toc",
        "pow": 60,
        "text": "Rocking inverted slams, 96% accuracy; always strikes first.",
        "sig": false,
        "slot": "basic",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.96,
          "first": 1
        }
      },
      {
        "name": "Negative Throttle",
        "short": "Neg Throttle",
        "pow": 110,
        "text": "Full reverse-thrust hang smash, 88% accuracy.",
        "sig": false,
        "slot": "charged",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.88
        }
      },
      {
        "name": "Deadband Feint",
        "short": "Deadband",
        "pow": 0,
        "text": "Mid-stick vanish: enemy accuracy -30% for 2 turns.",
        "sig": false,
        "slot": "special1",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 1,
          "down": {
            "acc": 0.3
          },
          "downT": 2
        }
      },
      {
        "name": "Anaglyph Funnel",
        "short": "Anaglyph",
        "pow": 110,
        "text": "Red/cyan stereo funnel strike, 90% accuracy: 30% chance the enemy loses depth (accuracy -25% for 2 turns).",
        "sig": true,
        "slot": "special2",
        "lockedUntilEvo": false,
        "fx": {
          "acc": 0.9,
          "downChance": 0.3,
          "down": {
            "acc": 0.25
          },
          "downT": 2
        }
      }
    ],
    "spawn": {
      "spawnTimes": [
        "night"
      ],
      "onlyTimes": true,
      "timeBoost": 1,
      "spawnWeather": [
        "wind",
        "clear"
      ],
      "weatherBoost": 1.5,
      "w": 0.2,
      "why": "Legendary 3D-mode night send. Night only, very rare, Pilot Lv.20+.",
      "minLvl": 20
    }
  }
];
