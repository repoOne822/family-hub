// Realm of Forces: world data (acts, monsters, classes, loot tables). All names and art are original.
window.QDATA = {
 classes: {
  vanguard: { name: "Vanguard", zh: "铁卫", icon: "🛡️", weapon: "⚔️", blurb: "Tough armored fighter. Most health and armor.", hp: 70, dmg: 9, arm: 10, crit: 5,
   skill: { name: "Shield Slam", icon: "💥", mult: 2.0, cost: 15, desc: "A right answer stuns the enemy: it skips its next attack." } },
  ranger: { name: "Ranger", zh: "游侠", icon: "🏹", weapon: "🏹", blurb: "Quick and precise. Highest critical-hit chance.", hp: 58, dmg: 10, arm: 5, crit: 15,
   skill: { name: "Piercing Volley", icon: "🎯", mult: 2.6, cost: 15, desc: "A right answer keeps the enemy at a distance: you always block its next attack." } },
  arcanist: { name: "Arcanist", zh: "奥术师", icon: "🔮", weapon: "🪄", blurb: "Master of energy. More mana; spells heal you.", hp: 54, dmg: 11, arm: 3, crit: 8, mp: 15,
   skill: { name: "Arc Lightning", icon: "⚡", mult: 2.2, cost: 12, desc: "A right answer also heals you a little (12% of your health)." } }
 },
 acts: [
  { id: "a1", n: 1, name: "The Proving Grounds", zh: "试炼之地", subject: "Physics", lessons: ["inquiry", "measure"], gens: ["conv"], bg: "#1f2a1c",
    blurb: "Scientific inquiry and measurement. Units 2–3.",
    mobs: [["🐀", "Scale Rat"], ["🦇", "Hypothesis Bat"], ["🕷️", "Ruler Spider"], ["🐌", "Slime of Guesswork"]], elite: [["🐗", "Tusked Variable"]], boss: ["🗿", "The Unmeasured Golem", "It has no units. Give it some!"] },
  { id: "a2", n: 2, name: "Velocity Wastes", zh: "速度荒原", subject: "Physics", lessons: ["kinematics"], gens: ["speed", "dist", "time", "accel", "avgspeed"], bg: "#3a2a14",
    blurb: "Motion: speed, velocity, acceleration. Unit 4.",
    mobs: [["🦂", "Dune Scorpion"], ["🐍", "Swift Viper"], ["🦅", "Gale Hawk"], ["🐺", "Sprint Wolf"]], elite: [["🐆", "Displacement Stalker"]], boss: ["🐉", "Accelerax, the Dune Wyrm", "It speeds up every second."] },
  { id: "a3", n: 3, name: "Citadel of Forces", zh: "力之堡垒", subject: "Physics", lessons: ["forces"], gens: ["weight", "netforce", "fma"], bg: "#25222e",
    blurb: "Forces and Newton's three laws. Unit 5.",
    mobs: [["💀", "Skeleton Sentry"], ["🗡️", "Iron Husk"], ["🧌", "Friction Troll"], ["👻", "Inertia Wraith"]], elite: [["🦍", "Net-Force Brute"]], boss: ["👑", "The Unmoved King", "An object at rest stays at rest… unless YOU act."] },
  { id: "a4", n: 4, name: "Furnace of Energy", zh: "能量熔炉", subject: "Physics", lessons: ["energy"], gens: ["work", "ke", "pe"], bg: "#3a1610",
    blurb: "Work, kinetic and potential energy. Unit 8 (after PreComp).",
    mobs: [["🔥", "Ember Imp"], ["🪨", "Magma Brute"], ["⚙️", "Clockwork Drone"], ["🦎", "Salamander"]], elite: [["🐂", "Momentum Bull"]], boss: ["😈", "The Joule-Eater", "It hoards energy. Make it pay back every joule."] },
  { id: "a5", n: 5, name: "Tide Caverns", zh: "潮汐洞窟", subject: "Physics", lessons: ["waves"], gens: ["wave", "period"], bg: "#10263a",
    blurb: "Waves and oscillations. Unit 9.",
    mobs: [["🦀", "Echo Crab"], ["🐙", "Abyss Squid"], ["🪼", "Pulse Jelly"], ["🦈", "Ripple Shark"]], elite: [["🐳", "Amplitude Whale"]], boss: ["🌊", "Leviathan of Frequencies", "It hums at every frequency at once."] },
  // ---- Beyond the Seal (Dec 28, 2026): problems from deep.js. No points for these bosses (see RUNBOOK). ----
  { id: "a6", n: 6, deep: true, name: "Stormrail Expanse", zh: "风暴铁轨", subject: "Physics", skills: ["graph", "legs", "chase", "acc"], bg: "#2c3340",
    blurb: "Motion with several steps. Graphs, journeys in parts, chases, braking.",
    mobs: [["🦏", "Rail Rhino"], ["🐎", "Thunder Mare"], ["🦌", "Signal Stag"], ["🐊", "Track Lurker"]], elite: [["🚂", "Runaway Engine"]], boss: ["🌪️", "Vexa, the Unsteady Storm", "She never keeps one speed. Read her line before it bends."] },
  { id: "a7", n: 7, deep: true, name: "The Gravity Forge", zh: "重力熔炉", subject: "Physics", skills: ["fbd", "fric", "weigh", "fma"], bg: "#33261c",
    blurb: "Forces with several steps. Balance, friction, weight on other worlds.",
    mobs: [["🗿", "Anvil Head"], ["🐻", "Iron Bear"], ["🦬", "Load Bison"], ["🪨", "Rolling Crag"]], elite: [["🤖", "Tension Golem"]], boss: ["⚒️", "Gravitas, the Forgemaster", "Every pull has a partner. Find it, or be crushed."] },
  { id: "a8", n: 8, deep: true, name: "The Frozen Observatory", zh: "冰封天文台", subject: "Physics", skills: ["units", "rates", "data"], bg: "#1c2f3d",
    blurb: "Measurement and data. Hidden units, rates, fair tests, patterns.",
    mobs: [["🦉", "Data Owl"], ["🐧", "Frost Clerk"], ["🦭", "Ice Gauger"], ["🐺", "Outlier Wolf"]], elite: [["🔭", "Blind Telescope"]], boss: ["🧊", "The Cold Calibrator", "Her numbers are right. Her units are lies."] },
  { id: "a9", n: 9, deep: true, name: "The Deep Reactor", zh: "深渊反应堆", subject: "Physics", skills: ["work", "cons", "loss"], bg: "#3d1a12",
    blurb: "Energy with several steps. Work, height into speed, what friction takes.",
    mobs: [["🦖", "Core Raptor"], ["🐌", "Slag Snail"], ["🦇", "Cinder Bat"], ["🧨", "Fuse Goblin"]], elite: [["☢️", "Meltdown Shade"]], boss: ["🐲", "Ohmgar, Keeper of the Core", "Nothing is lost here. Tell me where it went."] },
  { id: "a10", n: 10, deep: true, name: "The Resonant Abyss", zh: "共鸣深渊", subject: "Physics", skills: ["wgraph", "wchain", "echo"], bg: "#0e2436",
    blurb: "Waves with several steps. Wave graphs, chains, echoes.",
    mobs: [["🐡", "Pulse Puffer"], ["🐢", "Slow Echo"], ["🦑", "Phase Squid"], ["🐟", "Glass Eel"]], elite: [["🐋", "Deep Caller"]], boss: ["🔔", "The Bell Without a Hand", "It rang long ago. Work out from how far."] },
  { id: "a11", n: 11, deep: true, final: true, name: "The Keystone Spire", zh: "拱心石之塔", subject: "Physics", skills: ["mix", "graph", "legs", "chase", "acc", "fbd", "fric", "weigh", "fma", "units", "rates", "data", "work", "cons", "loss", "wgraph", "wchain", "echo"], bg: "#2a1838",
    blurb: "Everything at once. Problems that join two or three ideas.",
    mobs: [["🦁", "Spire Guard"], ["🦚", "Many-Eyed Warden"], ["🐘", "Pillar Bearer"], ["🦂", "Glass Scorpion"]], elite: [["🧿", "The Watching Lens"]], boss: ["🏛️", "The Architect", "I drew every law you know. Show me you can build with them."] }
 ],
 sealed: [],
 slots: { weapon: "Weapon", helm: "Helm", armor: "Armor", boots: "Boots", amulet: "Amulet", ring: "Ring" },
 slotIcon: { helm: "⛑️", armor: "🧥", boots: "🥾", amulet: "📿", ring: "💍" },
 bases: {
  weapon: { vanguard: ["Short Sword", "Broadsword", "War Blade", "Runed Greatsword"], ranger: ["Hunting Bow", "Longbow", "Composite Bow", "Stormstring Bow"], arcanist: ["Oak Wand", "Crystal Rod", "Storm Staff", "Starforged Staff"] },
  helm: ["Leather Cap", "Iron Helm", "Visored Helm", "Crowned Helm"], armor: ["Padded Vest", "Chain Shirt", "Scale Mail", "Gilded Plate"],
  boots: ["Soft Boots", "Iron Boots", "Ranger Treads", "Windstep Boots"], amulet: ["Bone Charm", "Silver Pendant", "Jade Amulet", "Star Amulet"], ring: ["Copper Ring", "Silver Band", "Gold Ring", "Opal Signet"]
 },
 prefixes: { dmg: "Sharp", arm: "Sturdy", hp: "Vital", crit: "Keen", gold: "Lucky", xp: "Wise", swift: "Steady", mp: "Arcane" },
 suffixes: { dmg: "of Force", arm: "of the Wall", hp: "of the Bear", crit: "of Precision", gold: "of Fortune", xp: "of Learning", swift: "of Patience", mp: "of Energy" },
 rareA: ["Storm", "Grim", "Iron", "Bright", "Dusk", "Ember", "Frost", "Tide", "Thunder", "Ashen"], rareB: ["Grip", "Ward", "Fang", "Shroud", "Spark", "Crest", "Bane", "Song", "Mark", "Coil"],
 legendary: {
  weapon: { name: "Newton's Reckoning", flavor: "For every strike, an equal and opposite regret.", stats: ["dmg", "crit", "dmg"] },
  helm: { name: "Galileo's Gaze", flavor: "It sees the moons others miss.", stats: ["swift", "xp", "hp"] },
  armor: { name: "Faraday's Cage", flavor: "Nothing gets in. Nothing.", stats: ["arm", "hp", "arm"] },
  boots: { name: "Doppler Striders", flavor: "You sound different coming and going.", stats: ["swift", "gold", "arm"] },
  amulet: { name: "Curie's Glow", flavor: "A faint, brave light.", stats: ["mp", "dmg", "crit"] },
  ring: { name: "Hertz Loop", flavor: "It hums at exactly one beat per second.", stats: ["crit", "swift", "dmg"] }
 },
 legendary2: { // beyond the Seal
  weapon: { name: "The Third Law", flavor: "Push, and be pushed.", stats: ["dmg", "swift", "crit"] },
  helm: { name: "Crown of Many Steps", flavor: "One link at a time.", stats: ["swift", "hp", "xp"] },
  armor: { name: "Inertia Mail", flavor: "It would rather not move. Neither will you.", stats: ["arm", "hp", "swift"] },
  boots: { name: "Slope Walkers", flavor: "Rise over run.", stats: ["arm", "swift", "hp"] },
  amulet: { name: "Heart of the Reactor", flavor: "Nothing lost, only changed.", stats: ["mp", "hp", "swift"] },
  ring: { name: "The Unbroken Period", flavor: "Again. And again. And again.", stats: ["crit", "swift", "gold"] }
 },
 rarity: [["Common", "#e6dfcf"], ["Magic", "#7b9bff"], ["Rare", "#ffd84a"], ["Legendary", "#ff8a1e"]],
 statName: { dmg: "Damage", arm: "Armor", hp: "Health", crit: "% Crit", gold: "% Gold", xp: "% XP", swift: "Steady (blocks)", mp: "Mana" }
};
