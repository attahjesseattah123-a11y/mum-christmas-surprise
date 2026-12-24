const canvas = document.querySelector("#fireworks");
const context = canvas.getContext("2d", { alpha: true });
const opening = document.querySelector("#opening");
const welcome = document.querySelector("#welcome");
const nextStep = document.querySelector("#next-step");
const messageButton = document.querySelector("#message-button");
const letter = document.querySelector("#letter");
const closingSection = document.querySelector("#closing-section");
const letterParagraphs = letter.querySelectorAll(".letter-copy p");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

letterParagraphs.forEach((paragraph, index) => {
  paragraph.style.setProperty("--line-index", index);
});

const INTRO_DURATION = 8200;
const MAX_ACTIVE_SHELLS = 2;
const MAX_SPARKS = 260;
const TRAIL_POINTS = 7;
const introLaunches = [0, 560, 1280, 2140, 3500, 4800, 6100, 7350];

let width = 0;
let height = 0;
let pixelRatio = 1;
let shells = [];
let sparks = [];
let animationFrame = 0;
let animationRunning = false;
let introActive = !reducedMotion.matches;
let introElapsed = 0;
let visibleStartedAt = 0;
let nextLaunchAt = 0;
let introLaunchIndex = 0;
let closingCelebrationStarted = false;
let closingCelebrationPending = 0;

const colors = [
  { core: "rgb(255, 224, 156)", edge: "rgb(255, 186, 93)", trail: "rgba(255, 186, 93, .68)" },
  { core: "rgb(255, 239, 204)", edge: "rgb(217, 174, 105)", trail: "rgba(217, 174, 105, .68)" },
  { core: "rgb(255, 206, 206)", edge: "rgb(194, 61, 71)", trail: "rgba(194, 61, 71, .68)" }
];

function resizeCanvas() {
  const nextRatio = Math.min(window.devicePixelRatio || 1, 1.5);
  const nextWidth = window.innerWidth;
  const nextHeight = window.innerHeight;
  if (nextWidth === width && nextHeight === height && nextRatio === pixelRatio) return;

  width = nextWidth;
  height = nextHeight;
  pixelRatio = nextRatio;
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
}

function random(min, max) { return min + Math.random() * (max - min); }

function launchFirework(color) {
  if (shells.length >= MAX_ACTIVE_SHELLS) return;
  if (!color) {
    const roll = Math.random();
    color = roll < .62 ? colors[0] : roll < .86 ? colors[1] : colors[2];
  }

  const startY = height + 18;
  const targetY = random(height * .18, height * .48);
  shells.push({
    x: random(width * .18, width * .82),
    y: startY,
    targetY,
    velocity: -random(6.4, 8.1),
    gravity: .055,
    color,
    trail: new Float32Array(TRAIL_POINTS * 2),
    trailCount: 0,
    trailIndex: 0
  });
}

function burst(shell) {
  const available = MAX_SPARKS - sparks.length;
  const count = Math.min(available, Math.round(random(42, 58)));
  const offset = random(-.08, .08);
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + offset + random(-.022, .022);
    const speed = random(1.2, 3.8);
    sparks.push({
      x: shell.x,
      y: shell.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      gravity: .027,
      drag: random(.982, .99),
      life: random(52, 90),
      age: 0,
      radius: random(.8, 1.5),
      color: Math.random() < .76 ? shell.color.core : shell.color.edge,
      flash: false
    });
  }
  if (available > count) {
    sparks.push({ x: shell.x, y: shell.y, vx: 0, vy: 0, gravity: 0, drag: 1, life: 12, age: 0, radius: 8, color: shell.color.core, flash: true });
  }
}

function drawShell(shell) {
  const writeIndex = shell.trailIndex * 2;
  shell.trail[writeIndex] = shell.x;
  shell.trail[writeIndex + 1] = shell.y;
  shell.trailIndex = (shell.trailIndex + 1) % TRAIL_POINTS;
  if (shell.trailCount < TRAIL_POINTS) shell.trailCount++;

  context.beginPath();
  for (let i = 0; i < shell.trailCount; i++) {
    const pointIndex = ((shell.trailIndex - shell.trailCount + i + TRAIL_POINTS) % TRAIL_POINTS) * 2;
    if (i === 0) context.moveTo(shell.trail[pointIndex], shell.trail[pointIndex + 1]);
    else context.lineTo(shell.trail[pointIndex], shell.trail[pointIndex + 1]);
  }
  context.strokeStyle = shell.color.trail;
  context.lineWidth = 1.35;
  context.stroke();
  context.beginPath();
  context.arc(shell.x, shell.y, 1.7, 0, Math.PI * 2);
  context.fillStyle = shell.color.core;
  context.fill();
}

function drawSpark(spark) {
  const remaining = 1 - spark.age / spark.life;
  context.globalAlpha = spark.flash ? remaining * .3 : remaining;
  context.beginPath();
  context.arc(spark.x, spark.y, spark.flash ? spark.radius * remaining : spark.radius * (.65 + remaining * .35), 0, Math.PI * 2);
  context.fillStyle = spark.color;
  context.fill();
}

function finishIntroduction() {
  introActive = false;
  welcome.hidden = false;
  nextStep.hidden = false;
}

function animate(time) {
  context.globalCompositeOperation = "destination-out";
  context.globalAlpha = 1;
  context.fillStyle = "rgba(5, 13, 37, .2)";
  context.fillRect(0, 0, width, height);
  context.globalCompositeOperation = "lighter";

  for (let i = shells.length - 1; i >= 0; i--) {
    const shell = shells[i];
    shell.y += shell.velocity;
    shell.velocity += shell.gravity;
    drawShell(shell);
    if (shell.y <= shell.targetY || shell.velocity >= -.3) {
      burst(shell);
      shells.splice(i, 1);
    }
  }

  for (let i = sparks.length - 1; i >= 0; i--) {
    const spark = sparks[i];
    spark.x += spark.vx;
    spark.y += spark.vy;
    spark.vy += spark.gravity;
    spark.vx *= spark.drag;
    spark.vy *= spark.drag;
    spark.age++;
    drawSpark(spark);
    if (spark.age >= spark.life) sparks.splice(i, 1);
  }
  context.globalAlpha = 1;
  context.globalCompositeOperation = "source-over";

  if (closingCelebrationPending > 0 && shells.length < MAX_ACTIVE_SHELLS) {
    launchFirework(colors[0]);
    closingCelebrationPending--;
  }

  if (introActive) {
    const elapsed = introElapsed + time - visibleStartedAt;
    while (introLaunchIndex < introLaunches.length && elapsed >= introLaunches[introLaunchIndex]) {
      launchFirework();
      introLaunchIndex++;
    }
    if (elapsed >= INTRO_DURATION) {
      finishIntroduction();
      nextLaunchAt = time + 2800;
    }
  } else if (time >= nextLaunchAt) {
    launchFirework();
    nextLaunchAt = time + random(3500, 4800);
  }

  if (animationRunning) animationFrame = window.requestAnimationFrame(animate);
}

function runAnimation() {
  if (animationRunning || reducedMotion.matches || document.hidden) return;
  animationRunning = true;
  visibleStartedAt = performance.now();
  if (!introActive) nextLaunchAt = visibleStartedAt + 2200;
  animationFrame = window.requestAnimationFrame(animate);
}

function pauseAnimation() {
  if (!animationRunning) return;
  if (introActive) introElapsed += performance.now() - visibleStartedAt;
  animationRunning = false;
  window.cancelAnimationFrame(animationFrame);
  animationFrame = 0;
}

function handleVisibilityChange() {
  document.body.classList.toggle("page-hidden", document.hidden);
  if (document.hidden) pauseAnimation();
  else runAnimation();
}

function revealClosingSection() {
  if (closingCelebrationStarted) return;
  closingCelebrationStarted = true;
  closingSection.classList.add("is-visible");
  closingSection.setAttribute("aria-hidden", "false");
  if (!reducedMotion.matches) closingCelebrationPending = 2;
  if (closingObserver) closingObserver.disconnect();
}

let closingObserver = null;
if ("IntersectionObserver" in window) {
  closingObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting && entry.intersectionRatio >= .4) revealClosingSection();
    }
  }, { root: null, rootMargin: "0px 0px -5% 0px", threshold: [.4, .65] });
  closingObserver.observe(closingSection);
} else {
  window.addEventListener("scroll", () => {
    if (!closingCelebrationStarted && !closingSection.hidden && closingSection.getBoundingClientRect().top < window.innerHeight * .7) revealClosingSection();
  }, { passive: true });
}

window.addEventListener("resize", resizeCanvas, { passive: true });
document.addEventListener("visibilitychange", handleVisibilityChange);
reducedMotion.addEventListener?.("change", (event) => {
  if (event.matches) {
    pauseAnimation();
    introActive = false;
    closingCelebrationPending = 0;
    welcome.hidden = false;
    nextStep.hidden = false;
    context.clearRect(0, 0, width, height);
    shells = [];
    sparks = [];
  } else {
    nextLaunchAt = performance.now() + 1400;
    runAnimation();
  }
});

messageButton.addEventListener("click", () => {
  document.body.classList.add("letter-mode");
  welcome.hidden = true;
  letter.hidden = false;
  closingSection.hidden = false;
  letter.classList.add("is-open");
  opening.classList.add("letter-mode");
  opening.setAttribute("aria-labelledby", "letter-title");
  messageButton.setAttribute("aria-expanded", "true");
  window.scrollTo({ top: 0, behavior: reducedMotion.matches ? "auto" : "smooth" });
  letter.focus({ preventScroll: true });
});

resizeCanvas();
if (reducedMotion.matches) {
  welcome.hidden = false;
  nextStep.hidden = false;
}
else runAnimation();
