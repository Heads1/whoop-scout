(function() {
  const LIST = [
    {
      "id": "p001",
      "name": "Kiz",
      "pastel": [
        "sky blue",
        "#BAE6FD"
      ],
      "bust": "img/pilots/p001-bust.webp",
      "full": "img/pilots/p001-full.webp"
    },
    {
      "id": "p002",
      "name": "73FPV",
      "pastel": [
        "mint green",
        "#BBF7D0"
      ],
      "bust": "img/pilots/p002-bust.webp",
      "full": "img/pilots/p002-full.webp"
    },
    {
      "id": "p003",
      "name": "8BiT_",
      "pastel": [
        "mint green",
        "#BBF7D0"
      ],
      "bust": "img/pilots/p003-bust.webp",
      "full": "img/pilots/p003-full.webp"
    },
    {
      "id": "p004",
      "name": "alantoo",
      "pastel": [
        "soft lavender",
        "#DDD6FE"
      ],
      "bust": "img/pilots/p004-bust.webp",
      "full": "img/pilots/p004-full.webp"
    },
    {
      "id": "p005",
      "name": "andAgainFPV",
      "pastel": [
        "warm peach",
        "#FED7AA"
      ],
      "bust": "img/pilots/p005-bust.webp",
      "full": "img/pilots/p005-full.webp"
    },
    {
      "id": "p006",
      "name": "apache smoke",
      "pastel": [
        "blush pink",
        "#FBCFE8"
      ],
      "bust": "img/pilots/p006-bust.webp",
      "full": "img/pilots/p006-full.webp"
    },
    {
      "id": "p007",
      "name": "Asshole",
      "pastel": [
        "butter yellow",
        "#FDE68A"
      ],
      "bust": "img/pilots/p007-bust.webp",
      "full": "img/pilots/p007-full.webp"
    },
    {
      "id": "p008",
      "name": "Astr0x",
      "pastel": [
        "periwinkle",
        "#C7D2FE"
      ],
      "bust": "img/pilots/p008-bust.webp",
      "full": "img/pilots/p008-full.webp"
    },
    {
      "id": "p009",
      "name": "Aythix",
      "pastel": [
        "seafoam",
        "#99F6E4"
      ],
      "bust": "img/pilots/p009-bust.webp",
      "full": "img/pilots/p009-full.webp"
    },
    {
      "id": "p010",
      "name": "B-rai Pickles",
      "pastel": [
        "coral rose",
        "#FECDD3"
      ],
      "bust": "img/pilots/p010-bust.webp",
      "full": "img/pilots/p010-full.webp"
    },
    {
      "id": "p011",
      "name": "bad4life",
      "pastel": [
        "lilac",
        "#E9D5FF"
      ],
      "bust": "img/pilots/p011-bust.webp",
      "full": "img/pilots/p011-full.webp"
    },
    {
      "id": "p012",
      "name": "bakedPotatoBrett",
      "pastel": [
        "ice blue",
        "#BFDBFE"
      ],
      "bust": "img/pilots/p012-bust.webp",
      "full": "img/pilots/p012-full.webp"
    },
    {
      "id": "p013",
      "name": "Bitterroot fpv",
      "pastel": [
        "lime cream",
        "#D9F99D"
      ],
      "bust": "img/pilots/p013-bust.webp",
      "full": "img/pilots/p013-full.webp"
    },
    {
      "id": "p014",
      "name": "Blastaa",
      "pastel": [
        "apricot",
        "#FFEDD5"
      ],
      "bust": "img/pilots/p014-bust.webp",
      "full": "img/pilots/p014-full.webp"
    },
    {
      "id": "p015",
      "name": "BlueSky",
      "pastel": [
        "aqua",
        "#A5F3FC"
      ],
      "bust": "img/pilots/p015-bust.webp",
      "full": "img/pilots/p015-full.webp"
    },
    {
      "id": "p016",
      "name": "BonerFPV",
      "pastel": [
        "orchid mist",
        "#F5D0FE"
      ],
      "bust": "img/pilots/p016-bust.webp",
      "full": "img/pilots/p016-full.webp"
    },
    {
      "id": "p017",
      "name": "Brundle_Fly",
      "pastel": [
        "sage",
        "#DCFCE7"
      ],
      "bust": "img/pilots/p017-bust.webp",
      "full": "img/pilots/p017-full.webp"
    },
    {
      "id": "p018",
      "name": "Callisto",
      "pastel": [
        "sky blue",
        "#BAE6FD"
      ],
      "bust": "img/pilots/p018-bust.webp",
      "full": "img/pilots/p018-full.webp"
    },
    {
      "id": "p019",
      "name": "Red Bird",
      "pastel": [
        "mint green",
        "#BBF7D0"
      ],
      "bust": "img/pilots/p019-bust.webp",
      "full": "img/pilots/p019-full.webp"
    },
    {
      "id": "p020",
      "name": "ChAoS TheoryFPV",
      "pastel": [
        "soft lavender",
        "#DDD6FE"
      ],
      "bust": "img/pilots/p020-bust.webp",
      "full": "img/pilots/p020-full.webp"
    },
    {
      "id": "p021",
      "name": "Chaser FPV",
      "pastel": [
        "warm peach",
        "#FED7AA"
      ],
      "bust": "img/pilots/p021-bust.webp",
      "full": "img/pilots/p021-full.webp"
    },
    {
      "id": "p022",
      "name": "Chip",
      "pastel": [
        "blush pink",
        "#FBCFE8"
      ],
      "bust": "img/pilots/p022-bust.webp",
      "full": "img/pilots/p022-full.webp"
    },
    {
      "id": "p023",
      "name": "D4VID4F",
      "pastel": [
        "butter yellow",
        "#FDE68A"
      ],
      "bust": "img/pilots/p023-bust.webp",
      "full": "img/pilots/p023-full.webp"
    },
    {
      "id": "p024",
      "name": "deleteme.txt",
      "pastel": [
        "periwinkle",
        "#C7D2FE"
      ],
      "bust": "img/pilots/p024-bust.webp",
      "full": "img/pilots/p024-full.webp"
    },
    {
      "id": "p025",
      "name": "Derpy hooves",
      "pastel": [
        "seafoam",
        "#99F6E4"
      ],
      "bust": "img/pilots/p025-bust.webp",
      "full": "img/pilots/p025-full.webp"
    },
    {
      "id": "p026",
      "name": "DictateFPV",
      "pastel": [
        "coral rose",
        "#FECDD3"
      ],
      "bust": "img/pilots/p026-bust.webp",
      "full": "img/pilots/p026-full.webp"
    },
    {
      "id": "p027",
      "name": "Drewsin",
      "pastel": [
        "lilac",
        "#E9D5FF"
      ],
      "bust": "img/pilots/p027-bust.webp",
      "full": "img/pilots/p027-full.webp"
    },
    {
      "id": "p028",
      "name": "EUCNFPV",
      "pastel": [
        "soft lavender",
        "#DDD6FE"
      ],
      "bust": "img/pilots/p028-bust.webp",
      "full": "img/pilots/p028-full.webp"
    },
    {
      "id": "p029",
      "name": "Exiledscoob",
      "pastel": [
        "ice blue",
        "#BFDBFE"
      ],
      "bust": "img/pilots/p029-bust.webp",
      "full": "img/pilots/p029-full.webp"
    },
    {
      "id": "p030",
      "name": "G.T.FPV",
      "pastel": [
        "lime cream",
        "#D9F99D"
      ],
      "bust": "img/pilots/p030-bust.webp",
      "full": "img/pilots/p030-full.webp"
    },
    {
      "id": "p031",
      "name": "Gankle FPV",
      "pastel": [
        "apricot",
        "#FFEDD5"
      ],
      "bust": "img/pilots/p031-bust.webp",
      "full": "img/pilots/p031-full.webp"
    },
    {
      "id": "p032",
      "name": "Geek Bench",
      "pastel": [
        "aqua",
        "#A5F3FC"
      ],
      "bust": "img/pilots/p032-bust.webp",
      "full": "img/pilots/p032-full.webp"
    },
    {
      "id": "p033",
      "name": "GOONZ",
      "pastel": [
        "orchid mist",
        "#F5D0FE"
      ],
      "bust": "img/pilots/p033-bust.webp",
      "full": "img/pilots/p033-full.webp"
    },
    {
      "id": "p034",
      "name": "GR8 SCOTT",
      "pastel": [
        "sage",
        "#DCFCE7"
      ],
      "bust": "img/pilots/p034-bust.webp",
      "full": "img/pilots/p034-full.webp"
    },
    {
      "id": "p035",
      "name": "HemmingsonFPV",
      "pastel": [
        "sky blue",
        "#BAE6FD"
      ],
      "bust": "img/pilots/p035-bust.webp",
      "full": "img/pilots/p035-full.webp"
    },
    {
      "id": "p036",
      "name": "Heyheykoolaid",
      "pastel": [
        "mint green",
        "#BBF7D0"
      ],
      "bust": "img/pilots/p036-bust.webp",
      "full": "img/pilots/p036-full.webp"
    },
    {
      "id": "p037",
      "name": "Hozon Commander FPV",
      "pastel": [
        "soft lavender",
        "#DDD6FE"
      ],
      "bust": "img/pilots/p037-bust.webp",
      "full": "img/pilots/p037-full.webp"
    },
    {
      "id": "p038",
      "name": "HydeFPV",
      "pastel": [
        "warm peach",
        "#FED7AA"
      ],
      "bust": "img/pilots/p038-bust.webp",
      "full": "img/pilots/p038-full.webp"
    },
    {
      "id": "p039",
      "name": "Ironmask",
      "pastel": [
        "blush pink",
        "#FBCFE8"
      ],
      "bust": "img/pilots/p039-bust.webp",
      "full": "img/pilots/p039-full.webp"
    },
    {
      "id": "p040",
      "name": "JakeFPV",
      "pastel": [
        "butter yellow",
        "#FDE68A"
      ],
      "bust": "img/pilots/p040-bust.webp",
      "full": "img/pilots/p040-full.webp"
    },
    {
      "id": "p041",
      "name": "Jason_Black",
      "pastel": [
        "periwinkle",
        "#C7D2FE"
      ],
      "bust": "img/pilots/p041-bust.webp",
      "full": "img/pilots/p041-full.webp"
    },
    {
      "id": "p042",
      "name": "Johnny Scars",
      "pastel": [
        "seafoam",
        "#99F6E4"
      ],
      "bust": "img/pilots/p042-bust.webp",
      "full": "img/pilots/p042-full.webp"
    },
    {
      "id": "p043",
      "name": "jUnELoKo",
      "pastel": [
        "coral rose",
        "#FECDD3"
      ],
      "bust": "img/pilots/p043-bust.webp",
      "full": "img/pilots/p043-full.webp"
    },
    {
      "id": "p044",
      "name": "King.Kieck",
      "pastel": [
        "lilac",
        "#E9D5FF"
      ],
      "bust": "img/pilots/p044-bust.webp",
      "full": "img/pilots/p044-full.webp"
    },
    {
      "id": "p045",
      "name": "MaguN",
      "pastel": [
        "ice blue",
        "#BFDBFE"
      ],
      "bust": "img/pilots/p045-bust.webp",
      "full": "img/pilots/p045-full.webp"
    },
    {
      "id": "p046",
      "name": "Mape",
      "pastel": [
        "lime cream",
        "#D9F99D"
      ],
      "bust": "img/pilots/p046-bust.webp",
      "full": "img/pilots/p046-full.webp"
    },
    {
      "id": "p047",
      "name": "Mars",
      "pastel": [
        "warm peach",
        "#FED7AA"
      ],
      "bust": "img/pilots/p047-bust.webp",
      "full": "img/pilots/p047-full.webp"
    },
    {
      "id": "p048",
      "name": "McShakyFPV",
      "pastel": [
        "apricot",
        "#FFEDD5"
      ],
      "bust": "img/pilots/p048-bust.webp",
      "full": "img/pilots/p048-full.webp"
    },
    {
      "id": "p049",
      "name": "Metal craft Fpv",
      "pastel": [
        "aqua",
        "#A5F3FC"
      ],
      "bust": "img/pilots/p049-bust.webp",
      "full": "img/pilots/p049-full.webp"
    },
    {
      "id": "p050",
      "name": "MotoNfpv",
      "pastel": [
        "orchid mist",
        "#F5D0FE"
      ],
      "bust": "img/pilots/p050-bust.webp",
      "full": "img/pilots/p050-full.webp"
    },
    {
      "id": "p051",
      "name": "Mr. Rabble",
      "pastel": [
        "sage",
        "#DCFCE7"
      ],
      "bust": "img/pilots/p051-bust.webp",
      "full": "img/pilots/p051-full.webp"
    },
    {
      "id": "p052",
      "name": "Mr_Controllers",
      "pastel": [
        "sky blue",
        "#BAE6FD"
      ],
      "bust": "img/pilots/p052-bust.webp",
      "full": "img/pilots/p052-full.webp"
    },
    {
      "id": "p053",
      "name": "MrMan",
      "pastel": [
        "mint green",
        "#BBF7D0"
      ],
      "bust": "img/pilots/p053-bust.webp",
      "full": "img/pilots/p053-full.webp"
    },
    {
      "id": "p054",
      "name": "Omusubi FPV",
      "pastel": [
        "soft lavender",
        "#DDD6FE"
      ],
      "bust": "img/pilots/p054-bust.webp",
      "full": "img/pilots/p054-full.webp"
    },
    {
      "id": "p055",
      "name": "Professor Biohazard",
      "pastel": [
        "warm peach",
        "#FED7AA"
      ],
      "bust": "img/pilots/p055-bust.webp",
      "full": "img/pilots/p055-full.webp"
    },
    {
      "id": "p056",
      "name": "ReedyFPV",
      "pastel": [
        "blush pink",
        "#FBCFE8"
      ],
      "bust": "img/pilots/p056-bust.webp",
      "full": "img/pilots/p056-full.webp"
    },
    {
      "id": "p057",
      "name": "RyFly",
      "pastel": [
        "butter yellow",
        "#FDE68A"
      ],
      "bust": "img/pilots/p057-bust.webp",
      "full": "img/pilots/p057-full.webp"
    },
    {
      "id": "p058",
      "name": "Safezone FPV",
      "pastel": [
        "periwinkle",
        "#C7D2FE"
      ],
      "bust": "img/pilots/p058-bust.webp",
      "full": "img/pilots/p058-full.webp"
    },
    {
      "id": "p059",
      "name": "ScreaminFPV",
      "pastel": [
        "seafoam",
        "#99F6E4"
      ],
      "bust": "img/pilots/p059-bust.webp",
      "full": "img/pilots/p059-full.webp"
    },
    {
      "id": "p060",
      "name": "Shodown",
      "pastel": [
        "coral rose",
        "#FECDD3"
      ],
      "bust": "img/pilots/p060-bust.webp",
      "full": "img/pilots/p060-full.webp"
    },
    {
      "id": "p061",
      "name": "Shoot FPV",
      "pastel": [
        "lilac",
        "#E9D5FF"
      ],
      "bust": "img/pilots/p061-bust.webp",
      "full": "img/pilots/p061-full.webp"
    },
    {
      "id": "p062",
      "name": "Sillybutter",
      "pastel": [
        "ice blue",
        "#BFDBFE"
      ],
      "bust": "img/pilots/p062-bust.webp",
      "full": "img/pilots/p062-full.webp"
    },
    {
      "id": "p063",
      "name": "Space Mage",
      "pastel": [
        "lime cream",
        "#D9F99D"
      ],
      "bust": "img/pilots/p063-bust.webp",
      "full": "img/pilots/p063-full.webp"
    },
    {
      "id": "p064",
      "name": "Space\u2606grimlin",
      "pastel": [
        "apricot",
        "#FFEDD5"
      ],
      "bust": "img/pilots/p064-bust.webp",
      "full": "img/pilots/p064-full.webp"
    },
    {
      "id": "p065",
      "name": "STOVL",
      "pastel": [
        "aqua",
        "#A5F3FC"
      ],
      "bust": "img/pilots/p065-bust.webp",
      "full": "img/pilots/p065-full.webp"
    },
    {
      "id": "p066",
      "name": "tb_tinker",
      "pastel": [
        "orchid mist",
        "#F5D0FE"
      ],
      "bust": "img/pilots/p066-bust.webp",
      "full": "img/pilots/p066-full.webp"
    },
    {
      "id": "p067",
      "name": "tcmore",
      "pastel": [
        "sage",
        "#DCFCE7"
      ],
      "bust": "img/pilots/p067-bust.webp",
      "full": "img/pilots/p067-full.webp"
    },
    {
      "id": "p068",
      "name": "Tek_",
      "pastel": [
        "sky blue",
        "#BAE6FD"
      ],
      "bust": "img/pilots/p068-bust.webp",
      "full": "img/pilots/p068-full.webp"
    },
    {
      "id": "p069",
      "name": "Jononomicon",
      "pastel": [
        "mint green",
        "#BBF7D0"
      ],
      "bust": "img/pilots/p069-bust.webp",
      "full": "img/pilots/p069-full.webp"
    },
    {
      "id": "p070",
      "name": "Trippy",
      "pastel": [
        "soft lavender",
        "#DDD6FE"
      ],
      "bust": "img/pilots/p070-bust.webp",
      "full": "img/pilots/p070-full.webp"
    },
    {
      "id": "p071",
      "name": "VesselRx",
      "pastel": [
        "warm peach",
        "#FED7AA"
      ],
      "bust": "img/pilots/p071-bust.webp",
      "full": "img/pilots/p071-full.webp"
    },
    {
      "id": "p072",
      "name": "VicFPV",
      "pastel": [
        "blush pink",
        "#FBCFE8"
      ],
      "bust": "img/pilots/p072-bust.webp",
      "full": "img/pilots/p072-full.webp"
    },
    {
      "id": "p073",
      "name": "WonkyFPV",
      "pastel": [
        "butter yellow",
        "#FDE68A"
      ],
      "bust": "img/pilots/p073-bust.webp",
      "full": "img/pilots/p073-full.webp"
    },
    {
      "id": "p074",
      "name": "SmirkStation",
      "pastel": [
        "periwinkle",
        "#C7D2FE"
      ],
      "bust": "img/pilots/p074-bust.webp",
      "full": "img/pilots/p074-full.webp"
    },
    {
      "id": "p075",
      "name": "Mopenguinzfpv",
      "pastel": [
        "seafoam",
        "#99F6E4"
      ],
      "bust": "img/pilots/p075-bust.webp",
      "full": "img/pilots/p075-full.webp"
    },
    {
      "id": "p076",
      "name": "Mrs. Metal Craft",
      "pastel": [
        "coral rose",
        "#FECDD3"
      ],
      "bust": "img/pilots/p076-bust.webp",
      "full": "img/pilots/p076-full.webp"
    },
    {
      "id": "p077",
      "name": "Windchill",
      "pastel": [
        "ice blue",
        "#BFDBFE"
      ],
      "bust": "img/pilots/p077-bust.webp",
      "full": "img/pilots/p077-full.webp"
    }
  ];
  const BY_ID = /* @__PURE__ */ Object.create(null);
  const BY_NAME = /* @__PURE__ */ Object.create(null);
  for (const p of LIST) {
    BY_ID[p.id] = p;
    BY_NAME[p.name] = p;
  }
  const LEADER_TO_PILOT = {
    "kiz": "p001",
    "8bit": "p003",
    "mars": "p047",
    "spacegrimlin": "p064",
    "eucnfpv": "p028",
    "heyheykoolaid": "p036",
    "profbiohazard": "p055",
    "reedyfpv": "p056",
    "apachesmoke": "p006",
    "kingkieck": "p044"
  };
  function hashStr(s) {
    let h = 2166136261 >>> 0;
    const str = String(s || "");
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function get(nameOrId) {
    if (!nameOrId) return LIST[0];
    if (BY_NAME[nameOrId]) return BY_NAME[nameOrId];
    if (BY_ID[nameOrId]) return BY_ID[nameOrId];
    if (LEADER_TO_PILOT[nameOrId] && BY_ID[LEADER_TO_PILOT[nameOrId]]) return BY_ID[LEADER_TO_PILOT[nameOrId]];
    return LIST[hashStr(nameOrId) % LIST.length];
  }
  window.WS_PILOTS = {
    LIST,
    NAMES: LIST.map((p) => p.name),
    BY_ID,
    BY_NAME,
    LEADER_TO_PILOT,
    get
  };
})();
