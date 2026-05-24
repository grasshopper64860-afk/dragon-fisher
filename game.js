const species = [
  {
    id: "fire",
    name: "火竜種",
    short: "火竜",
    color: "#e65b4f",
    dark: "#7f2b2a",
    material: "火竜の鱗",
    trait: "力が強く、糸を焼く",
    flavor: "熱い鱗を持つ、気性の荒い竜。",
    bait: "焦げ肉",
    weakness: "糸"
  },
  {
    id: "water",
    name: "水竜種",
    short: "水竜",
    color: "#4da6df",
    dark: "#244f81",
    material: "水竜のヒレ",
    trait: "気力が高く、長く潜る",
    flavor: "深い湖底で息を潜める、粘り強い竜。",
    bait: "月光エビ",
    weakness: "リール"
  },
  {
    id: "forest",
    name: "森竜種",
    short: "森竜",
    color: "#65c86f",
    dark: "#2e6f3d",
    material: "森竜の蔓尾",
    trait: "素早く、針を外す",
    flavor: "水草と根をすり抜ける、身軽な竜。",
    bait: "香りキノコ",
    weakness: "針"
  },
  {
    id: "thunder",
    name: "雷竜種",
    short: "雷竜",
    color: "#f1d45b",
    dark: "#9c7b21",
    material: "雷竜の髭",
    trait: "瞬発力が高く、リールを痺れさせる",
    flavor: "雲の裂け目から落ちる雷を食べる竜。",
    bait: "磁石虫",
    weakness: "竿"
  },
  {
    id: "shadow",
    name: "影竜種",
    short: "影竜",
    color: "#9b6be8",
    dark: "#4d3478",
    material: "影竜の膜",
    trait: "フェイントが多く、読みづらい",
    flavor: "夜の水面にだけ姿を映す、珍しい竜。",
    bait: "星屑団子",
    weakness: "エサ"
  }
];

const ranks = [
  { id: "young", label: "幼竜", power: 1, reward: 1 },
  { id: "adult", label: "成竜", power: 2, reward: 2 },
  { id: "ancient", label: "古竜", power: 3, reward: 4 }
];

const gear = {
  rod: { name: "竿", stat: "パワー", level: 1, material: "雷竜の髭", bonus: "暴れに耐える" },
  line: { name: "糸", stat: "強度", level: 1, material: "火竜の鱗", bonus: "テンション上昇を抑える" },
  reel: { name: "リール", stat: "巻取", level: 1, material: "水竜のヒレ", bonus: "距離を縮める" },
  hook: { name: "針", stat: "保持", level: 1, material: "森竜の蔓尾", bonus: "逃げを防ぐ" },
  bait: { name: "エサ", stat: "誘引", level: 1, material: "影竜の膜", bonus: "強い竜を呼ぶ" }
};

const materials = Object.fromEntries(species.map((item) => [item.material, 0]));
const caught = new Set();
const spriteFrames = {
  adventurer: { x: 52, y: 78, w: 388, h: 390 },
  fire: { x: 490, y: 70, w: 486, h: 402 },
  water: { x: 1018, y: 72, w: 458, h: 398 },
  forest: { x: 48, y: 522, w: 468, h: 390 },
  thunder: { x: 560, y: 514, w: 466, h: 398 },
  shadow: { x: 1055, y: 520, w: 430, h: 394 }
};

let selectedSpecies = species[0];
let selectedRank = ranks[0];
let battle = null;
let reeling = false;
let lastTime = performance.now();
let bob = 0;
let gameMode = "title";
let casting = null;
let clearShown = false;
let spriteSheet = null;
let spritesReady = false;
let rodTip = { x: 126, y: 226 };

const scene = document.querySelector("#scene");
const ctx = scene.getContext("2d");
const speciesSelect = document.querySelector("#speciesSelect");
const rankSelect = document.querySelector("#rankSelect");
const castButton = document.querySelector("#castButton");
const reelButton = document.querySelector("#reelButton");
const message = document.querySelector("#message");
const titleScreen = document.querySelector("#titleScreen");
const clearScreen = document.querySelector("#clearScreen");
const startButton = document.querySelector("#startButton");
const continueButton = document.querySelector("#continueButton");

function init() {
  resizeScene();
  window.addEventListener("resize", resizeScene);
  loadSprites();

  species.forEach((item) => {
    const option = document.createElement("option");
    option.value = item.id;
    option.textContent = item.name;
    speciesSelect.append(option);
  });

  ranks.forEach((rank) => {
    const option = document.createElement("option");
    option.value = rank.id;
    option.textContent = rank.label;
    rankSelect.append(option);
  });

  speciesSelect.addEventListener("change", () => {
    selectedSpecies = species.find((item) => item.id === speciesSelect.value);
    updateDragonPreview();
  });

  rankSelect.addEventListener("change", () => {
    selectedRank = ranks.find((rank) => rank.id === rankSelect.value);
    updateDragonPreview();
  });

  castButton.addEventListener("click", startBattle);
  startButton.addEventListener("click", () => {
    gameMode = "ready";
    titleScreen.hidden = true;
    message.textContent = "釣り場とランクを選び、竿を投げよう。";
  });
  continueButton.addEventListener("click", () => {
    clearScreen.hidden = true;
    gameMode = "ready";
  });
  reelButton.addEventListener("pointerdown", () => setReeling(true));
  reelButton.addEventListener("pointerup", () => setReeling(false));
  reelButton.addEventListener("pointerleave", () => setReeling(false));
  window.addEventListener("keydown", (event) => {
    if (event.code === "Space" && battle) {
      event.preventDefault();
      setReeling(true);
    }
  });
  window.addEventListener("keyup", (event) => {
    if (event.code === "Space") {
      setReeling(false);
    }
  });

  updateAll();
  requestAnimationFrame(tick);
}

function loadSprites() {
  const image = new Image();
  image.src = "assets/dragon-fisher-sprites-raw.png";
  image.addEventListener("load", () => {
    const offscreen = document.createElement("canvas");
    offscreen.width = image.width;
    offscreen.height = image.height;
    const offCtx = offscreen.getContext("2d");
    offCtx.drawImage(image, 0, 0);
    const data = offCtx.getImageData(0, 0, offscreen.width, offscreen.height);
    for (let i = 0; i < data.data.length; i += 4) {
      const r = data.data[i];
      const g = data.data[i + 1];
      const b = data.data[i + 2];
      if (r > 185 && b > 170 && g < 95) data.data[i + 3] = 0;
    }
    offCtx.putImageData(data, 0, 0);
    spriteSheet = offscreen;
    spritesReady = true;
  });
}

function setReeling(value) {
  reeling = value && Boolean(battle);
  reelButton.classList.toggle("is-reeling", reeling);
}

function getGearScore() {
  return Object.values(gear).reduce((sum, item) => sum + item.level, 0);
}

function getEffectivePower() {
  const base = getGearScore();
  const weaknessKey = Object.keys(gear).find((key) => gear[key].name === selectedSpecies.weakness);
  const weaknessLevel = weaknessKey ? gear[weaknessKey].level : 1;
  return base + weaknessLevel * 1.8;
}

function getChallengePower() {
  return selectedRank.power * 7 + (selectedSpecies.id === "shadow" ? 2 : 0);
}

function startBattle() {
  if (gameMode === "title" || gameMode === "casting" || battle) return;
  const challenge = getChallengePower();
  if (getEffectivePower() < challenge - 2) {
    message.textContent = `${selectedSpecies.short}の${selectedRank.label}にはまだ道具が心細い。${selectedSpecies.weakness}を鍛えると狙いやすい。`;
    return;
  }

  gameMode = "casting";
  casting = {
    time: 0,
    duration: 2200,
    splash: 0,
    hookX: 160,
    hookY: 245
  };
  castButton.disabled = true;
  reelButton.disabled = true;
  message.textContent = "竿を振り抜いた。浮きが竜の気配を探っている...";
}

function beginHook() {
  battle = {
    species: selectedSpecies,
    rank: selectedRank,
    distance: 72,
    tension: 6,
    stamina: 100,
    phase: "tired",
    phaseTime: 1500,
    shake: 0,
    dragonX: 535,
    dragonY: 190,
    resultTimer: 0
  };
  gameMode = "battle";
  reeling = false;
  castButton.disabled = true;
  reelButton.disabled = false;
  message.textContent = `${selectedSpecies.short}の${selectedRank.label}が食いついた！暴れたら待って、疲れたら巻く。`;
  updateMeters();
}

function updateCasting(dt) {
  if (!casting) return;
  casting.time += dt;
  const progress = clamp(casting.time / casting.duration, 0, 1);
  casting.hookX = 145 + easeOut(progress) * 355;
  casting.hookY = 260 - Math.sin(progress * Math.PI) * 130 + progress * 76;
  if (progress > 0.72) casting.splash = Math.sin((progress - 0.72) * Math.PI / 0.28);
  if (casting.time >= casting.duration) {
    casting = null;
    beginHook();
  }
}

function updateBattle(dt) {
  if (!battle) return;

  const line = gear.line.level;
  const reel = gear.reel.level;
  const rod = gear.rod.level;
  const hook = gear.hook.level;
  const bait = gear.bait.level;
  const difficulty = battle.rank.power + (battle.species.id === "shadow" ? 0.7 : 0);

  battle.phaseTime -= dt;
  if (battle.phaseTime <= 0) {
    const tiredChance = 0.34 + bait * 0.025;
    battle.phase = Math.random() < tiredChance ? "tired" : "rage";
    battle.phaseTime = battle.phase === "tired"
      ? 900 + hook * 120
      : 850 + difficulty * 260;
  }

  const isRage = battle.phase === "rage";
  const isTired = battle.phase === "tired";
  const reelPower = (0.36 + reel * 0.055) * (isTired ? 2.25 : 0.7);
  const drag = (0.045 + difficulty * 0.014) * (isRage ? 1.2 : 0.28);
  const tensionRise = (0.055 + difficulty * 0.02) * (isRage ? 1.45 : 0.42);
  const tensionRelief = 0.2 + line * 0.035 + rod * 0.022;

  if (reeling) {
    battle.distance -= reelPower * dt * 0.055;
    battle.stamina -= (0.12 + hook * 0.018) * dt * 0.055;
    battle.tension += tensionRise * dt * 0.052;
  } else {
    battle.distance += drag * dt * 0.022;
    battle.tension -= tensionRelief * dt * 0.06;
    battle.stamina += 0.022 * dt;
  }

  if (isRage && battle.species.id === "fire") battle.tension += 0.022 * dt;
  if (isRage && battle.species.id === "thunder" && reeling) battle.distance += 0.016 * dt;
  if (isTired && battle.species.id === "water") battle.stamina += 0.018 * dt;
  if (isRage && battle.species.id === "forest") battle.distance += 0.018 * dt;

  battle.distance = clamp(battle.distance, 0, 145);
  battle.tension = clamp(battle.tension, 0, 110);
  battle.stamina = clamp(battle.stamina, 0, 100);
  battle.shake = isRage ? Math.sin(performance.now() / 40) * 8 : Math.sin(performance.now() / 180) * 3;

  if (battle.tension >= 100) {
    endBattle(false, "糸が限界を超えて切れた。暴れている時は少し待とう。");
  } else if (battle.distance >= 140) {
    endBattle(false, "ドラゴンに逃げられた。リールを鍛えると距離を詰めやすい。");
  } else if (battle.distance <= 0 || battle.stamina <= 0) {
    endBattle(true);
  }

  updateMeters();
}

function endBattle(success, failText = "") {
  const finished = battle;
  battle = null;
  setReeling(false);
  castButton.disabled = false;
  reelButton.disabled = true;

  if (!success) {
    gameMode = "ready";
    message.textContent = failText;
    return;
  }

  const key = `${finished.species.id}-${finished.rank.id}`;
  caught.add(key);
  materials[finished.species.material] += finished.rank.reward;
  message.textContent = `${finished.species.short}の${finished.rank.label}を釣り上げた！ ${finished.species.material}を${finished.rank.reward}個入手。`;
  gameMode = "ready";
  updateAll();
  maybeShowClear();
}

function maybeShowClear() {
  if (clearShown || caught.size < species.length * ranks.length) return;
  clearShown = true;
  gameMode = "clear";
  clearScreen.hidden = false;
}

function upgradeGear(key) {
  const item = gear[key];
  const cost = item.level + 1;
  if (materials[item.material] < cost || item.level >= 5) return;
  materials[item.material] -= cost;
  item.level += 1;
  message.textContent = `${item.name}をLv.${item.level}に強化した。${item.bonus}力が増した。`;
  updateAll();
}

function updateAll() {
  updateDragonPreview();
  updateGear();
  updateMaterials();
  updateCodex();
  updateMeters();
}

function updateDragonPreview() {
  document.querySelector("#dragonName").textContent = `${selectedSpecies.short}の${selectedRank.label}`;
  document.querySelector("#dragonFlavor").textContent = selectedSpecies.flavor;
  document.querySelector("#dragonTags").innerHTML = [
    selectedSpecies.trait,
    `好物: ${selectedSpecies.bait}`,
    `重要: ${selectedSpecies.weakness}`
  ].map((text) => `<span class="tag">${text}</span>`).join("");
}

function updateGear() {
  document.querySelector("#powerScore").textContent = `総合 ${Math.round(getGearScore())}`;
  const list = document.querySelector("#gearList");
  list.innerHTML = "";
  Object.entries(gear).forEach(([key, item]) => {
    const cost = item.level + 1;
    const maxed = item.level >= 5;
    const canUpgrade = !maxed && materials[item.material] >= cost;
    const row = document.createElement("div");
    row.className = "gear-item";
    row.innerHTML = `
      <div>
        <strong>${item.name} Lv.${item.level}</strong>
        <small>${item.stat}: ${item.level} / ${item.bonus}</small>
        <small>${maxed ? "最大強化" : `必要素材: ${item.material} x${cost}`}</small>
      </div>
      <button class="${canUpgrade ? "can-upgrade" : ""}" ${canUpgrade ? "" : "disabled"} type="button">
        強化
      </button>
    `;
    row.querySelector("button").addEventListener("click", () => upgradeGear(key));
    list.append(row);
  });
}

function updateMaterials() {
  const list = document.querySelector("#materialList");
  list.innerHTML = "";
  species.forEach((item) => {
    const row = document.createElement("div");
    row.className = "material-item";
    row.innerHTML = `
      <div>
        <strong>${item.material}</strong>
        <small>${item.name}から採取</small>
      </div>
      <span class="chip">${materials[item.material]}</span>
    `;
    list.append(row);
  });
}

function updateCodex() {
  document.querySelector("#catchCount").textContent = caught.size;
  document.querySelector("#codexProgress").textContent = `${caught.size} / ${species.length * ranks.length}`;
  const list = document.querySelector("#codexList");
  list.innerHTML = "";
  species.forEach((item) => {
    ranks.forEach((rank) => {
      const seen = caught.has(`${item.id}-${rank.id}`);
      const row = document.createElement("div");
      row.className = `codex-item ${seen ? "is-seen" : ""}`;
      row.innerHTML = `
        <div>
          <strong>${seen ? `${item.short}の${rank.label}` : "未発見の竜"}</strong>
          <small>${seen ? `${item.trait} / 素材: ${item.material}` : `${item.name} ${rank.label}`}</small>
        </div>
        <span class="chip">${seen ? "済" : "?"}</span>
      `;
      list.append(row);
    });
  });
}

function updateMeters() {
  setMeter("#distanceMeter", battle ? battle.distance : 100);
  setMeter("#tensionMeter", battle ? battle.tension : 0);
  setMeter("#staminaMeter", battle ? battle.stamina : 100);
}

function setMeter(selector, value) {
  const meter = document.querySelector(selector);
  meter.value = value;
  meter.setAttribute("value", String(Math.round(value)));
}

function tick(now) {
  const dt = Math.min(now - lastTime, 45);
  lastTime = now;
  bob += dt * 0.004;
  updateCasting(dt);
  updateBattle(dt);
  draw();
  requestAnimationFrame(tick);
}

function draw() {
  ctx.imageSmoothingEnabled = false;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, scene.width, scene.height);
  ctx.scale(scene.width / 720, scene.height / 460);
  drawSky();
  drawWater();
  drawDock();

  if (casting) {
    drawCastLine();
    drawCastingSplash();
    drawPhaseBadge(selectedSpecies, selectedRank);
    return;
  }

  if (battle) {
    const currentSpecies = battle.species;
    const currentRank = battle.rank;
    const x = battle.dragonX + battle.shake;
    const y = battle.dragonY + Math.sin(bob * 2) * 8;
    drawDragon(x, y, currentSpecies, currentRank, battle.phase);
    drawLineToDragon(x, y);
    drawPhaseBadge(currentSpecies, currentRank);
    return;
  }

  drawIdleFloat();
  drawPhaseBadge(selectedSpecies, selectedRank);
}

function drawSky() {
  const grad = ctx.createLinearGradient(0, 0, 0, 310);
  grad.addColorStop(0, "#121a33");
  grad.addColorStop(0.55, "#263a63");
  grad.addColorStop(1, "#466184");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, scene.width, scene.height);

  ctx.fillStyle = "#22314b";
  pixelRect(0, 224, 122, 62);
  pixelRect(108, 204, 145, 82);
  pixelRect(238, 236, 120, 50);
  pixelRect(506, 216, 142, 70);
  ctx.fillStyle = "#314465";
  pixelRect(46, 246, 142, 40);
  pixelRect(340, 230, 128, 56);
  pixelRect(600, 244, 120, 42);

  for (let i = 0; i < 42; i += 1) {
    const x = (i * 67 + Math.sin(bob + i) * 14) % scene.width;
    const y = 28 + (i * 37) % 170;
    ctx.fillStyle = i % 5 === 0 ? "#f1d45b" : "#edf3ff";
    pixelRect(x, y, i % 3 === 0 ? 2 : 3, i % 3 === 0 ? 2 : 3);
  }

  ctx.fillStyle = "#111827";
  pixelRect(0, 286, 720, 34);
  ctx.fillStyle = "#243249";
  pixelRect(0, 292, 720, 12);
}

function drawWater() {
  ctx.fillStyle = "#175b7e";
  ctx.fillRect(0, 316, scene.width, 144);
  ctx.fillStyle = "#2d8db4";
  for (let y = 324; y < 450; y += 10) {
    for (let x = -20; x < 760; x += 44) {
      if ((x + y) % 3 === 0) pixelRect(x + Math.sin(bob + y) * 8, y, 18, 2);
    }
  }
  ctx.fillStyle = "#65c9dc";
  for (let y = 332; y < 444; y += 22) {
    for (let x = -40; x < 760; x += 72) {
      pixelRect(x + Math.sin(bob + y) * 16, y, 34, 3);
    }
  }
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  pixelRect(418 + Math.sin(bob) * 18, 330, 108, 5);
}

function drawDock() {
  ctx.fillStyle = "#5b3a2b";
  pixelRect(28, 330, 190, 22);
  ctx.fillStyle = "#3f271d";
  for (let x = 32; x < 210; x += 30) pixelRect(x, 330, 8, 70);
  ctx.fillStyle = "#816044";
  pixelRect(50, 290, 62, 42);

  if (spritesReady) {
    drawSprite("adventurer", 38, 182, 130, 130);
    rodTip = { x: 135, y: 202 };
    return;
  }

  ctx.fillStyle = "#2b2430";
  pixelRect(58, 276, 34, 52);
  ctx.fillStyle = "#4b3140";
  pixelRect(47, 284, 22, 42);
  ctx.fillStyle = "#8c3f34";
  pixelRect(63, 294, 36, 12);
  ctx.fillStyle = "#d8a765";
  pixelRect(68, 253, 22, 24);
  ctx.fillStyle = "#473b2d";
  pixelRect(60, 246, 39, 10);
  pixelRect(70, 235, 22, 13);
  ctx.fillStyle = "#c99a55";
  pixelRect(75, 238, 16, 5);
  ctx.fillStyle = "#f4d19b";
  pixelRect(74, 260, 5, 3);
  ctx.fillStyle = "#152030";
  pixelRect(56, 326, 14, 32);
  pixelRect(86, 326, 14, 32);
  ctx.fillStyle = "#6e4a34";
  pixelRect(51, 354, 24, 8);
  pixelRect(83, 354, 24, 8);
  ctx.fillStyle = "#9fb4b8";
  pixelRect(95, 287, 14, 28);
  ctx.fillStyle = "#e4c06f";
  pixelRect(101, 284, 6, 31);
  rodTip = { x: 350, y: 120 };
}

function drawRod() {
  const castingLift = casting ? Math.sin(clamp(casting.time / 700, 0, 1) * Math.PI) * 54 : 0;
  const tipX = casting ? 360 + castingLift * 0.8 : 350;
  const tipY = battle && reeling ? 136 : 120 - castingLift;
  ctx.strokeStyle = "#d9b16b";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(106, 292);
  ctx.lineTo(196, 222 - castingLift * 0.25);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.fillStyle = "#d34d42";
  pixelRect(96, 290, 32, 10);
}

function drawCastLine() {
  const hookX = casting.hookX;
  const hookY = casting.hookY;
  ctx.strokeStyle = "#e8e1c5";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(rodTip.x, rodTip.y);
  ctx.quadraticCurveTo((rodTip.x + hookX) / 2, hookY - 100, hookX, hookY);
  ctx.stroke();

  ctx.fillStyle = "#fff2ba";
  pixelRect(hookX - 4, hookY - 7, 8, 14);
  ctx.fillStyle = "#d34d42";
  pixelRect(hookX - 5, hookY - 1, 10, 5);
  ctx.fillStyle = "#101521";
  pixelRect(hookX - 2, hookY + 7, 4, 8);
}

function drawCastingSplash() {
  if (!casting || casting.splash <= 0) return;
  const size = 24 + casting.splash * 34;
  ctx.strokeStyle = "#d8f5ff";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(casting.hookX, 338, size, size * 0.22, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#d8f5ff";
  pixelRect(casting.hookX - 34, 322 - casting.splash * 14, 8, 8);
  pixelRect(casting.hookX + 24, 318 - casting.splash * 20, 7, 7);
  pixelRect(casting.hookX + 4, 310 - casting.splash * 22, 6, 6);
}

function drawIdleFloat() {
  const x = 486 + Math.sin(bob) * 10;
  const y = 342 + Math.sin(bob * 2) * 3;
  ctx.strokeStyle = "#d8f5ff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(rodTip.x, rodTip.y);
  ctx.quadraticCurveTo(426, 242, x, y);
  ctx.stroke();
  ctx.fillStyle = "#fff2ba";
  pixelRect(x - 3, y - 12, 6, 18);
  ctx.fillStyle = "#d34d42";
  pixelRect(x - 4, y - 3, 8, 6);
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  pixelRect(x - 22, y + 10, 44, 2);
}

function drawSprite(frameKey, x, y, width, height) {
  const frame = spriteFrames[frameKey];
  if (!spritesReady || !frame) return;
  ctx.drawImage(spriteSheet, frame.x, frame.y, frame.w, frame.h, x, y, width, height);
}

function drawLineToDragon(x, y) {
  ctx.strokeStyle = battle && battle.tension > 72 ? "#e65b4f" : "#e8e1c5";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(rodTip.x, rodTip.y);
  ctx.lineTo(x - 54, y + 22);
  ctx.stroke();
}

function drawDragon(x, y, dragonSpecies, rank, phase) {
  if (spritesReady) {
    const frameScale = rank.power === 1 ? 0.26 : rank.power === 2 ? 0.34 : 0.42;
    const frame = spriteFrames[dragonSpecies.id];
    const width = frame.w * frameScale;
    const height = frame.h * frameScale;
    const lift = phase === "rage" ? Math.sin(bob * 8) * 4 : Math.sin(bob * 2) * 3;
    ctx.drawImage(spriteSheet, frame.x, frame.y, frame.w, frame.h, x - width * 0.5, y - height * 0.26 + lift, width, height);
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    pixelRect(x - width * 0.36, y + height * 0.58, width * 0.72, 3);
    if (phase === "tired") {
      ctx.fillStyle = "#d8f5ff";
      pixelRect(x - width * 0.25, y - height * 0.25, 12, 4);
      pixelRect(x - width * 0.1, y - height * 0.34, 18, 4);
    }
    return;
  }

  const scale = rank.power === 1 ? 2.6 : rank.power === 2 ? 3.25 : 4;
  const color = dragonSpecies.color;
  const dark = dragonSpecies.dark;
  const light = lighten(color, 34);
  const belly = "#f4d893";
  const outline = "#151821";
  const angry = phase === "rage";
  const wingLift = Math.sin(bob * 2.4) * scale;

  ctx.fillStyle = "rgba(0,0,0,0.25)";
  pixelRect(x - 72, y + 76, 144, 9);

  ctx.fillStyle = outline;
  pixelRect(x - 32 * scale, y + 11 * scale, 13 * scale, 8 * scale);
  pixelRect(x - 20 * scale, y + 5 * scale, 34 * scale, 16 * scale);
  pixelRect(x + 10 * scale, y + 1 * scale, 18 * scale, 12 * scale);
  pixelRect(x - 8 * scale, y - 9 * scale + wingLift, 17 * scale, 14 * scale);
  pixelRect(x + 1 * scale, y - 7 * scale - wingLift, 17 * scale, 12 * scale);
  pixelRect(x - 5 * scale, y + 19 * scale, 8 * scale, 10 * scale);
  pixelRect(x + 10 * scale, y + 18 * scale, 7 * scale, 9 * scale);

  ctx.fillStyle = dark;
  pixelRect(x - 31 * scale, y + 12 * scale, 12 * scale, 6 * scale);
  pixelRect(x - 19 * scale, y + 6 * scale, 32 * scale, 14 * scale);
  pixelRect(x + 11 * scale, y + 2 * scale, 16 * scale, 10 * scale);
  pixelRect(x - 7 * scale, y - 8 * scale + wingLift, 15 * scale, 12 * scale);
  pixelRect(x + 2 * scale, y - 6 * scale - wingLift, 15 * scale, 10 * scale);

  ctx.fillStyle = color;
  pixelRect(x - 28 * scale, y + 12 * scale, 10 * scale, 5 * scale);
  pixelRect(x - 17 * scale, y + 7 * scale, 29 * scale, 11 * scale);
  pixelRect(x + 10 * scale, y + 3 * scale, 15 * scale, 8 * scale);
  pixelRect(x - 5 * scale, y + 20 * scale, 6 * scale, 7 * scale);
  pixelRect(x + 10 * scale, y + 19 * scale, 5 * scale, 6 * scale);

  for (let i = 0; i < 5; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? light : dark;
    pixelRect(x + (-14 + i * 5) * scale, y + 8 * scale, 2 * scale, 2 * scale);
  }

  ctx.fillStyle = dark;
  pixelRect(x - 34 * scale, y + 14 * scale, 5 * scale, 4 * scale);
  pixelRect(x - 38 * scale, y + 16 * scale, 5 * scale, 3 * scale);
  pixelRect(x - 42 * scale, y + 18 * scale, 5 * scale, 2 * scale);

  ctx.fillStyle = light;
  pixelRect(x - 13 * scale, y + 7 * scale, 18 * scale, 3 * scale);
  pixelRect(x + 12 * scale, y + 3 * scale, 8 * scale, 3 * scale);
  pixelRect(x - 27 * scale, y + 11 * scale, 7 * scale, 2 * scale);

  ctx.fillStyle = belly;
  pixelRect(x - 10 * scale, y + 15 * scale, 17 * scale, 4 * scale);
  pixelRect(x + 8 * scale, y + 10 * scale, 9 * scale, 3 * scale);

  ctx.fillStyle = outline;
  pixelRect(x + 24 * scale, y + 8 * scale, 5 * scale, 2 * scale);
  ctx.fillStyle = "#fff8d6";
  pixelRect(x + 23 * scale, y + 10 * scale, 2 * scale, 2 * scale);
  pixelRect(x + 26 * scale, y + 10 * scale, 2 * scale, 2 * scale);

  ctx.fillStyle = "#ffe6ad";
  pixelRect(x + 22 * scale, y - 2 * scale, 3 * scale, 5 * scale);
  pixelRect(x + 14 * scale, y - 3 * scale, 3 * scale, 5 * scale);
  pixelRect(x - 3 * scale, y - 11 * scale + wingLift, 3 * scale, 4 * scale);
  pixelRect(x + 10 * scale, y - 9 * scale - wingLift, 3 * scale, 4 * scale);

  ctx.fillStyle = "#ffe6ad";
  pixelRect(x - 12 * scale, y + 2 * scale, 3 * scale, 5 * scale);
  pixelRect(x - 5 * scale, y + 1 * scale, 3 * scale, 5 * scale);
  pixelRect(x + 2 * scale, y + 1 * scale, 3 * scale, 5 * scale);

  ctx.fillStyle = "#fff8d6";
  pixelRect(x + 19 * scale, y + 5 * scale, 2 * scale, 2 * scale);
  ctx.fillStyle = angry ? "#ff2f2f" : "#101521";
  pixelRect(x + 20 * scale, y + 5 * scale, 1 * scale, 1 * scale);

  ctx.fillStyle = "rgba(255,255,255,0.18)";
  pixelRect(x - 54, y + 82, 108, 3);
  pixelRect(x - 38, y + 89, 78, 2);

  if (phase === "tired") {
    ctx.fillStyle = "#d8f5ff";
    pixelRect(x - 42, y - 16, 12, 4);
    pixelRect(x - 25, y - 26, 18, 4);
  }
}

function drawPhaseBadge(dragonSpecies, rank) {
  const text = battle
    ? battle.phase === "tired" ? "疲れた！巻け！" : "暴れている"
    : `${dragonSpecies.short}の${rank.label}`;
  ctx.fillStyle = "#111722";
  pixelRect(18, 18, 220, 38);
  ctx.strokeStyle = dragonSpecies.color;
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, 220, 38);
  ctx.fillStyle = "#fff4c2";
  ctx.font = "bold 20px Segoe UI, sans-serif";
  ctx.fillText(text, 32, 44);
}

function pixelRect(x, y, w, h) {
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function easeOut(value) {
  return 1 - Math.pow(1 - value, 3);
}

function lighten(hex, amount) {
  const raw = hex.replace("#", "");
  const channels = [0, 2, 4].map((start) => parseInt(raw.slice(start, start + 2), 16));
  return `#${channels.map((value) => clamp(value + amount, 0, 255).toString(16).padStart(2, "0")).join("")}`;
}

function resizeScene() {
  const rect = scene.getBoundingClientRect();
  const pixelRatio = Math.max(2, Math.min(window.devicePixelRatio || 1, 2));
  scene.width = Math.max(720, Math.round(rect.width * pixelRatio));
  scene.height = Math.max(460, Math.round(rect.height * pixelRatio));
}

init();
