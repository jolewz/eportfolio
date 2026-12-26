// The letter eye: a grid of letters whose colors form an eye that follows the mouse.

// ---------- Things to play with ----------
const IRIS_TEXT = "OLEVPAJU";            // letters in the colored part
const WHITE_TEXT = "wakeuptoreality";    // letters in the white part
const SKIN_TEXT = "abcdefghijklmnopqrstuvwxyz0123456789";
const FOLLOW_SPEED = 7;                  // higher = the eye reacts faster
const DIMMED = 0.16;                     // eye brightness behind your content (0 to 1)

const COLORS = {
  skin: ["#17171c", "#1f1f27", "#2a2933"],
  lid: ["#ff4d8d", "#ff7a5c"],
  white: ["#6d6a72", "#a5a19f", "#dedad0"],
  corner: ["#8a3f55"],
  // From the pupil outwards
  iris: ["#ffb52e", "#ffe14d", "#c6ff3d", "#3dffa2", "#25d5e8", "#3a86ff", "#5b3df5"],
  pupil: ["#1b1430"],
  shine: ["#ffffff"],
};

// ---------- Setup ----------
const canvas = document.getElementById("eye");
const ctx = canvas.getContext("2d");
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

let width, height, cellW, cellH, cols, rows;
let eye;          // position and size of the eye
let drawn = [];   // what each cell shows now, so only changed cells are redrawn
let shuffle = []; // random offset per cell, changed now and then to make letters flicker

const gaze = { x: 0, y: 0 };   // where the eye looks now, from -1 to 1
let pointer = null;            // where the mouse or finger is
let lastTouch = 0;
let nextBlink = 2500;
let blinkStart = -1;
let lastTime = 0;

function resize() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

  const navbar = document.querySelector(".navbar").offsetHeight;
  const size = Math.min(width * 0.44, (height - navbar) * 0.8);
  eye = { x: width / 2, y: navbar + (height - navbar) * 0.53, size };

  const font = Math.max(8, Math.min(15, size / 34));
  ctx.font = `600 ${font}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  cellW = font * 0.72;
  cellH = font * 1.08;
  cols = Math.ceil(width / cellW);
  rows = Math.ceil(height / cellH);

  drawn = new Array(cols * rows).fill("");
  shuffle = Array.from({ length: cols * rows }, () => Math.floor(Math.random() * 1000));
}

// A fixed "random" number from 0 to 1 for each cell
function noise(a, b) {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

const pick = (list, amount) =>
  list[Math.max(0, Math.min(list.length - 1, Math.floor(amount * list.length)))];

// ---------- Decide the letter and color of one cell ----------
function cellAt(col, row, open) {
  const i = row * cols + col;
  const grain = noise(col, row);
  const letter = (text) => text[(col + row * 3 + shuffle[i]) % text.length];

  // Position compared to the eye: x goes from -1 to 1 between its corners
  const x = ((col + 0.5) * cellW - eye.x) / eye.size;
  const y = ((row + 0.5) * cellH - eye.y) / eye.size;

  const curve = Math.max(0, 1 - x * x);
  const closed = 0.2 * curve; // where the lids meet in a blink
  const top = closed + (-0.55 * curve - closed) * open;
  const bottom = closed + (0.43 * curve - closed) * open;
  const edge = 0.035;

  if (Math.abs(x) > 1 || y < top || y > bottom) {
    const distance = y < top ? top - y : y - bottom;
    if (Math.abs(x) <= 1.02 && distance < edge) {
      return [letter(IRIS_TEXT), pick(COLORS.lid, (x + 1) / 2 + (grain - 0.5) * 0.5)];
    }
    // The fold above the upper lid
    const fold = -0.7 * Math.max(0, 1 - (x * x) / 1.25);
    if (Math.abs(x) < 1 && Math.abs(y - fold) < 0.022) {
      return [letter(SKIN_TEXT), "#6b3350"];
    }
    // Skin: letters get rarer further away from the eye
    if (grain < Math.hypot(x * 0.55, y * 0.7)) return null;
    return [letter(SKIN_TEXT), pick(COLORS.skin, noise(row, col))];
  }

  const irisX = x - gaze.x * 0.42;
  const irisY = y - gaze.y * 0.2 + 0.05;
  const radius = Math.hypot(irisX, irisY) / 0.37;

  if (radius < 1) {
    if (Math.hypot(irisX + 0.11, irisY + 0.13) < 0.055) {
      return [letter(IRIS_TEXT), COLORS.shine[0]];
    }
    if (radius < 0.4) return [letter(IRIS_TEXT), COLORS.pupil[0]];
    // Streaks that run outwards from the pupil
    const streak = Math.sin(Math.atan2(irisY, irisX) * 14) * 0.09;
    const amount = (radius - 0.4) / 0.6 + streak + (grain - 0.5) * 0.18;
    return [letter(IRIS_TEXT), pick(COLORS.iris, amount)];
  }

  // White of the eye: darker near the corners and under the upper lid
  if (Math.abs(x) > 0.8 && grain < 0.45) return [letter(WHITE_TEXT), COLORS.corner[0]];
  const light = 1.15 - Math.abs(x) * 0.8 - (y - top < 0.09 ? 0.4 : 0) + (grain - 0.5) * 0.4;
  return [letter(WHITE_TEXT), pick(COLORS.white, light)];
}

function draw(open) {
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const cell = cellAt(col, row, open);
      const key = cell ? cell[0] + cell[1] : "";
      const i = row * cols + col;
      if (drawn[i] === key) continue;
      drawn[i] = key;

      const left = col * cellW;
      const topEdge = row * cellH;
      ctx.save();
      ctx.beginPath();
      ctx.rect(left, topEdge, cellW, cellH);
      ctx.clip();
      ctx.clearRect(left, topEdge, cellW, cellH);
      if (cell) {
        ctx.fillStyle = cell[1];
        ctx.fillText(cell[0], left + cellW / 2, topEdge + cellH / 2);
      }
      ctx.restore();
    }
  }
}

// ---------- Movement ----------
function target(time) {
  if (pointer && !(lastTouch && time - lastTouch > 2500)) {
    const x = (pointer.x - eye.x) / (width / 2);
    const y = (pointer.y - eye.y) / (height / 2);
    const length = Math.max(1, Math.hypot(x, y));
    return { x: x / length, y: y / length };
  }
  // No mouse: look around slowly
  return { x: Math.sin(time / 1700) * 0.7, y: Math.sin(time / 2300) * 0.5 };
}

function blink(time) {
  if (blinkStart < 0 && time > nextBlink) blinkStart = time;
  if (blinkStart < 0) return 1;
  const progress = (time - blinkStart) / 260;
  if (progress >= 1) {
    blinkStart = -1;
    nextBlink = time + 2500 + Math.random() * 4500;
    return 1;
  }
  return Math.abs(1 - progress * 2);
}

function frame(time) {
  if (calm.matches) return;
  const seconds = Math.min(0.1, (time - lastTime) / 1000);
  lastTime = time;

  const goal = target(time);
  const step = 1 - Math.exp(-FOLLOW_SPEED * seconds);
  gaze.x += (goal.x - gaze.x) * step;
  gaze.y += (goal.y - gaze.y) * step;

  // Swap a few letters
  const swaps = Math.ceil(shuffle.length * 0.12 * seconds);
  for (let n = 0; n < swaps; n++) {
    shuffle[Math.floor(Math.random() * shuffle.length)] += 1 + Math.floor(Math.random() * 7);
  }

  draw(blink(time));
  requestAnimationFrame(frame);
}

// Visitors who ask their device for less motion get a still eye
function start() {
  if (calm.matches) {
    gaze.x = gaze.y = 0;
    draw(1);
  } else {
    lastTime = performance.now();
    requestAnimationFrame(frame);
  }
}

// Fade the eye while scrolling down, so the text stays readable
function fade() {
  const amount = Math.min(1, window.scrollY / (window.innerHeight * 0.6));
  canvas.style.opacity = 1 - amount * (1 - DIMMED);
}

window.addEventListener("mousemove", (event) => {
  // Phones send a fake mouse move after a tap, so skip those
  if (lastTouch && performance.now() - lastTouch < 1000) return;
  lastTouch = 0;
  pointer = { x: event.clientX, y: event.clientY };
});
for (const type of ["touchstart", "touchmove"]) {
  window.addEventListener(type, (event) => {
    lastTouch = performance.now();
    pointer = { x: event.touches[0].clientX, y: event.touches[0].clientY };
  }, { passive: true });
}
document.documentElement.addEventListener("mouseleave", () => { pointer = null; });
window.addEventListener("scroll", fade, { passive: true });
window.addEventListener("resize", () => {
  resize();
  if (calm.matches) draw(1);
});
calm.addEventListener("change", start);

resize();
fade();
start();
