"use strict";

const animals = [
  ["fox", "🦊"], ["rabbit", "🐰"], ["bear", "🐻"], ["deer", "🦌"], ["owl", "🦉"],
  ["raccoon", "🦝"], ["hedgehog", "🦔"], ["squirrel", "🐿️"], ["frog", "🐸"], ["butterfly", "🦋"],
  ["wolf", "🐺"], ["panda", "🐼"], ["koala", "🐨"], ["tiger", "🐯"], ["lion", "🦁"],
  ["elephant", "🐘"], ["giraffe", "🦒"], ["zebra", "🦓"], ["monkey", "🐵"], ["gorilla", "🦍"],
  ["penguin", "🐧"], ["polar bear", "🐻‍❄️"], ["seal", "🦭"], ["whale", "🐳"], ["dolphin", "🐬"],
  ["octopus", "🐙"], ["turtle", "🐢"], ["crab", "🦀"], ["otter", "🦦"], ["beaver", "🦫"],
  ["duck", "🦆"], ["swan", "🦢"], ["flamingo", "🦩"], ["parrot", "🦜"], ["peacock", "🦚"],
  ["chicken", "🐔"], ["cow", "🐮"], ["pig", "🐷"], ["sheep", "🐑"], ["goat", "🐐"],
  ["horse", "🐴"], ["donkey", "🫏"], ["camel", "🐪"], ["kangaroo", "🦘"], ["sloth", "🦥"],
  ["skunk", "🦨"], ["badger", "🦡"], ["bison", "🦬"], ["hippo", "🦛"], ["rhino", "🦏"]
];

const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");
const startOverlay = document.querySelector("#start-overlay");
const winOverlay = document.querySelector("#win-overlay");
const keys = new Set();
const touch = new Set();
const width = canvas.width;
const height = canvas.height;
const planeLength = 0.66;
const sprite = document.createElement("canvas");
sprite.width = 128;
sprite.height = 128;
const spriteCtx = sprite.getContext("2d");
const hedge = document.createElement("canvas");
hedge.width = 256;
hedge.height = 256;
const hedgeCtx = hedge.getContext("2d");
const trailSpacing = 0.35;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let level = 0;
let maze;
let target;
let player;
let trail;
let trailCells;
let distanceSinceDot;
let playing = false;
let lastFrame = 0;
let celebration = null;

// A seeded generator keeps each level's maze consistent when revisiting it.
function randomForLevel(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function makeHedgeTexture() {
  const random = randomForLevel(48732);
  const colors = ["#315c38", "#3c6b3f", "#497a49", "#578b50", "#669656", "#76a360", "#88ad6a"];
  hedgeCtx.fillStyle = "#365f3a";
  hedgeCtx.fillRect(0, 12, 256, 244);
  for (let i = 0; i < 1600; i++) {
    const x = random() * 256;
    const y = 8 + random() * 256;
    const radius = 3 + random() * 7;
    const angle = random() * Math.PI;
    hedgeCtx.fillStyle = colors[Math.floor(random() * colors.length)];
    for (const offsetX of [-256, 0, 256]) {
      for (const offsetY of [-256, 0, 256]) {
        const leafX = x + offsetX;
        const leafY = y + offsetY;
        if (leafX < -radius || leafX > 256 + radius || leafY < -radius || leafY > 256 + radius) continue;
        hedgeCtx.beginPath();
        hedgeCtx.ellipse(leafX, leafY, radius, radius * 0.45, angle, 0, Math.PI * 2);
        hedgeCtx.fill();
      }
    }
  }
}

function makeMaze(levelNumber) {
  const cells = Math.min(5 + Math.floor(levelNumber / 4), 16);
  const size = cells * 2 + 1;
  const grid = Array.from({ length: size }, () => Array(size).fill(1));
  const random = randomForLevel(levelNumber + 12345);
  const stack = [[1, 1]];
  grid[1][1] = 0;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = [[2, 0], [-2, 0], [0, 2], [0, -2]].filter(([dx, dy]) => {
      const nx = x + dx;
      const ny = y + dy;
      return nx > 0 && ny > 0 && nx < size - 1 && ny < size - 1 && grid[ny][nx] === 1;
    });
    if (!options.length) {
      stack.pop();
      continue;
    }
    const [dx, dy] = options[Math.floor(random() * options.length)];
    grid[y + dy / 2][x + dx / 2] = 0;
    grid[y + dy][x + dx] = 0;
    stack.push([x + dx, y + dy]);
  }
  // The farthest reachable cell makes the animal a destination, not a random encounter.
  const queue = [[1, 1]];
  const seen = new Set(["1,1"]);
  let farthest = [1, 1];
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i];
    farthest = [x, y];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      const key = `${nx},${ny}`;
      if (grid[ny]?.[nx] === 0 && !seen.has(key)) {
        seen.add(key);
        queue.push([nx, ny]);
      }
    }
  }
  return { grid, target: { x: farthest[0] + 0.5, y: farthest[1] + 0.5 } };
}

function setLevel(nextLevel) {
  level = nextLevel;
  const generated = makeMaze(level);
  maze = generated.grid;
  target = generated.target;
  const initialAngle = maze[1][2] === 0 ? 0 : Math.PI / 2;
  player = { x: 1.5, y: 1.5, angle: initialAngle };
  trail = [{ x: player.x, y: player.y }];
  trailCells = new Set([`${Math.floor(player.x * 5)},${Math.floor(player.y * 5)}`]);
  distanceSinceDot = 0;
  const number = String(level + 1).padStart(2, "0");
  document.querySelector("#level-label").textContent = `LEVEL ${number}`;
  document.querySelector("#scene-level").textContent = `${number} / 50`;
  document.querySelector(".chapter-label strong").innerHTML = `${number} <i>/</i> 50`;
  document.querySelector("#animal-number").textContent = number;
  document.querySelector("#animal-icon").textContent = animals[level][1];
  document.querySelector("#animal-name").textContent = `The ${animals[level][0]}`;
  document.querySelector("#found-count").textContent = level;
  document.querySelector("#progress-fill").style.width = `${level / animals.length * 100}%`;
  spriteCtx.clearRect(0, 0, sprite.width, sprite.height);
  spriteCtx.font = "100px 'Segoe UI Emoji', 'Apple Color Emoji', sans-serif";
  spriteCtx.textAlign = "center";
  spriteCtx.textBaseline = "middle";
  spriteCtx.fillText(animals[level][1], 64, 68);
}

function isOpen(x, y) {
  return maze[Math.floor(y)]?.[Math.floor(x)] === 0;
}

function move(dx, dy) {
  const startX = player.x;
  const startY = player.y;
  const radius = 0.2;
  const nextX = player.x + dx;
  if (isOpen(nextX + radius, player.y + radius) && isOpen(nextX + radius, player.y - radius) &&
      isOpen(nextX - radius, player.y + radius) && isOpen(nextX - radius, player.y - radius)) {
    player.x = nextX;
  }
  const nextY = player.y + dy;
  if (isOpen(player.x + radius, nextY + radius) && isOpen(player.x - radius, nextY + radius) &&
      isOpen(player.x + radius, nextY - radius) && isOpen(player.x - radius, nextY - radius)) {
    player.y = nextY;
  }
  const movedX = player.x - startX;
  const movedY = player.y - startY;
  const distance = Math.hypot(movedX, movedY);
  if (distance === 0) return;
  let nextDot = trailSpacing - distanceSinceDot;
  while (nextDot <= distance) {
    const x = startX + movedX * nextDot / distance;
    const y = startY + movedY * nextDot / distance;
    const key = `${Math.floor(x * 5)},${Math.floor(y * 5)}`;
    if (!trailCells.has(key)) {
      trail.push({ x, y });
      trailCells.add(key);
    }
    nextDot += trailSpacing;
  }
  distanceSinceDot = trailSpacing - (nextDot - distance);
}

function update(dt) {
  if (!playing) return;
  const turn = (keys.has("arrowright") || keys.has("e") || touch.has("turnRight") ? 1 : 0) -
    (keys.has("arrowleft") || keys.has("q") || touch.has("turnLeft") ? 1 : 0);
  player.angle += turn * 2.2 * dt;
  const forward = (keys.has("w") || keys.has("arrowup") || touch.has("forward") ? 1 : 0) -
    (keys.has("s") || keys.has("arrowdown") || touch.has("backward") ? 1 : 0);
  const strafe = (keys.has("d") || touch.has("right") ? 1 : 0) -
    (keys.has("a") || touch.has("left") ? 1 : 0);
  const magnitude = Math.hypot(forward, strafe) || 1;
  const speed = 2.15 * dt / magnitude;
  const cos = Math.cos(player.angle);
  const sin = Math.sin(player.angle);
  move((cos * forward - sin * strafe) * speed, (sin * forward + cos * strafe) * speed);
  if (Math.hypot(player.x - target.x, player.y - target.y) < 0.55) finishLevel();
}

function finishLevel() {
  playing = false;
  keys.clear();
  touch.clear();
  const [name, icon] = animals[level];
  document.querySelector("#win-animal").textContent = icon;
  document.querySelector("#win-title").textContent = `Hello, ${name}!`;
  document.querySelector("#win-message").textContent = level === animals.length - 1
    ? "You found all 50 friends. What a wonderful wander!"
    : `You found the ${name}! Another little friend is waiting in the next maze.`;
  document.querySelector("#found-count").textContent = level + 1;
  document.querySelector("#progress-fill").style.width = `${(level + 1) / animals.length * 100}%`;
  document.querySelector("#next-button").firstChild.textContent = level === animals.length - 1 ? "Play again " : "Next adventure ";
  document.querySelector("#celebration-status").textContent = `You found the ${name}!`;
  const random = randomForLevel(level + 50000);
  const bursts = [[0.24, 0.32, 0], [0.74, 0.26, 0.35], [0.49, 0.42, 0.7]];
  celebration = {
    started: performance.now(),
    duration: reducedMotion.matches ? 600 : 2400,
    particles: bursts.flatMap(([x, y, delay]) => Array.from({ length: 28 }, (_, i) => ({
      x: x * width, y: y * height, delay,
      angle: i * Math.PI * 2 / 28 + random() * 0.15,
      speed: 65 + random() * 90,
      color: ["#ffe38b", "#fff5c9", "#f7b19c", "#c5e7a9", "#b8dce2"][i % 5]
    })))
  };
}

function renderCelebration(time) {
  const elapsed = (time - celebration.started) / 1000;
  ctx.fillStyle = "rgba(25, 45, 31, 0.3)";
  ctx.fillRect(0, 0, width, height);
  if (!reducedMotion.matches) {
    for (const particle of celebration.particles) {
      const age = elapsed - particle.delay;
      if (age < 0 || age > 1.5) continue;
      const fade = Math.min(1, (1.5 - age) * 2);
      const x = particle.x + Math.cos(particle.angle) * particle.speed * age;
      const y = particle.y + Math.sin(particle.angle) * particle.speed * age + 35 * age * age;
      ctx.globalAlpha = fade;
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(1.5, 4 - age * 1.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff9e6";
  ctx.font = "bold 18px sans-serif";
  ctx.fillText("A NEW FRIEND FOUND!", width / 2, height * 0.68);
}

function render() {
  const sky = ctx.createLinearGradient(0, 0, 0, height / 2);
  sky.addColorStop(0, "#abc9b3");
  sky.addColorStop(1, "#e1e6ca");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height / 2);
  const ground = ctx.createLinearGradient(0, height / 2, 0, height);
  ground.addColorStop(0, "#c7c7a2");
  ground.addColorStop(1, "#8d9b74");
  ctx.fillStyle = ground;
  ctx.fillRect(0, height / 2, width, height / 2);

  const dirX = Math.cos(player.angle);
  const dirY = Math.sin(player.angle);
  const planeX = -dirY * planeLength;
  const planeY = dirX * planeLength;
  const depths = new Float32Array(width);
  for (let x = 0; x < width; x++) {
    const cameraX = 2 * x / width - 1;
    const rayX = dirX + planeX * cameraX;
    const rayY = dirY + planeY * cameraX;
    let mapX = Math.floor(player.x);
    let mapY = Math.floor(player.y);
    const deltaX = Math.abs(1 / rayX);
    const deltaY = Math.abs(1 / rayY);
    const stepX = rayX < 0 ? -1 : 1;
    const stepY = rayY < 0 ? -1 : 1;
    let sideX = (rayX < 0 ? player.x - mapX : mapX + 1 - player.x) * deltaX;
    let sideY = (rayY < 0 ? player.y - mapY : mapY + 1 - player.y) * deltaY;
    let side = 0;
    while (true) {
      if (sideX < sideY) {
        sideX += deltaX; mapX += stepX; side = 0;
      } else {
        sideY += deltaY; mapY += stepY; side = 1;
      }
      if (maze[mapY]?.[mapX] !== 0) break;
    }
    const distance = Math.max(0.01, side === 0 ? sideX - deltaX : sideY - deltaY);
    depths[x] = distance;
    const wallHeight = Math.min(height * 4, height / distance);
    const top = (height - wallHeight) / 2;
    const hit = side === 0 ? player.y + distance * rayY : player.x + distance * rayX;
    const texture = hit - Math.floor(hit);
    const textureX = Math.floor(texture * hedge.width);
    ctx.drawImage(hedge, textureX, 0, 1, hedge.height, x, top, 1, wallHeight);
    const shade = Math.min(0.52, distance * 0.06 + (side ? 0.12 : 0));
    ctx.fillStyle = `rgba(25, 50, 30, ${shade})`;
    ctx.fillRect(x, top + wallHeight * 0.06, 1, wallHeight * 0.94);
  }

  const inverse = 1 / (planeX * dirY - dirX * planeY);
  for (const dot of trail) {
    const dx = dot.x - player.x;
    const dy = dot.y - player.y;
    const depth = inverse * (-planeY * dx + planeX * dy);
    if (depth <= 0.2) continue;
    const sideways = inverse * (dirY * dx - dirX * dy);
    const screenX = width / 2 * (1 + sideways / depth);
    const screenY = height / 2 + height * 0.5 / depth;
    const radiusX = Math.min(60, height * 0.055 / depth);
    const radiusY = Math.min(30, height * 0.027 / (depth * depth));
    if (screenX + radiusX < 0 || screenX - radiusX >= width || screenY - radiusY >= height) continue;

    // Clip each dot against the wall depths so it cannot show through a hedge.
    ctx.save();
    ctx.beginPath();
    for (let x = Math.max(0, Math.floor(screenX - radiusX)); x < Math.min(width, Math.ceil(screenX + radiusX)); x++) {
      if (depth < depths[x]) ctx.rect(x, screenY - radiusY, 1, radiusY * 2);
    }
    ctx.clip();
    ctx.beginPath();
    ctx.ellipse(screenX, screenY, radiusX, radiusY, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#f7e7a9";
    ctx.fill();
    ctx.strokeStyle = "#a18f61";
    ctx.lineWidth = Math.max(1, radiusX * 0.1);
    ctx.stroke();
    ctx.restore();
  }

  const spriteX = target.x - player.x;
  const spriteY = target.y - player.y;
  const transformX = inverse * (dirY * spriteX - dirX * spriteY);
  const transformY = inverse * (-planeY * spriteX + planeX * spriteY);
  if (transformY > 0.1) {
    const screenX = Math.floor(width / 2 * (1 + transformX / transformY));
    const spriteSize = Math.min(height * 3, height * 0.65 / transformY);
    const left = Math.floor(screenX - spriteSize / 2);
    const top = Math.floor(height / 2 + height * 0.25 / transformY - spriteSize);
    const start = Math.max(0, left);
    const end = Math.min(width, Math.ceil(left + spriteSize));
    for (let x = start; x < end; x++) {
      if (transformY < depths[x]) {
        const sourceX = Math.floor((x - left) / spriteSize * 128);
        ctx.drawImage(sprite, sourceX, 0, 1, 128, x, top, 1, spriteSize);
      }
    }
  }
}

function frame(time) {
  const dt = lastFrame ? Math.min((time - lastFrame) / 1000, 0.05) : 0;
  lastFrame = time;
  update(dt);
  render();
  if (celebration) {
    if (time - celebration.started >= celebration.duration) {
      celebration = null;
      winOverlay.classList.remove("hidden");
      document.querySelector("#next-button").focus();
    } else {
      renderCelebration(time);
    }
  }
  requestAnimationFrame(frame);
}

document.addEventListener("keydown", event => {
  const key = event.key.toLowerCase();
  if (["w", "a", "s", "d", "q", "e", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
    if (playing) event.preventDefault();
    keys.add(key);
  }
});
document.addEventListener("keyup", event => keys.delete(event.key.toLowerCase()));
window.addEventListener("blur", () => { keys.clear(); touch.clear(); });
document.querySelector("#start-button").addEventListener("click", () => {
  startOverlay.classList.add("hidden");
  keys.clear();
  playing = true;
});
document.querySelector("#next-button").addEventListener("click", () => {
  setLevel((level + 1) % animals.length);
  winOverlay.classList.add("hidden");
  document.querySelector("#celebration-status").textContent = "";
  playing = true;
});
document.querySelectorAll("[data-control]").forEach(button => {
  const control = button.dataset.control;
  button.addEventListener("pointerdown", event => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    touch.add(control);
  });
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) {
    button.addEventListener(name, () => touch.delete(control));
  }
});

makeHedgeTexture();
const requestedLevel = new URLSearchParams(window.location.search).get("level");
let startingLevel = 0;
if (requestedLevel !== null) {
  const number = Number(requestedLevel);
  if (/^\d+$/.test(requestedLevel) && Number.isInteger(number) && number >= 1 && number <= animals.length) {
    startingLevel = number - 1;
  } else {
    console.warn(`Invalid level "${requestedLevel}": expected an integer from 1 to ${animals.length}. Starting at level 1.`);
  }
}
setLevel(startingLevel);
requestAnimationFrame(frame);
