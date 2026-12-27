// ============================================================
// AINU AUDIOVISUAL ESSAY
// ============================================================

const CONFIG = {
  // Audio
  audioFile: "ainu_sample.mp3",
  analyserFFTSize: 2048,
  noiseFloor: 0.025,
  initialRunningMax: 0.12,
  runningMaxDecay: 0.995,
  featureSmoothing: 0.12,

  // Canvas
  background: 5,
  trailAlpha: 20,
  particleColour: 245,
  minimumAlpha: 18,
  maximumAlpha: 150,
  count: 1800,

  // Performance
  performanceThreshold: 20,
  performanceCheckFrames: 120,
  performanceReduction: 0.85,
  minimumParticleCount: 400,

  // Particle size
  minimumSize: 1.5,
  maximumSize: 4,
  sizeBoost: 0.9,
  lowSizeBoost: 0.7,

  // Particle movement
  noiseScale: 0.002,
  noiseTimeScale: 0.003,
  minimumFlowForce: 0.05,
  audioFlowForce: 0.3,
  maximumVelocity: 6,
  velocityDamping: 0.96,
  highJitter: 0.1,
  centrePull: 0,
  boundaryPull: 0.003,

  // Field size
  baseRadius: 0.4,
  levelExpansion: 0.12,
  lowExpansion: 0.22,
  minimumRadius: 0.3,

  // Particle initialization
  randomSeed: 4217,
  initialVelocity: 0.5,

  // Interface
  progressX: 40,
  progressY: 0.75,
  progressHeight: 4,
  textColour: 235,
  mutedColour: 120,
  buttonPadding: 12,
  buttonSpacing: 12,
  titleSize: 40,
  subtitleSize: 25,
  labelSize: 20,

  // Katakana text targets
  kanaFont: '"Noto Sans JP", "Yu Gothic", sans-serif',
  kanaMaximumFontSize: 110,
  kanaMinimumFontSize: 40,
  kanaWidthRatio: 0.90,
  kanaHeightRatio: 0.55,
  kanaVerticalPosition: 0.50,
  kanaSampleStep: 2,
  kanaGhostAlpha: 20,
  kanaSteeringForce: 0.9,

  // Playback cycle
  playbackCycles: 3,
  endTolerance: 0.15,

  // English text targets
  englishFont: "Arial, sans-serif",
  englishMaximumFontSize: 70,
  englishMinimumFontSize: 30,
  englishWidthRatio: 0.82,
  englishHeightRatio: 0.42,
  englishVerticalPosition: 0.50,
  englishSampleStep: 2,
  englishSteeringForce: 1
};


// ============================================================
// GLOBAL VARIABLES
// ============================================================

let song;
let audioAnalyzer;
let particleSystem;

let playButton;
let restartButton;

let audioLoaded = false;
let audioError = false;
let isPlaying = false;
let experienceStarted = false;

// Playback clock
let playOffset = 0;
let playStartMillis = 0;

// 0 = free particles, 1 = katakana, 2 = English
let playbackMode = 0;

// Katakana transcription segments
const KANA_SEGMENTS = [
  { start: 0, end: 4, kana: "シㇼクンネ カ キ. (ル) ルㇷ゚ネ マッ イエシㇰナㇰ ワ" },
  { start: 4, end: 8, kana: "ヤイシトマアン ペ ネ クス シㇼカムアン ワ ナニ" },
  { start: 8, end: 12, kana: "イエシㇰナㇰ ワ アイヌ フㇺ アㇱ ペコㇿ ヤイヌアン ワ ソイネアン ア、" },
  { start: 12, end: 16, kana: "ネㇷ゚ カ アヌ ワ, アヌカㇻ フミ カ イサㇺ. セコㇿ ハウェアン ヒ クス" },
  { start: 16, end: 20, kana: "ヤイシトマ トゥラ オリパㇰ トゥラ ネ コㇿカ" },
  { start: 20, end: 24, kana: "エキㇺネアン ア ㇷ゚, オムケナン ペコㇿ ネ ヒネ" },
  { start: 24, end: 27, kana: "トゥ イウォㇿ イカ (レウウォ, エ) レ イウォㇿ イカ" },
  { start: 27, end: 32, kana: "アㇷ゚カサン アイネ タン ポロ コタン ニㇱパ コタン オワッカクナイ" },
  { start: 32, end: 37, kana: "ナイ(セ) セㇺ サマ アクㇱ ヒ タ タネ ト ノㇱキ アッカリ" }
];

// English translation segments
const ENG_SEGMENTS = [
  { start: 0, end: 4, text: "Even after night fell, I was still there. The old woman did not see me," },
  { start: 4, end: 8, text: "and I, too ashamed to show myself, lay flat on the ground, so at first" },
  { start: 8, end: 12, text: "she did not catch sight of me. \"I thought I sensed someone, so I came outside," },
  { start: 12, end: 16, text: "but I can't seem to hear or see anything,\" she said." },
  { start: 16, end: 20, text: "So I spoke: \"I am ashamed, and I humbly beg your pardon, but" },
  { start: 20, end: 24, text: "I went into the mountains, but found no hope of a catch." },
  { start: 24, end: 27, text: "I crossed two ridges, then crossed three," },
  { start: 27, end: 32, text: "and walking on, I reached a stream that waters this great, wealthy village," },
  { start: 32, end: 37, text: "And I passed a storehouse just as the sun had dipped halfway past its peak.\"" }
];

let activeKanaSegmentIndex = -1;
let activeEngSegmentIndex = -1;
let textTargetCache = new Map();
let currentKanaGraphic = null;

// Prevent manual stops from triggering the natural-end handler
let ignoreNextStopEvent = false;


// ============================================================
// SETUP
// ============================================================

async function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  background(CONFIG.background);
  textFont("sans-serif");
  textAlign(CENTER, CENTER);

  try {
    song = await loadSound(CONFIG.audioFile);
    audioLoaded = true;
    console.log("Audio loaded successfully.");
  } catch (error) {
    audioError = true;
    console.error("Audio loading error:", error);
  }

  if (audioLoaded) {
    audioAnalyzer = new AudioAnalyzer(song);
    song.node.onstop = handleAudioStop;
  }

  particleSystem = new ParticleSystem(CONFIG.count);
  createControls();
}


// ============================================================
// AUDIO ANALYZER
// ============================================================

class AudioAnalyzer {
  constructor(sound) {
    this.context = sound.output.context;
    this.analyser = this.context.createAnalyser();
    this.analyser.fftSize = CONFIG.analyserFFTSize;
    this.analyser.smoothingTimeConstant = 0;

    sound.output.connect(this.analyser);

    this.frequencyData = new Uint8Array(
      this.analyser.frequencyBinCount
    );

    this.timeData = new Uint8Array(
      this.analyser.fftSize
    );

    this.maxima = {
      low: CONFIG.initialRunningMax,
      mid: CONFIG.initialRunningMax,
      high: CONFIG.initialRunningMax,
      level: CONFIG.initialRunningMax
    };

    this.features = {
      low: 0,
      mid: 0,
      high: 0,
      level: 0
    };
  }

  getBandEnergy(minFrequency, maxFrequency) {
    let binWidth =
      this.context.sampleRate / this.analyser.fftSize;

    let startBin = floor(minFrequency / binWidth);
    let endBin = ceil(maxFrequency / binWidth);

    startBin = constrain(
      startBin,
      0,
      this.frequencyData.length - 1
    );

    endBin = constrain(
      endBin,
      startBin + 1,
      this.frequencyData.length
    );

    let total = 0;
    let count = 0;

    for (let i = startBin; i < endBin; i++) {
      total += this.frequencyData[i];
      count++;
    }

    return count > 0
      ? total / count / 255
      : 0;
  }

  getRMS() {
    let sum = 0;

    for (let i = 0; i < this.timeData.length; i++) {
      let sample = (this.timeData[i] - 128) / 128;
      sum += sample * sample;
    }

    return sqrt(sum / this.timeData.length);
  }

  normalize(value, featureName) {
    let maximum = this.maxima[featureName];

    maximum = max(
      value,
      maximum * CONFIG.runningMaxDecay
    );

    this.maxima[featureName] = maximum;

    let adjusted = max(
      0,
      value - CONFIG.noiseFloor
    );

    let range = max(
      0.001,
      maximum - CONFIG.noiseFloor
    );

    return constrain(adjusted / range, 0, 1);
  }

  update() {
    this.analyser.getByteFrequencyData(this.frequencyData);
    this.analyser.getByteTimeDomainData(this.timeData);

    let rawLow = this.getBandEnergy(80, 300);
    let rawMid = this.getBandEnergy(300, 2000);
    let rawHigh = this.getBandEnergy(2000, 8000);
    let rawLevel = this.getRMS();

    let targetLow = this.normalize(rawLow, "low");
    let targetMid = this.normalize(rawMid, "mid");
    let targetHigh = this.normalize(rawHigh, "high");
    let targetLevel = this.normalize(rawLevel, "level");

    let smoothing = CONFIG.featureSmoothing;

    this.features.low = lerp(
      this.features.low,
      targetLow,
      smoothing
    );

    this.features.mid = lerp(
      this.features.mid,
      targetMid,
      smoothing
    );

    this.features.high = lerp(
      this.features.high,
      targetHigh,
      smoothing
    );

    this.features.level = lerp(
      this.features.level,
      targetLevel,
      smoothing
    );

    return this.features;
  }
}


// ============================================================
// PARTICLE CLASS
// ============================================================

class Particle {
  constructor() {
    let centre = createVector(width / 2, height / 2);
    let angle = random(TWO_PI);

    let radius = random(
      0,
      min(width, height) * CONFIG.baseRadius
    );

    this.pos = createVector(
      centre.x + cos(angle) * radius,
      centre.y + sin(angle) * radius
    );

    this.vel = p5.Vector.random2D().mult(
      CONFIG.initialVelocity
    );

    this.acc = createVector(0, 0);

    this.size = random(
      CONFIG.minimumSize,
      CONFIG.maximumSize
    );

    this.seed = random(10000);
    this.alpha = CONFIG.maximumAlpha;
    this.target = null;
  }

  applyForce(force) {
    this.acc.add(force);
  }

  update(features) {
    let centre = createVector(width / 2, height / 2);

    // Perlin noise flow
    let angle = noise(
      this.pos.x * CONFIG.noiseScale + this.seed,
      this.pos.y * CONFIG.noiseScale,
      frameCount * CONFIG.noiseTimeScale
    ) * TWO_PI * 4;

    angle += features.mid * PI;

    // Sound-driven movement
    let flowForce =
      CONFIG.minimumFlowForce +
      CONFIG.audioFlowForce * features.level;

    let flow = p5.Vector.fromAngle(angle);
    flow.mult(flowForce);
    this.applyForce(flow);

    // High-frequency jitter
    let jitterX = random(-1, 1);
    let jitterY = random(-1, 1);

    let jitter = createVector(jitterX, jitterY);

    jitter.mult(CONFIG.highJitter * features.high);
    this.applyForce(jitter);

    // Central pull
    let toCentre = p5.Vector.sub(centre, this.pos);
    let distfoo = toCentre.mag();

    toCentre.normalize();
    toCentre.mult(CONFIG.centrePull);
    this.applyForce(toCentre);

    // Field boundary
    let fieldRadius =
      min(width, height) *
      (
        CONFIG.baseRadius +
        features.level * CONFIG.levelExpansion +
        features.low * CONFIG.lowExpansion
      );

    fieldRadius = max(
      fieldRadius,
      min(width, height) * CONFIG.minimumRadius
    );

    if (distfoo > fieldRadius) {
      let boundaryForce = p5.Vector.sub(
        centre,
        this.pos
      );

      boundaryForce.normalize();
      boundaryForce.mult(CONFIG.boundaryPull);
      this.applyForce(boundaryForce);
    }

    // Text target steering
    if ((playbackMode === 1 || playbackMode === 2) && this.target) {
      let desired = p5.Vector.sub(this.target, this.pos);
      desired.setMag(CONFIG.maximumVelocity);
      desired.sub(this.vel);

      let steeringStrength = playbackMode === 1
        ? CONFIG.kanaSteeringForce
        : CONFIG.englishSteeringForce;

      desired.limit(steeringStrength);
      this.applyForce(desired);
    }

    // Velocity and damping
    this.vel.mult(CONFIG.velocityDamping);
    this.vel.add(this.acc);
    this.vel.limit(CONFIG.maximumVelocity);
    this.pos.add(this.vel);
    this.acc.mult(0);

    // Particle opacity
    let targetAlpha = lerp(
      CONFIG.minimumAlpha,
      CONFIG.maximumAlpha,
      features.level
    );

    targetAlpha += features.high * 35;

    this.alpha = lerp(
      this.alpha,
      constrain(
        targetAlpha,
        CONFIG.minimumAlpha,
        CONFIG.maximumAlpha
      ),
      0.08
    );
  }

  display(features) {
    let displaySize = this.size * (
      1 +
      features.level * CONFIG.sizeBoost +
      features.low * CONFIG.lowSizeBoost
    );

    let brightfoo = constrain(
      CONFIG.particleColour + features.high * 10,
      0,
      255
    );

    noStroke();
    fill(brightfoo, this.alpha);

    ellipse(
      this.pos.x,
      this.pos.y,
      displaySize,
      displaySize
    );
  }

  checkBounds() {
    let margin = CONFIG.maximumSize * 4;

    if (
      this.pos.x < -margin ||
      this.pos.x > width + margin ||
      this.pos.y < -margin ||
      this.pos.y > height + margin
    ) {
      let centre = createVector(width / 2, height / 2);

      this.pos = centre.add(
        p5.Vector.random2D().mult(
          min(width, height) * CONFIG.baseRadius
        )
      );

      this.vel.mult(0);
    }
  }
}


// ============================================================
// PARTICLE SYSTEM
// ============================================================

class ParticleSystem {
  constructor(count) {
    this.particles = [];
    this.createParticles(count);
  }

  createParticles(count) {
    for (let i = 0; i < count; i++) {
      this.particles.push(new Particle());
    }
  }

  update(features) {
    for (let particle of this.particles) {
      particle.update(features);
      particle.checkBounds();
    }
  }

  display(features) {
    for (let particle of this.particles) {
      particle.display(features);
    }
  }

  reduceCount() {
    let oldCount = this.particles.length;

    let newCount = max(
      CONFIG.minimumParticleCount,
      floor(oldCount * CONFIG.performanceReduction)
    );

    if (newCount >= oldCount) {
      return;
    }

    this.particles.splice(
      newCount,
      oldCount - newCount
    );

    console.warn(
      "Performance adjustment:",
      oldCount,
      "particles reduced to",
      newCount
    );
  }
}


// ============================================================
// KATAKANA TARGET GENERATION
// ============================================================

function getSegmentIndex(time) {
  for (let i = 0; i < KANA_SEGMENTS.length; i++) {
    if (
      time >= KANA_SEGMENTS[i].start &&
      time < KANA_SEGMENTS[i].end
    ) {
      return i;
    }
  }

  if (time >= KANA_SEGMENTS[KANA_SEGMENTS.length - 1].start) {
    return KANA_SEGMENTS.length - 1;
  }

  return -1;
}

function createKanaGraphic(kana) {
  let graphic = createGraphics(width, height);

  graphic.pixelDensity(1);
  graphic.clear();
  graphic.textFont(CONFIG.kanaFont);
  graphic.textAlign(CENTER, CENTER);
  graphic.fill(255);
  graphic.noStroke();

  let size = CONFIG.kanaMaximumFontSize;
  let maxWidth = width * CONFIG.kanaWidthRatio;
  let maxHeight = height * CONFIG.kanaHeightRatio;

  graphic.textSize(size);

  let measuredWidth = graphic.textWidth(kana);

  if (measuredWidth > maxWidth && measuredWidth > 0) {
    size *= maxWidth / measuredWidth;
  }

  size = min(size, maxHeight);
  size = max(size, CONFIG.kanaMinimumFontSize);

  graphic.textSize(size);

  measuredWidth = graphic.textWidth(kana);

  if (measuredWidth > maxWidth && measuredWidth > 0) {
    size *= maxWidth / measuredWidth;
    graphic.textSize(size);
  }

  graphic.text(
    kana,
    width / 2,
    height * CONFIG.kanaVerticalPosition
  );

  return graphic;
}

function sampleKanaTargets(graphic) {
  graphic.loadPixels();

  let points = [];
  let stepfoo = CONFIG.kanaSampleStep;

  for (let y = 0; y < graphic.height; y += stepfoo) {
    for (let x = 0; x < graphic.width; x += stepfoo) {
      let pixelIndex = (y * graphic.width + x) * 4;
      let alphafoo = graphic.pixels[pixelIndex + 3];
      let brightfoo = graphic.pixels[pixelIndex];

      if (alphafoo > 100 && brightfoo > 100) {
        points.push({ x: x, y: y });
      }
    }
  }

  shuffle(points, true);

  let limit = particleSystem
    ? particleSystem.particles.length
    : CONFIG.count;

  if (points.length > limit) {
    points.length = limit;
  }

  return points;
}

function activateKanaSegment(index) {
  if (
    index < 0 ||
    index >= KANA_SEGMENTS.length ||
    !particleSystem
  ) {
    clearParticleTargets();
    activeKanaSegmentIndex = -1;
    currentKanaGraphic = null;
    return;
  }

  if (index === activeKanaSegmentIndex) {
    return;
  }

  activeKanaSegmentIndex = index;

  let cacheKey = index + "_" + width + "x" + height;
  let targets = textTargetCache.get(cacheKey);

  currentKanaGraphic = createKanaGraphic(
    KANA_SEGMENTS[index].kana
  );

  if (!targets) {
    targets = sampleKanaTargets(currentKanaGraphic);
    textTargetCache.set(cacheKey, targets);
  }

  if (targets.length === 0) {
    clearParticleTargets();
    console.warn("No katakana target pixels were sampled. Check the font.");
    return;
  }

  let particles = particleSystem.particles;

  for (let i = 0; i < particles.length; i++) {
    let pointfoo = targets[i % targets.length];
    particles[i].target = createVector(pointfoo.x, pointfoo.y);
  }
}

function clearParticleTargets() {
  if (!particleSystem) return;

  for (let particle of particleSystem.particles) {
    particle.target = null;
  }
}

function updateKanaTargets(currentTime) {
  if (playbackMode !== 1) {
    if (playbackMode === 0 && activeKanaSegmentIndex !== -1) {
      clearParticleTargets();
      activeKanaSegmentIndex = -1;
      currentKanaGraphic = null;
    }

    return;
  }

  let nextIndex = getSegmentIndex(currentTime);

  if (nextIndex !== activeKanaSegmentIndex) {
    activateKanaSegment(nextIndex);
  }
}

function drawKanaGhost() {
  if (
    playbackMode !== 1 ||
    !currentKanaGraphic ||
    activeKanaSegmentIndex < 0
  ) {
    return;
  }

  push();
  tint(255, CONFIG.kanaGhostAlpha);
  image(currentKanaGraphic, 0, 0);
  noTint();
  pop();
}


// ============================================================
// ENGLISH TEXT TARGET GENERATION
// ============================================================

function getEnglishSegmentIndex(time) {
  for (let i = 0; i < ENG_SEGMENTS.length; i++) {
    if (
      time >= ENG_SEGMENTS[i].start &&
      time < ENG_SEGMENTS[i].end
    ) {
      return i;
    }
  }

  if (time >= ENG_SEGMENTS[ENG_SEGMENTS.length - 1].start) {
    return ENG_SEGMENTS.length - 1;
  }

  return -1;
}

function wrapEnglishText(graphic, sentence, maximumWidth) {
  let words = sentence.split(" ");
  let lines = [];
  let currentLine = "";

  for (let word of words) {
    let candidate = currentLine.length > 0
      ? currentLine + " " + word
      : word;

    if (
      graphic.textWidth(candidate) > maximumWidth &&
      currentLine.length > 0
    ) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = candidate;
    }
  }

  if (currentLine.length > 0) {
    lines.push(currentLine);
  }

  return lines;
}

function createEnglishGraphic(sentence) {
  let graphic = createGraphics(width, height);

  graphic.pixelDensity(1);
  graphic.clear();
  graphic.textFont(CONFIG.englishFont);
  graphic.textAlign(CENTER, CENTER);
  graphic.fill(255);
  graphic.noStroke();

  let maximumWidth = width * CONFIG.englishWidthRatio;
  let maximumHeight = height * CONFIG.englishHeightRatio;
  let fontSize = CONFIG.englishMaximumFontSize;
  let lines = [];

  while (fontSize >= CONFIG.englishMinimumFontSize) {
    graphic.textSize(fontSize);

    lines = wrapEnglishText(
      graphic,
      sentence,
      maximumWidth
    );

    let lineHeight = fontSize * 1.35;
    let totalHeight = lines.length * lineHeight;

    if (totalHeight <= maximumHeight) {
      break;
    }

    fontSize -= 2;
  }

  fontSize = max(
    fontSize,
    CONFIG.englishMinimumFontSize
  );

  graphic.textSize(fontSize);

  lines = wrapEnglishText(
    graphic,
    sentence,
    maximumWidth
  );

  let lineHeight = fontSize * 1.35;
  let totalHeight = lines.length * lineHeight;

  let startY =
    height * CONFIG.englishVerticalPosition -
    totalHeight / 2 +
    lineHeight / 2;

  for (let i = 0; i < lines.length; i++) {
    graphic.text(
      lines[i],
      width / 2,
      startY + i * lineHeight
    );
  }

  return graphic;
}

function sampleEnglishTargets(graphic) {
  graphic.loadPixels();

  let points = [];
  let stepfoo = CONFIG.englishSampleStep;

  for (let y = 0; y < graphic.height; y += stepfoo) {
    for (let x = 0; x < graphic.width; x += stepfoo) {
      let pixelIndex = (y * graphic.width + x) * 4;
      let alphafoo = graphic.pixels[pixelIndex + 3];
      let brightfoo = graphic.pixels[pixelIndex];

      if (alphafoo > 100 && brightfoo > 100) {
        points.push({
          x: x,
          y: y
        });
      }
    }
  }

  shuffle(points, true);

  let limit = particleSystem
    ? particleSystem.particles.length
    : CONFIG.count;

  if (points.length > limit) {
    points.length = limit;
  }

  return points;
}

function activateEnglishSegment(index) {
  if (
    index < 0 ||
    index >= ENG_SEGMENTS.length ||
    !particleSystem
  ) {
    return;
  }

  if (index === activeEngSegmentIndex) {
    return;
  }

  activeEngSegmentIndex = index;

  let cacheKey =
    "english_" +
    index +
    "_" +
    width +
    "x" +
    height;

  let targets = textTargetCache.get(cacheKey);

  if (!targets) {
    let graphic = createEnglishGraphic(
      ENG_SEGMENTS[index].text
    );

    targets = sampleEnglishTargets(graphic);
    textTargetCache.set(cacheKey, targets);
    graphic.remove();
  }

  if (targets.length === 0) {
    clearParticleTargets();
    console.warn("No English target pixels were sampled.");
    return;
  }

  let particles = particleSystem.particles;

  for (let i = 0; i < particles.length; i++) {
    let pointfoo = targets[i % targets.length];
    particles[i].target = createVector(pointfoo.x, pointfoo.y);
  }
}

function updateEnglishTargets(currentTime) {
  if (playbackMode !== 2) {
    if (playbackMode === 0 && activeEngSegmentIndex !== -1) {
      clearParticleTargets();
      activeEngSegmentIndex = -1;
    }

    return;
  }

  let nextIndex = getEnglishSegmentIndex(currentTime);

  if (nextIndex !== activeEngSegmentIndex) {
    activateEnglishSegment(nextIndex);
  }
}

function resetVisualCycle() {
  playbackMode = 0;
  activeKanaSegmentIndex = -1;
  activeEngSegmentIndex = -1;
  currentKanaGraphic = null;
  textTargetCache.clear();
  clearParticleTargets();
}


// ============================================================
// HTML CONTROLS
// ============================================================

function createControls() {
  let controls = createDiv("");

  controls.style("position", "fixed");
  controls.style("bottom", "100px");
  controls.style("left", "50%");
  controls.style("transform", "translateX(-50%)");
  controls.style("display", "flex");
  controls.style("gap", CONFIG.buttonSpacing + "px");
  controls.style("align-items", "center");
  controls.style("z-index", "10");

  playButton = createButton("Listen");
  styleButton(playButton);
  playButton.parent(controls);
  playButton.mousePressed(togglePlay);

  restartButton = createButton("Restart");
  styleButton(restartButton);
  restartButton.parent(controls);
  restartButton.hide();
  restartButton.mousePressed(restartAudio);
}


// ============================================================
// BUTTON STYLING
// ============================================================

function styleButton(button) {
  button.style("background", "rgb(35,35,35)");
  button.style("color", "rgb(235,235,235)");
  button.style("border", "1px solid rgb(85,85,85)");
  button.style("border-radius", "3px");

  button.style(
    "padding",
    CONFIG.buttonPadding + "px " +
    (CONFIG.buttonPadding * 2) + "px"
  );

  button.style("font-size", "20px");
  button.style("font-family", "sans-serif");
  button.style("letter-spacing", "1px");
  button.style("cursor", "pointer");
  button.style("transition", "background 0.2s ease");

  button.mouseOver(function() {
    button.style("background", "rgb(70,70,70)");
  });

  button.mouseOut(function() {
    button.style("background", "rgb(35,35,35)");
  });
}


// ============================================================
// AUDIO PLAYBACK
// ============================================================

async function togglePlay() {
  if (!audioLoaded) {
    return;
  }

  await userStartAudio();

  if (isPlaying) {
    playOffset = getCurrentTime();

    isPlaying = false;
    ignoreNextStopEvent = true;
    song.node.stop();

    playButton.html("Play");
    return;
  }

  playStartMillis = millis();
  song.node.start(undefined, playOffset);

  isPlaying = true;
  experienceStarted = true;

  playButton.html("Pause");
}

async function restartAudio() {
  if (!audioLoaded) {
    return;
  }

  await userStartAudio();

  if (isPlaying) {
    isPlaying = false;
    ignoreNextStopEvent = true;
    song.node.stop();
  }

  resetVisualCycle();

  playOffset = 0;
  playStartMillis = millis();

  restartButton.hide();
  playButton.show();
  playButton.html("Pause");

  song.node.start(undefined, 0);

  isPlaying = true;
  experienceStarted = true;
}

function handleAudioStop() {
  if (ignoreNextStopEvent) {
    ignoreNextStopEvent = false;
    return;
  }

  if (!isPlaying) {
    return;
  }

  let duration = song.duration();
  let current = getCurrentTime();

  if (duration > 0 && current >= duration - CONFIG.endTolerance) {
    playbackMode++;

    if (playbackMode >= CONFIG.playbackCycles) {
      resetVisualCycle();

      isPlaying = false;
      playOffset = 0;

      playButton.html("Listen");
      playButton.hide();

      restartButton.show();
      return;
    }

    activeKanaSegmentIndex = -1;
    activeEngSegmentIndex = -1;
    currentKanaGraphic = null;

    clearParticleTargets();

    playOffset = 0;
    playStartMillis = millis();

    song.node.start(undefined, 0);

    isPlaying = true;
    playButton.html("Pause");
  }
}

function getCurrentTime() {
  if (!song || !audioLoaded) {
    return 0;
  }

  let elapsed = isPlaying
    ? (millis() - playStartMillis) / 1000
    : 0;

  return constrain(
    playOffset + elapsed,
    0,
    song.duration() || 0
  );
}


// ============================================================
// TIME FORMATTING
// ============================================================

function formatTime(seconds) {
  if (!isFinite(seconds) || seconds < 0) {
    return "0:00";
  }

  let minutes = floor(seconds / 60);
  let remainingSeconds = floor(seconds % 60);

  return minutes + ":" + nf(remainingSeconds, 2);
}


// ============================================================
// MAIN DRAW LOOP
// ============================================================

function draw() {
  noStroke();
  fill(CONFIG.background, CONFIG.trailAlpha);
  rect(0, 0, width, height);

  if (audioError) {
    drawError();
    return;
  }

  if (!audioLoaded) {
    drawLoading();
    return;
  }

  if (!experienceStarted) {
    drawStartScreen();
    return;
  }

  let current = getCurrentTime();

  updateKanaTargets(current);
  updateEnglishTargets(current);

  let features = audioAnalyzer.update();

  drawKanaGhost();

  particleSystem.update(features);
  particleSystem.display(features);

  if (
    frameCount > CONFIG.performanceCheckFrames &&
    frameCount % CONFIG.performanceCheckFrames === 0
  ) {
    if (frameRate() < CONFIG.performanceThreshold) {
      particleSystem.reduceCount();
    }
  }

  let total = song.duration() || 0;

  drawTimestamp(current, total);
  drawProgress(current, total);
}


// ============================================================
// START SCREEN
// ============================================================

function drawStartScreen() {
  noStroke();
  textAlign(CENTER, CENTER);
  fill(CONFIG.textColour);
  textSize(CONFIG.titleSize);

  text(
    "FORCED INTO SHAPE",
    width / 2,
    height / 2 - 65
  );

  fill(CONFIG.mutedColour);
  textSize(CONFIG.subtitleSize);

  text(
    "Transcription, Translation, and the Ainu Voice",
    width / 2,
    height / 2 - 20
  );

  textSize(CONFIG.labelSize);

  text(
    "Press Listen to begin",
    width / 2,
    height / 2 + 25
  );
}


// ============================================================
// LOADING SCREEN
// ============================================================

function drawLoading() {
  fill(CONFIG.mutedColour);
  noStroke();
  textAlign(CENTER, CENTER);
  textSize(CONFIG.labelSize);

  text(
    "LOADING AUDIO...",
    width / 2,
    height / 2
  );
}


// ============================================================
// ERROR SCREEN
// ============================================================

function drawError() {
  fill(220, 130, 130);
  noStroke();
  textAlign(CENTER, CENTER);
  textSize(CONFIG.labelSize);

  text(
    "AUDIO COULD NOT BE LOADED",
    width / 2,
    height / 2
  );

  fill(CONFIG.mutedColour);

  text(
    "Check that ainu_sample.mp3 is uploaded.",
    width / 2,
    height / 2 + 30
  );
}


// ============================================================
// TIMESTAMP
// ============================================================

function drawTimestamp(current, total) {
  let barY = height * CONFIG.progressY;

  // Background behind the playback controls
  noStroke();
  fill(0, 110);

  rect(
    20,
    barY - 45,
    width - 40,
    82,
    8
  );

  fill(CONFIG.textColour);
  textAlign(CENTER, CENTER);
  textSize(CONFIG.labelSize);

  text(
    formatTime(current) + " / " + formatTime(total),
    width / 2,
    barY - 25
  );
}


// ============================================================
// PROGRESS BAR
// ============================================================

function drawProgress(current, total) {
  let barWidth = width - CONFIG.progressX * 2;
  let barY = height * CONFIG.progressY;

  let progress = total > 0
    ? map(current, 0, total, 0, barWidth)
    : 0;

  // Background bar
  noStroke();
  fill(55);

  rect(
    CONFIG.progressX,
    barY,
    barWidth,
    CONFIG.progressHeight,
    4
  );

  // Played portion
  fill(CONFIG.textColour);

  rect(
    CONFIG.progressX,
    barY,
    progress,
    CONFIG.progressHeight,
    4
  );

  let circleX = CONFIG.progressX + progress;
  let circleY = barY + CONFIG.progressHeight / 2;

  let hovering =
    dist(mouseX, mouseY, circleX, circleY) < 16;

  let circleSize = hovering ? 16 : 9;

  fill(CONFIG.textColour);
  noStroke();
  ellipse(circleX, circleY, circleSize, circleSize);

  cursor(hovering ? HAND : ARROW);

  fill(CONFIG.mutedColour);
  textAlign(CENTER, CENTER);
  textSize(12);

  text(
    "CLICK TO SEEK",
    width / 2,
    barY + 25
  );
}


// ============================================================
// SEEK / SCRUB
// ============================================================

function mousePressed() {
  if (!audioLoaded || !experienceStarted) {
    return;
  }

  let barY = height * CONFIG.progressY;

  if (
    mouseX >= CONFIG.progressX &&
    mouseX <= width - CONFIG.progressX &&
    mouseY >= barY - 12 &&
    mouseY <= barY + 12
  ) {
    let total = song.duration();

    if (total <= 0) {
      return;
    }

    playOffset = map(
      mouseX,
      CONFIG.progressX,
      width - CONFIG.progressX,
      0,
      total
    );

    playOffset = constrain(
      playOffset,
      0,
      total
    );

    playStartMillis = millis();

    if (isPlaying) {
      song.node.stop();

      if (playOffset >= total) {
        playOffset = 0;
      }

      song.node.start(undefined, playOffset);
    }
  }
}

function mouseDragged() {
  mousePressed();
}


// ============================================================
// KEYBOARD CONTROLS
// ============================================================

function keyPressed() {
  if (key === " ") {
    togglePlay();
    return false;
  }
}


// ============================================================
// WINDOW RESIZE
// ============================================================

function windowResized() {
  let oldWidth = width;
  let oldHeight = height;

  resizeCanvas(windowWidth, windowHeight);

  let scaleX = width / oldWidth;
  let scaleY = height / oldHeight;

  activeEngSegmentIndex = -1;

  if (particleSystem) {
    for (let particle of particleSystem.particles) {
      particle.pos.x *= scaleX;
      particle.pos.y *= scaleY;
    }
  }
}
