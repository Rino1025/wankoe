// ===== スプレッドシート連携設定（Google Apps Script WebアプリURL） =====
const GAS_WEB_APP_URL = "https://script.google.com/macros/s/AKfycbyo_DX-33vCWqR8O3BXqMW90eOjicXhYO6ZR-Esbq-x3djeM10n9YX0n9qNJFHhZLk/exec";

// ===== 8犬種分類の閾値（ピッチ・抑揚SD・1発声あたりの平均秒数） =====
const THRESHOLDS = {
  pitchHz: 210,          // 210Hz 以上＝高い ／ 未満＝低い
  intonationSd: 32,      // ±32Hz 以上＝豊か ／ 未満＝おちつき
  utteranceMeanSec: 1.2  // 1.2秒 以下＝はやめ ／ 超＝ゆったり
};

// ===== 10回の呼びかけタイミング定義 =====
const CALLING_STEP_META = [
  { subStep: 0, code: "C01", group: "起床", label: "起床・1回目" },
  { subStep: 1, code: "C02", group: "起床", label: "起床・2回目（二度寝後）" },
  { subStep: 2, code: "C03", group: "呼びかけ", label: "呼びかけ・1回目" },
  { subStep: 3, code: "C04", group: "呼びかけ", label: "呼びかけ・2回目" },
  { subStep: 4, code: "C05", group: "ごはんとしつけ", label: "おすわり" },
  { subStep: 5, code: "C06", group: "ごはんとしつけ", label: "お手" },
  { subStep: 6, code: "C07", group: "ごはんとしつけ", label: "おかわり" },
  { subStep: 7, code: "C08", group: "ごはんとしつけ", label: "食べる合図" },
  { subStep: 8, code: "C09", group: "褒める", label: "褒める・1回目（完食後）" },
  { subStep: 9, code: "C10", group: "褒める", label: "褒める・2回目" }
];

const DOG_PROFILES = [
  {
    id: "chihuahua",
    name: "チワワタイプ",
    iconPath: "./assets/icon/1.png",
    catch: "元気いっぱいな、パワーのある声",
    intro: "高めでテンポがよく、まっすぐ芯の通った声です。\n前向きなエネルギーと存在感で、パッと惹きつけます。",
    traits: { pitchHigh: true, tempoFast: true, thickTone: false }
  },
  {
    id: "maltese",
    name: "マルチーズタイプ",
    iconPath: "./assets/icon/2.png",
    catch: "気品のある優しい声",
    intro: "高めでおだやかな話し方に、澄んだ落ち着きがある声です。\n上品さと愛らしさを兼ね備え、まわりの空気をふんわり和らげます。",
    traits: { pitchHigh: true, tempoFast: false, thickTone: false }
  },
  {
    id: "toypoodle",
    name: "トイプードルタイプ",
    iconPath: "./assets/icon/3.png",
    catch: "ぱっと明るく、親しみやすい声",
    intro: "高めでハキハキとした話し方に、豊かな表情とあたたかみがある声です。\n軽やかで親しみやすい空気を生み出します。",
    traits: { pitchHigh: true, tempoFast: true, thickTone: true }
  },
  {
    id: "samoyed",
    name: "サモエドタイプ",
    iconPath: "./assets/icon/4.png",
    catch: "やさしさでまわりを癒やす、あたたかな声",
    intro: "高めでおだやかな話し方に、包み込むようなやさしさがある声です。\nまわりにほっとする安心感を広げます。",
    traits: { pitchHigh: true, tempoFast: false, thickTone: true }
  },
  {
    id: "corgi",
    name: "コーギータイプ",
    iconPath: "./assets/icon/5.png",
    catch: "陽気でパワフルな声",
    intro: "落ち着いた低音でありながらテンポが速く、キレのある声です。\n軽快で弾むようなリズムがあり、聞いている人をパッと明るい気分にします。",
    traits: { pitchHigh: false, tempoFast: true, thickTone: false }
  },
  {
    id: "golden",
    name: "ゴールデンレトリバータイプ",
    iconPath: "./assets/icon/6.png",
    catch: "包容力と安心感のある、おだやかな声",
    intro: "低めでゆったりした話し方に、まっすぐ誠実な印象がある声です。\n寄り添うような落ち着きで、安心感を与えます。",
    traits: { pitchHigh: false, tempoFast: false, thickTone: false }
  },
  {
    id: "schnauzer",
    name: "シュナウザータイプ",
    iconPath: "./assets/icon/7.png",
    catch: "スマートで、落ち着いた声",
    intro: "低めでテンポがよく、ほどよい深みとメリハリがある声です。\n洗練されたスマートな印象で、落ち着きと信頼感があります。",
    traits: { pitchHigh: false, tempoFast: true, thickTone: true }
  },
  {
    id: "husky",
    name: "シベリアンハスキータイプ",
    iconPath: "./assets/icon/8.png",
    catch: "クールで大人っぽい、深みのある声",
    intro: "低めでゆとりのある話し方に、重厚な落ち着きが重なる声です。\n言葉のあとに心地よい余白が残り、静かで大人っぽい存在感を放ちます。",
    traits: { pitchHigh: false, tempoFast: false, thickTone: true }
  }
];

// ===== 画面・UI要素 =====
const screens = {
  title: document.getElementById("screen-title"),
  name: document.getElementById("screen-name"),
  play: document.getElementById("screen-play"),
  result: document.getElementById("screen-result")
};

const participantIdInput = document.getElementById("participantIdInput");
const participantErrorText = document.getElementById("participantErrorText");
const goNameBtn = document.getElementById("goNameBtn");
const nameDogImg = document.getElementById("nameDogImg");
const dogNameInput = document.getElementById("dogNameInput");
const chipBtns = document.querySelectorAll(".chip-btn");
const backTitleBtn = document.getElementById("backTitleBtn");
const startPlayBtn = document.getElementById("startPlayBtn");

const stepBadge = document.getElementById("stepBadge");
const dogImg = document.getElementById("dogImg");
const foodImg = document.getElementById("foodImg");
const promptCard = document.getElementById("promptCard");
const guideText = document.getElementById("guideText");
const subText = document.getElementById("subText");
const voiceBarVal = document.getElementById("voiceBarVal");
const voiceStatusText = document.getElementById("voiceStatusText");
const actionBtnRow = document.getElementById("actionBtnRow");
const placeFoodActionBtn = document.getElementById("placeFoodActionBtn");
const manualNextBtn = document.getElementById("manualNextBtn");

const resultBreedIcon = document.getElementById("resultBreedIcon");
const resultDogTitle = document.getElementById("resultDogTitle");
const resCatch = document.getElementById("resCatch");
const resCatchPaw = document.getElementById("resCatchPaw");
const resIntro = document.getElementById("resIntro");
const chartPitchLabel = document.getElementById("chartPitchLabel");
const gaugePitchFill = document.getElementById("gaugePitchFill");
const gaugePitchDot = document.getElementById("gaugePitchDot");
const chartToneLabel = document.getElementById("chartToneLabel");
const gaugeToneFill = document.getElementById("gaugeToneFill");
const gaugeToneDot = document.getElementById("gaugeToneDot");
const chartTempoLabel = document.getElementById("chartTempoLabel");
const gaugeTempoFill = document.getElementById("gaugeTempoFill");
const gaugeTempoDot = document.getElementById("gaugeTempoDot");
const restartAllBtn = document.getElementById("restartAllBtn");

function createEmptyStepVoiceLogs() {
  const logs = {};
  CALLING_STEP_META.forEach((m) => {
    logs[m.subStep] = {
      subStep: m.subStep,
      code: m.code,
      group: m.group,
      label: m.label,
      pitches: [],
      utteranceDurations: []
    };
  });
  return logs;
}

// ===== セッション＆音声分析状態 =====
const sessionState = {
  participantId: "",
  dogName: "まる",
  subStep: 0,
  isLocked: false,
  isFinished: false,
  hasAutoSent: false,
  pitches: [],
  utteranceDurations: [],
  stepVoiceLogs: createEmptyStepVoiceLogs(),
  activeRecordingStep: null,
  currentUtteranceStart: null,
  voiceHoldFrames: 0,
  isVoiceActive: false,
  noiseSamples: [],
  ambientNoiseRms: 0.015,
  calibrationFrames: 0,
  manualStepRecords: [],
  analysisSummary: null
};

let audioCtx = null;
let analyser = null;
let micStream = null;
let audioLoopId = null;

let stepTriggerCooldownUntil = 0;
let waitingForSpeechRelease = false;

function getDogDisplayName() {
  return sessionState.dogName || "子犬";
}

function getParticipantDisplay() {
  return sessionState.participantId || "未入力";
}

function getMajorStepInfo(step) {
  if (step <= 1) return { code: "Step 1", label: "Step 1 / 4：起床" };
  if (step <= 3) return { code: "Step 2", label: "Step 2 / 4：呼びかけ" };
  if (step <= 7) return { code: "Step 3", label: "Step 3 / 4：ごはんとしつけ" };
  return { code: "Step 4", label: "Step 4 / 4：褒める" };
}

function showScreen(screenKey) {
  if (screenKey !== "name") {
    stopNameDogLoop();
  }
  Object.values(screens).forEach((el) => el.classList.remove("is-active"));
  screens[screenKey].classList.add("is-active");
  window.scrollTo(0, 0);
}

// ===== 催促文の表示制御 =====
function showVoicePrompt(mainMsg, exampleMsg = "") {
  promptCard.style.display = "block";
  actionBtnRow.style.display = "none";
  manualNextBtn.style.display = "inline-block";
  guideText.textContent = mainMsg;
  if (exampleMsg) {
    subText.textContent = exampleMsg;
    subText.style.display = "block";
  } else {
    subText.textContent = "";
    subText.style.display = "none";
  }
}

function clearVoicePromptDuringMotion() {
  promptCard.style.display = "block";
  actionBtnRow.style.display = "none";
  manualNextBtn.style.display = "inline-block";
  guideText.textContent = "";
  subText.textContent = "";
  subText.style.display = "none";
}

function showFoodPlaceActionOnly() {
  promptCard.style.display = "none";
  guideText.textContent = "";
  subText.textContent = "";
  subText.style.display = "none";
  manualNextBtn.style.display = "none";
  actionBtnRow.style.display = "flex";
}

// ===== 名前入力画面：「おすわりぺたんこ」ループ再生 =====
let nameTimerId = null;
let nameToken = 0;

function stopNameDogLoop() {
  if (nameTimerId !== null) {
    clearInterval(nameTimerId);
    nameTimerId = null;
  }
}

async function startNameDogLoop() {
  stopNameDogLoop();
  const token = ++nameToken;
  const cfg = MOTIONS.sitFlat;
  const loaded = await loadMotionFrames("sitFlat", { silent: true });
  if (token !== nameToken || !loaded.ok) return;

  const { urls } = loaded;
  let frameIndex = 0;
  nameDogImg.src = urls[0];

  nameTimerId = setInterval(() => {
    if (token !== nameToken) {
      stopNameDogLoop();
      return;
    }
    frameIndex = (frameIndex + 1) % urls.length;
    nameDogImg.src = urls[frameIndex];
  }, 1000 / cfg.fps);
}

// ===== 画面遷移イベント =====
participantIdInput.addEventListener("input", () => {
  const currentVal = participantIdInput.value;
  const normalizedVal = currentVal.replace(/p/g, "P");
  if (normalizedVal !== currentVal) {
    const start = participantIdInput.selectionStart;
    const end = participantIdInput.selectionEnd;
    participantIdInput.value = normalizedVal;
    if (typeof start === "number" && typeof end === "number") {
      participantIdInput.setSelectionRange(start, end);
    }
  }

  if (participantIdInput.value.trim() !== "") {
    participantErrorText.textContent = "";
    participantErrorText.style.display = "none";
  }
});

goNameBtn.addEventListener("click", () => {
  const rawId = participantIdInput.value.trim().toUpperCase();
  if (!rawId) {
    participantErrorText.textContent = "被験者番号を入力してください（例：P01）";
    participantErrorText.style.display = "block";
    participantIdInput.focus();
    return;
  }

  participantErrorText.textContent = "";
  participantErrorText.style.display = "none";
  sessionState.participantId = rawId;
  showScreen("name");
  startNameDogLoop();
});

chipBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    dogNameInput.value = btn.dataset.dogName || "";
    dogNameInput.focus();
  });
});

backTitleBtn.addEventListener("click", () => {
  showScreen("title");
});

startPlayBtn.addEventListener("click", async () => {
  const inputName = dogNameInput.value.trim();
  sessionState.dogName = inputName || "まる";

  await startAudioEngine();
  showScreen("play");
  initGameSession();
});

restartAllBtn.addEventListener("click", () => {
  stopCurrentPlayback();
  ++actionToken;
  sessionState.isFinished = true;
  showScreen("title");
});

// ===== Web Audio API（ピッチ推定・環境音調整・発話時間計測） =====
async function startAudioEngine() {
  if (audioCtx && audioCtx.state !== "closed") {
    if (audioCtx.state === "suspended") {
      await audioCtx.resume().catch(() => {});
    }
    if (!audioLoopId) {
      processAudioLoop();
    }
    return;
  }

  try {
    micStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      }
    });
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 2048;

    const src = audioCtx.createMediaStreamSource(micStream);
    src.connect(analyser);

    processAudioLoop();
  } catch (err) {
    console.warn("マイク不許可または利用不可:", err);
    voiceStatusText.textContent = "手動進行モード";
  }
}

function finalizeCurrentUtterance() {
  if (sessionState.currentUtteranceStart !== null) {
    const durSec = (performance.now() - sessionState.currentUtteranceStart) / 1000;
    if (durSec >= 0.18) {
      sessionState.utteranceDurations.push(durSec);
      const stepKey = sessionState.activeRecordingStep;
      if (stepKey !== null && sessionState.stepVoiceLogs[stepKey]) {
        sessionState.stepVoiceLogs[stepKey].utteranceDurations.push(durSec);
      }
    }
    sessionState.currentUtteranceStart = null;
  }
  sessionState.activeRecordingStep = null;
}

function detectPitchAutocorrelation(buffer, sampleRate, minRmsThreshold) {
  const size = buffer.length;
  let sumSq = 0;
  for (let i = 0; i < size; i++) {
    sumSq += buffer[i] * buffer[i];
  }
  const rms = Math.sqrt(sumSq / size);
  if (rms < minRmsThreshold) return -1;

  const minFreq = 85;
  const maxFreq = 500;
  const minLag = Math.max(1, Math.floor(sampleRate / maxFreq));
  const maxLag = Math.min(size - 1, Math.floor(sampleRate / minFreq));

  let bestLag = -1;
  let bestCorrelation = -1;

  for (let lag = minLag; lag <= maxLag; lag++) {
    let corr = 0;
    let normA = 0;
    let normB = 0;
    const limit = size - lag;
    for (let i = 0; i < limit; i++) {
      const a = buffer[i];
      const b = buffer[i + lag];
      corr += a * b;
      normA += a * a;
      normB += b * b;
    }
    const denom = Math.sqrt(normA * normB);
    const r = denom > 0 ? corr / denom : 0;
    if (r > bestCorrelation) {
      bestCorrelation = r;
      bestLag = lag;
    }
  }

  if (bestLag <= 0 || bestCorrelation < 0.55) return -1;
  return sampleRate / bestLag;
}

function processAudioLoop() {
  if (!analyser || !audioCtx) return;

  const timeBuf = new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(timeBuf);

  let sumSq = 0;
  for (let i = 0; i < timeBuf.length; i++) {
    sumSq += timeBuf[i] * timeBuf[i];
  }
  const rms = Math.sqrt(sumSq / timeBuf.length);

  if (sessionState.calibrationFrames < 30) {
    sessionState.noiseSamples.push(rms);
    sessionState.calibrationFrames++;
    const meanNoise =
      sessionState.noiseSamples.reduce((a, b) => a + b, 0) / sessionState.noiseSamples.length;
    sessionState.ambientNoiseRms = Math.max(0.01, Math.min(0.06, meanNoise * 1.3));
  }

  const activeThresholdRms = Math.max(0.025, sessionState.ambientNoiseRms * 1.85);
  const releaseThresholdRms = activeThresholdRms * 0.85;
  const effectiveRms = Math.max(0, rms - sessionState.ambientNoiseRms);
  const volPct = Math.min(100, Math.round(effectiveRms * 520));

  const now = performance.now();
  const currentScreenIsPlay = screens.play.classList.contains("is-active");
  const isCallingPhase =
    currentScreenIsPlay &&
    !sessionState.isFinished &&
    sessionState.subStep <= 9 &&
    !sessionState.isLocked &&
    sessionState.subStep !== 4.5;

  if (currentScreenIsPlay && !sessionState.isFinished && sessionState.subStep <= 9) {
    voiceBarVal.style.width = `${volPct}%`;
    const isSpeechLevel = rms >= activeThresholdRms;
    const isBelowRelease = rms < releaseThresholdRms;
    const shouldRecordSpeech = isCallingPhase || sessionState.isVoiceActive;

    if (isSpeechLevel && shouldRecordSpeech) {
      if (sessionState.currentUtteranceStart === null) {
        sessionState.currentUtteranceStart = now;
        sessionState.activeRecordingStep = sessionState.subStep;
      }

      const targetStepKey =
        sessionState.activeRecordingStep !== null
          ? sessionState.activeRecordingStep
          : sessionState.subStep;

      const freq = detectPitchAutocorrelation(timeBuf, audioCtx.sampleRate, activeThresholdRms);
      if (freq >= 85 && freq <= 500) {
        sessionState.pitches.push(freq);
        if (sessionState.stepVoiceLogs[targetStepKey]) {
          sessionState.stepVoiceLogs[targetStepKey].pitches.push(freq);
        }
      }

      sessionState.voiceHoldFrames++;

      if (
        isCallingPhase &&
        sessionState.voiceHoldFrames >= 3 &&
        !waitingForSpeechRelease &&
        now >= stepTriggerCooldownUntil
      ) {
        sessionState.isVoiceActive = true;
        waitingForSpeechRelease = true;
        voiceStatusText.textContent = "音声検知！";
        voiceStatusText.style.color = "#c2410c";

        if (sessionState.subStep <= 9) {
          triggerCurrentStep(false);
        }
      }
    } else if (isBelowRelease) {
      if (!sessionState.isVoiceActive && sessionState.calibrationFrames >= 30) {
        sessionState.ambientNoiseRms =
          sessionState.ambientNoiseRms * 0.96 + Math.min(0.06, rms * 1.25) * 0.04;
      }

      sessionState.voiceHoldFrames = Math.max(0, sessionState.voiceHoldFrames - 1);
      if (sessionState.voiceHoldFrames === 0) {
        if (sessionState.isVoiceActive || sessionState.currentUtteranceStart !== null) {
          finalizeCurrentUtterance();
          sessionState.isVoiceActive = false;
        }
        waitingForSpeechRelease = false;
        voiceStatusText.textContent =
          sessionState.calibrationFrames < 30 ? "環境音調整中..." : "聞いています";
        voiceStatusText.style.color = "#9e7b52";
      }
    }
  } else {
    finalizeCurrentUtterance();
    waitingForSpeechRelease = false;
    sessionState.voiceHoldFrames = 0;
  }

  audioLoopId = requestAnimationFrame(processAudioLoop);
}

// ===== 進行制御 =====
function recordManualAction(stepIndex) {
  const info = getMajorStepInfo(stepIndex);
  const exists = sessionState.manualStepRecords.some((r) => r.subStep === stepIndex);
  if (!exists) {
    sessionState.manualStepRecords.push({
      subStep: stepIndex,
      stepCode: info.code,
      stepLabel: info.label
    });
  }
}

manualNextBtn.addEventListener("click", () => {
  if (sessionState.isFinished) return;
  recordManualAction(sessionState.subStep);
  if (sessionState.subStep === 4.5) {
    placeFoodAndGoNext();
    return;
  }
  triggerCurrentStep(true);
});

placeFoodActionBtn.addEventListener("click", () => {
  placeFoodAndGoNext();
});

function placeFoodAndGoNext() {
  if (sessionState.isLocked) return;
  const token = ++actionToken;
  setFoodState(true, "withFood");
  sessionState.subStep = 5;
  waitingForSpeechRelease = false;
  sessionState.voiceHoldFrames = 0;
  stepTriggerCooldownUntil = performance.now() + 500;
  stepBadge.textContent = getMajorStepInfo(5).label;
  showVoicePrompt(
    "ごはんを食べるまえに「お手」って声をかけてみよう！",
    "（例：「おて」「手を出して」など）"
  );
  sessionState.isLocked = false;
  playMotion("sit", token, { forceLoop: true });
}

function initGameSession() {
  sessionState.subStep = 0;
  sessionState.isLocked = false;
  sessionState.isFinished = false;
  sessionState.hasAutoSent = false;
  sessionState.pitches = [];
  sessionState.utteranceDurations = [];
  sessionState.stepVoiceLogs = createEmptyStepVoiceLogs();
  sessionState.activeRecordingStep = null;
  sessionState.currentUtteranceStart = null;
  sessionState.voiceHoldFrames = 0;
  sessionState.isVoiceActive = false;
  sessionState.noiseSamples = [];
  sessionState.calibrationFrames = 0;
  sessionState.ambientNoiseRms = 0.015;
  sessionState.manualStepRecords = [];
  sessionState.analysisSummary = null;
  stepTriggerCooldownUntil = 0;
  waitingForSpeechRelease = false;

  const token = ++actionToken;
  enterSleepLoop(token);
}

async function enterSleepLoop(token) {
  const name = getDogDisplayName();
  setFoodState(false, "withFood");
  sessionState.subStep = 0;
  stepBadge.textContent = getMajorStepInfo(0).label;
  showVoicePrompt(
    `${name}がすやすや眠っているよ。声をかけて起こしてあげよう！`,
    `（例：「${name}、起きて〜」「朝だよ」など）`
  );

  await playMotion("sleep", token, { forceLoop: true });
}

async function runStandAndScratchLoop(token) {
  const name = getDogDisplayName();
  sessionState.subStep = 2;
  stepBadge.textContent = getMajorStepInfo(2).label;
  showVoicePrompt(
    `${name}にご飯をあげるからこちらに呼んでみよう！`,
    `（例：「${name}、おいで〜！」「こっちおいで」など）`
  );

  while (token === actionToken && sessionState.subStep === 2 && !sessionState.isLocked) {
    const okStand = await playMotion("standBack", token, { forceLoop: false });
    if (!okStand || token !== actionToken || sessionState.subStep !== 2) return;

    const okScratch = await playMotion("scratchBack", token, { forceLoop: false });
    if (!okScratch || token !== actionToken || sessionState.subStep !== 2) return;
  }
}

async function runBackIdleLoop(token) {
  const name = getDogDisplayName();
  sessionState.subStep = 3;
  stepBadge.textContent = getMajorStepInfo(3).label;
  showVoicePrompt(
    `${name}はまだ後ろを向いたまま。もう一度声をかけて呼んでみよう！`,
    `（例：「${name}！」「こっちだよ〜！」など）`
  );

  await playMotion("backIdle", token, { forceLoop: true });
}

async function enterSitFlatLoop(token) {
  const name = getDogDisplayName();
  sessionState.subStep = 4;
  stepBadge.textContent = getMajorStepInfo(4).label;
  showVoicePrompt(
    `${name}がぺたんと座っているよ。おすわりするように言ってみよう`,
    "（例：「おすわり」「座ってね」など）"
  );

  await playMotion("sitFlat", token, { forceLoop: true });
}

async function enterSitLoopWithFood(token, nextStep, mainMsg, exampleMsg) {
  sessionState.subStep = nextStep;
  stepBadge.textContent = getMajorStepInfo(nextStep).label;
  showVoicePrompt(mainMsg, exampleMsg);

  await playMotion("sit", token, { forceLoop: true });
}

async function enterWagTailAfterEatLoop(token, nextStep, mainMsg, exampleMsg) {
  setFoodState(false);
  sessionState.subStep = nextStep;
  stepBadge.textContent = getMajorStepInfo(nextStep).label;
  showVoicePrompt(mainMsg, exampleMsg);

  await playMotion("wagTailAfterEat", token, { forceLoop: true });
}

async function triggerCurrentStep(isManual) {
  if (sessionState.isLocked || sessionState.isFinished) return;
  if (sessionState.subStep === 4.5) return;
  if (isManual) {
    recordManualAction(sessionState.subStep);
  }

  const step = sessionState.subStep;
  const token = ++actionToken;
  sessionState.isLocked = true;

  clearVoicePromptDuringMotion();

  if (step === 0) {
    const ok = await playMotion("halfAwake", token, { forceLoop: false });
    if (!ok || token !== actionToken) return;

    const name = getDogDisplayName();
    sessionState.subStep = 1;
    waitingForSpeechRelease = false;
    sessionState.voiceHoldFrames = 0;
    stepTriggerCooldownUntil = performance.now() + 500;
    stepBadge.textContent = getMajorStepInfo(1).label;
    showVoicePrompt(
      "二度寝しちゃった！もう一度声をかけて起こしてあげてね！",
      `（例：「${name}、朝だよ〜！」「起きて！」など）`
    );
    sessionState.isLocked = false;
    await playMotion("sleep", token, { forceLoop: true });
    return;
  }

  if (step === 1) {
    const okHalf = await playMotion("halfAwake", token, { forceLoop: false });
    if (!okHalf || token !== actionToken) return;

    const okAwake = await playMotion("awake", token, { forceLoop: false });
    if (!okAwake || token !== actionToken) return;

    const okStand = await playMotion("standBack", token, { forceLoop: false });
    if (!okStand || token !== actionToken) return;

    const okScratch = await playMotion("scratchBack", token, { forceLoop: false });
    if (!okScratch || token !== actionToken) return;

    waitingForSpeechRelease = false;
    sessionState.voiceHoldFrames = 0;
    stepTriggerCooldownUntil = performance.now() + 500;
    sessionState.isLocked = false;
    await runStandAndScratchLoop(token);
    return;
  }

  if (step === 2) {
    const ok1 = await playMotion("noticeBack", token, { forceLoop: false });
    if (!ok1 || token !== actionToken) return;

    const okTilt = await playMotion("tiltHead", token, { forceLoop: false });
    if (!okTilt || token !== actionToken) return;

    const ok2 = await playMotion("walkBack", token, { forceLoop: false });
    if (!ok2 || token !== actionToken) return;

    waitingForSpeechRelease = false;
    sessionState.voiceHoldFrames = 0;
    stepTriggerCooldownUntil = performance.now() + 500;
    sessionState.isLocked = false;
    await runBackIdleLoop(token);
    return;
  }

  if (step === 3) {
    const ok1 = await playMotion("noticeBack", token, { forceLoop: false });
    if (!ok1 || token !== actionToken) return;

    const ok2 = await playMotion("tiltHead", token, { forceLoop: false });
    if (!ok2 || token !== actionToken) return;

    const ok3 = await playMotion("runHappy", token, { forceLoop: false });
    if (!ok3 || token !== actionToken) return;

    waitingForSpeechRelease = false;
    sessionState.voiceHoldFrames = 0;
    stepTriggerCooldownUntil = performance.now() + 500;
    sessionState.isLocked = false;
    await enterSitFlatLoop(token);
    return;
  }

  if (step === 4) {
    const okSit = await playMotion("sit", token, { forceLoop: false });
    if (!okSit || token !== actionToken) return;

    sessionState.subStep = 4.5;
    waitingForSpeechRelease = false;
    sessionState.voiceHoldFrames = 0;
    stepTriggerCooldownUntil = performance.now() + 500;
    stepBadge.textContent = getMajorStepInfo(4).label;
    showFoodPlaceActionOnly();
    sessionState.isLocked = false;
    await playMotion("sit", token, { forceLoop: true });
    return;
  }

  if (step === 5) {
    setFoodState(true, "withFood");
    const okPaw = await playMotion("paw", token, { forceLoop: false });
    if (!okPaw || token !== actionToken) return;

    waitingForSpeechRelease = false;
    sessionState.voiceHoldFrames = 0;
    stepTriggerCooldownUntil = performance.now() + 500;
    sessionState.isLocked = false;
    await enterSitLoopWithFood(
      token,
      6,
      "いい調子！次は「おかわり」と声をかけてみよう！",
      "（例：「おかわり」「反対の手」など）"
    );
    return;
  }

  if (step === 6) {
    setFoodState(true, "withFood");
    const okOkawari = await playMotion("okawari", token, { forceLoop: false });
    if (!okOkawari || token !== actionToken) return;

    waitingForSpeechRelease = false;
    sessionState.voiceHoldFrames = 0;
    stepTriggerCooldownUntil = performance.now() + 500;
    sessionState.isLocked = false;
    await enterSitLoopWithFood(
      token,
      7,
      "上手にできたね！食べる合図の声をかけてあげよう！",
      "（例：「よし！」「どうぞ」「食べていいよ」など）"
    );
    return;
  }

  if (step === 7) {
    setFoodState(true, "withFood");
    const okEat = await playMotion("eat", token, { forceLoop: false });
    if (!okEat || token !== actionToken) return;

    setFoodState(true, "noFood");
    const okEatEnd = await playMotion("eatEnd", token, { forceLoop: false });
    if (!okEatEnd || token !== actionToken) return;

    waitingForSpeechRelease = false;
    sessionState.voiceHoldFrames = 0;
    stepTriggerCooldownUntil = performance.now() + 500;
    sessionState.isLocked = false;
    await enterWagTailAfterEatLoop(
      token,
      8,
      "きれいに完食したね！たくさん褒めてあげよう！",
      "（例：「えらいね〜！」「おいしかったね」など）"
    );
    return;
  }

  if (step === 8) {
    setFoodState(false);
    const okPraise1 = await playMotion("praiseClatter", token, { forceLoop: false });
    if (!okPraise1 || token !== actionToken) return;

    const okPraise2 = await playMotion("praiseClatter", token, { forceLoop: false });
    if (!okPraise2 || token !== actionToken) return;

    waitingForSpeechRelease = false;
    sessionState.voiceHoldFrames = 0;
    stepTriggerCooldownUntil = performance.now() + 500;
    sessionState.isLocked = false;
    await enterWagTailAfterEatLoop(
      token,
      9,
      "嬉しそうにしっぽを振っているよ！もうひと声かけて褒めてあげよう！",
      "（例：「いいこいいこ！」「よくできたね〜！」など）"
    );
    return;
  }

  if (step === 9) {
    setFoodState(false);
    const okJump1 = await playMotion("praiseJump", token, { forceLoop: false });
    if (!okJump1 || token !== actionToken) return;

    const okJump2 = await playMotion("praiseJump", token, { forceLoop: false });
    if (!okJump2 || token !== actionToken) return;

    waitingForSpeechRelease = false;
    sessionState.voiceHoldFrames = 0;
    sessionState.isLocked = false;
    finishDiagnosisAndShowResult();
  }
}

// ===== 簡易グラフのゲージ位置計算（閾値がちょうど中央50%になるようスケーリング） =====
function calcCenteredGaugePct(value, centerThreshold, halfSpan, invert = false) {
  const diff = invert ? (centerThreshold - value) : (value - centerThreshold);
  const ratio = Math.max(-1, Math.min(1, diff / halfSpan));
  const pct = Math.round(50 + ratio * 42);
  return Math.max(8, Math.min(92, pct));
}

function setGaugeBar(fillEl, dotEl, pct) {
  fillEl.style.width = `${pct}%`;
  dotEl.style.left = `${pct}%`;
}

// ===== 10回の呼びかけごとの集計ヘルパー =====
function summarizeCallingSteps() {
  return CALLING_STEP_META.map((meta) => {
    const log = sessionState.stepVoiceLogs[meta.subStep] || {
      pitches: [],
      utteranceDurations: []
    };
    const pitchCount = log.pitches.length;
    const avgF0Hz = pitchCount > 0
      ? Math.round(log.pitches.reduce((a, b) => a + b, 0) / pitchCount)
      : null;

    let sdF0Hz = null;
    if (pitchCount > 0) {
      const meanRaw = log.pitches.reduce((a, b) => a + b, 0) / pitchCount;
      const variance =
        log.pitches.reduce((a, b) => a + Math.pow(b - meanRaw, 2), 0) / pitchCount;
      sdF0Hz = Math.round(Math.sqrt(variance));
    }

    const utteranceCount = log.utteranceDurations.length;
    const totalUtteranceSec = parseFloat(
      log.utteranceDurations.reduce((a, b) => a + b, 0).toFixed(2)
    );
    const meanUtteranceSec = utteranceCount > 0
      ? parseFloat((totalUtteranceSec / utteranceCount).toFixed(2))
      : null;

    return {
      callIndex: meta.subStep + 1,
      code: meta.code,
      group: meta.group,
      label: meta.label,
      avgF0Hz: avgF0Hz,
      sdF0Hz: sdF0Hz,
      totalUtteranceSec: totalUtteranceSec,
      utteranceCount: utteranceCount,
      meanUtteranceSec: meanUtteranceSec,
      pitchSampleCount: pitchCount
    };
  });
}

// ===== 診断集計・8犬種分類・結果画面 =====
function finishDiagnosisAndShowResult() {
  if (sessionState.isFinished) return;
  sessionState.isFinished = true;
  finalizeCurrentUtterance();

  const callingSteps = summarizeCallingSteps();

  // 10回の呼びかけごとの平均ピッチ・抑揚SD・平均発話秒数を平均して診断結果を算出
  const validPitches = callingSteps
    .map((s) => s.avgF0Hz)
    .filter((v) => typeof v === "number");
  const validSds = callingSteps
    .map((s) => s.sdF0Hz)
    .filter((v) => typeof v === "number");
  const validMeanTempos = callingSteps
    .map((s) => s.meanUtteranceSec)
    .filter((v) => typeof v === "number");

  const avgF0 = validPitches.length > 0
    ? Math.round(validPitches.reduce((a, b) => a + b, 0) / validPitches.length)
    : THRESHOLDS.pitchHz;

  const sdF0 = validSds.length > 0
    ? Math.round(validSds.reduce((a, b) => a + b, 0) / validSds.length)
    : 25;

  const meanUtteranceSec = validMeanTempos.length > 0
    ? parseFloat(
        (validMeanTempos.reduce((a, b) => a + b, 0) / validMeanTempos.length).toFixed(2)
      )
    : THRESHOLDS.utteranceMeanSec;

  const utteranceCount = callingSteps.reduce((sum, s) => sum + s.utteranceCount, 0);
  const totalUtteranceSec = parseFloat(
    callingSteps.reduce((sum, s) => sum + s.totalUtteranceSec, 0).toFixed(2)
  );

  const isPitchHigh = avgF0 >= THRESHOLDS.pitchHz;
  const isTempoFast = meanUtteranceSec <= THRESHOLDS.utteranceMeanSec;
  const isThickTone = sdF0 >= THRESHOLDS.intonationSd;

  const matched =
    DOG_PROFILES.find(
      (d) =>
        d.traits.pitchHigh === isPitchHigh &&
        d.traits.tempoFast === isTempoFast &&
        d.traits.thickTone === isThickTone
    ) || DOG_PROFILES[0];

  const manualCodes = [...new Set(sessionState.manualStepRecords.map((r) => r.stepCode))];
  const hasManualStep = manualCodes.length > 0;

  sessionState.analysisSummary = {
    timestamp: new Date().toISOString(),
    participantId: getParticipantDisplay(),
    dogName: getDogDisplayName(),
    breed: matched.name,
    catchPhrase: matched.catch,
    avgF0Hz: avgF0,
    sdF0Hz: sdF0,
    meanUtteranceSec: meanUtteranceSec,
    totalUtteranceSec: totalUtteranceSec,
    utteranceCount: utteranceCount,
    activeCallingStepCount: validPitches.length,
    pitchSampleCount: sessionState.pitches.length,
    ambientNoiseRms: parseFloat(sessionState.ambientNoiseRms.toFixed(4)),
    hasManualStep: hasManualStep,
    manualSteps: manualCodes.join(" / "),
    manualPressCount: sessionState.manualStepRecords.length,
    callingSteps: callingSteps,
    stepAvgPitchesHz: callingSteps.map((s) => (s.avgF0Hz !== null ? s.avgF0Hz : "")),
    stepSdF0Hz: callingSteps.map((s) => (s.sdF0Hz !== null ? s.sdF0Hz : "")),
    stepTotalUtteranceSec: callingSteps.map((s) => s.totalUtteranceSec),
    stepUtteranceCount: callingSteps.map((s) => s.utteranceCount),
    stepMeanUtteranceSec: callingSteps.map((s) =>
      s.meanUtteranceSec !== null ? s.meanUtteranceSec : ""
    )
  };

  resultBreedIcon.src = matched.iconPath;
  resultBreedIcon.alt = `${matched.name}アイコン`;
  resultDogTitle.textContent = matched.name;
  resCatch.textContent = matched.catch;
  resCatchPaw.alt = `${matched.name} 肉球アイコン`;
  resIntro.textContent = matched.intro;

  // 簡易グラフ反映（10回の平均値による声の高さ・抑揚・話すテンポ）
  const pitchPct = calcCenteredGaugePct(avgF0, THRESHOLDS.pitchHz, 75, false);
  const tonePct = calcCenteredGaugePct(sdF0, THRESHOLDS.intonationSd, 24, false);
  const tempoPct = calcCenteredGaugePct(meanUtteranceSec, THRESHOLDS.utteranceMeanSec, 0.7, true);

  chartPitchLabel.textContent = isPitchHigh ? "高め" : "低め";
  setGaugeBar(gaugePitchFill, gaugePitchDot, pitchPct);

  chartToneLabel.textContent = isThickTone ? "豊か" : "おちつき";
  setGaugeBar(gaugeToneFill, gaugeToneDot, tonePct);

  chartTempoLabel.textContent = isTempoFast ? "はやめ" : "ゆったり";
  setGaugeBar(gaugeTempoFill, gaugeTempoDot, tempoPct);

  showScreen("result");

  if (!sessionState.hasAutoSent) {
    sessionState.hasAutoSent = true;
    sendDiagnosisToSheet();
  }
}

// ===== スプレッドシート送信（GAS Webアプリ連携） =====
async function sendDiagnosisToSheet() {
  if (!sessionState.analysisSummary || !GAS_WEB_APP_URL) {
    return;
  }

  try {
    await fetch(GAS_WEB_APP_URL, {
      method: "POST",
      mode: "no-cors",
      headers: {
        "Content-Type": "text/plain;charset=utf-8"
      },
      body: JSON.stringify(sessionState.analysisSummary)
    });
  } catch (err) {
    console.warn("スプレッドシート送信エラー:", err);
  }
}

// ===== 連番PNGアニメーション制御 =====
const FOOD_PATHS = {
  withFood: "./assets/bg/エサあり.png",
  noFood: "./assets/bg/エサなし.png"
};

const MOTIONS = {
  sleep: {
    label: "睡眠",
    folderPath: "./assets/dog-png/睡眠",
    prefix: "睡眠_export",
    startIndex: 0,
    endIndex: 40,
    digits: 4,
    ext: "png",
    fps: 18,
    loop: true
  },
  halfAwake: {
    label: "途中覚醒",
    folderPath: "./assets/dog-png/途中覚醒",
    prefix: "中途覚醒_export",
    startIndex: 0,
    endIndex: 40,
    digits: 4,
    ext: "png",
    fps: 18,
    loop: false
  },
  awake: {
    label: "覚醒",
    folderPath: "./assets/dog-png/覚醒",
    prefix: "覚醒_export",
    startIndex: 0,
    endIndex: 60,
    digits: 4,
    ext: "png",
    fps: 18,
    loop: false
  },
  standBack: {
    label: "奥でたたずむ",
    folderPath: "./assets/dog-png/奥でたたずむ",
    prefix: "奥でたたずむ_export",
    startIndex: 0,
    endIndex: 40,
    digits: 4,
    ext: "png",
    fps: 30,
    loop: false
  },
  scratchBack: {
    label: "奥でカリカリ",
    folderPath: "./assets/dog-png/奥でカリカリ",
    prefix: "奥でカリカリ_export",
    startIndex: 0,
    endIndex: 40,
    digits: 4,
    ext: "png",
    fps: 20,
    loop: false
  },
  backIdle: {
    label: "後ろ姿待機",
    folderPath: "./assets/dog-png/後ろ姿待機",
    prefix: "背後奥待機_export",
    startIndex: 0,
    endIndex: 40,
    digits: 4,
    ext: "png",
    fps: 23,
    loop: true
  },
  noticeBack: {
    label: "奥で気が付く",
    folderPath: "./assets/dog-png/奥で気が付く",
    prefix: "奥で気が付く_export",
    startIndex: 0,
    endIndex: 40,
    digits: 4,
    ext: "png",
    fps: 20,
    loop: false
  },
  tiltHead: {
    label: "首傾げ",
    folderPath: "./assets/dog-png/首傾げ",
    prefix: "首傾げ_export",
    startIndex: 0,
    endIndex: 60,
    digits: 4,
    ext: "png",
    fps: 20,
    loop: false,
    moveFrom: { left: 37, bottom: 21, width: 30 },
    moveTo:   { left: 37, bottom: 19, width: 33 }
  },
  walkBack: {
    label: "後ろ歩き",
    folderPath: "./assets/dog-png/後ろ歩き",
    prefix: "背後歩行_export",
    startIndex: 0,
    endIndex: 40,
    digits: 4,
    ext: "png",
    fps: 20,
    loop: false
  },
  runHappy: {
    label: "喜びながら走ってくる",
    folderPath: "./assets/dog-png/喜びながら走ってくる",
    prefix: "嬉しそうに駆け寄る_export",
    startIndex: 0,
    endIndex: 30,
    digits: 4,
    ext: "png",
    fps: 20,
    loop: false,
    moveFrom: { left: 37, bottom: 19, width: 33 },
    moveTo:   { left: 53, bottom: 4, width: 54 }
  },
  sitFlat: {
    label: "おすわりぺたんこ",
    folderPath: "./assets/dog-png/おすわりぺたんこ",
    prefix: "おすわり_export",
    startIndex: 0,
    endIndex: 40,
    digits: 4,
    ext: "png",
    fps: 23,
    loop: true
  },
  sit: {
    label: "おすわり",
    folderPath: "./assets/dog-png/おすわり",
    prefix: "おすわり_export",
    startIndex: 0,
    endIndex: 40,
    digits: 4,
    ext: "png",
    fps: 23,
    loop: false
  },
  paw: {
    label: "お手",
    folderPath: "./assets/dog-png/お手",
    prefix: "おて_export",
    startIndex: 0,
    endIndex: 40,
    digits: 4,
    ext: "png",
    fps: 20,
    loop: false
  },
  okawari: {
    label: "おかわり",
    folderPath: "./assets/dog-png/おかわり",
    prefix: "おかわり_export",
    startIndex: 0,
    endIndex: 40,
    digits: 4,
    ext: "png",
    fps: 20,
    loop: false
  },
  eat: {
    label: "ごはん食べる",
    folderPath: "./assets/dog-png/ごはん食べる",
    prefix: "ご飯を食べる餌無し_export",
    startIndex: 0,
    endIndex: 40,
    digits: 4,
    ext: "png",
    fps: 19,
    loop: false
  },
  eatEnd: {
    label: "ごはん食べ終わり",
    folderPath: "./assets/dog-png/ごはん食べ終わり",
    prefix: "ごはん食べ終わり餌無し_export",
    startIndex: 0,
    endIndex: 26,
    digits: 4,
    ext: "png",
    fps: 19,
    loop: false
  },
  wagTailAfterEat: {
    label: "おすわりしっぽぶんぶん",
    folderPath: "./assets/dog-png/おすわりしっぽぶんぶん",
    prefix: "おすわりしっぽぶんぶん_export",
    startIndex: 0,
    endIndex: 40,
    digits: 4,
    ext: "png",
    fps: 20,
    loop: true
  },
  praiseClatter: {
    label: "カチャカチャ手無し",
    folderPath: "./assets/dog-png/カチャカチャ手無し",
    prefix: "カチャカチャ_export",
    startIndex: 0,
    endIndex: 20,
    digits: 4,
    ext: "png",
    fps: 20,
    loop: false
  },
  praiseJump: {
    label: "ぴょんぴょん手無し",
    folderPath: "./assets/dog-png/ぴょんぴょん手無し",
    prefix: "ぴょんぴょん_export",
    startIndex: 0,
    endIndex: 20,
    digits: 4,
    ext: "png",
    fps: 20,
    loop: false
  }
};

const frameCache = new Map();
let timerId = null;
let actionToken = 0;

function setFoodState(visible, imageType = "withFood") {
  foodImg.src = FOOD_PATHS[imageType] || FOOD_PATHS.withFood;
  foodImg.classList.toggle("is-visible", visible);
}

function buildFrameUrls(cfg) {
  const urls = [];
  for (let i = cfg.startIndex; i <= cfg.endIndex; i++) {
    const numStr = String(i).padStart(cfg.digits, "0");
    const rawPath = `${cfg.folderPath}/${cfg.prefix}${numStr}.${cfg.ext}`;
    urls.push(encodeURI(rawPath));
  }
  return urls;
}

async function loadMotionFrames(key, { silent = false } = {}) {
  if (frameCache.has(key)) {
    return frameCache.get(key);
  }

  const cfg = MOTIONS[key];
  const urls = buildFrameUrls(cfg);

  const results = await Promise.all(
    urls.map(
      (url) =>
        new Promise((resolve) => {
          const img = new Image();
          img.onload = () => resolve({ url, ok: true });
          img.onerror = () => resolve({ url, ok: false });
          img.src = url;
        })
    )
  );

  const failed = results.filter((r) => !r.ok);
  if (failed.length > 0) {
    return {
      ok: false,
      failedCount: failed.length,
      totalCount: urls.length,
      samplePath: decodeURI(failed[0].url)
    };
  }

  const successInfo = { ok: true, urls };
  frameCache.set(key, successInfo);
  return successInfo;
}

function stopCurrentPlayback() {
  if (timerId !== null) {
    clearInterval(timerId);
    timerId = null;
  }
}

function applyFramePosition(cfg, frameIndex, totalFrames) {
  if (!cfg.moveFrom || !cfg.moveTo) {
    dogImg.style.left = "";
    dogImg.style.bottom = "";
    dogImg.style.width = "";
    return;
  }
  const progress = totalFrames > 1 ? frameIndex / (totalFrames - 1) : 1;
  const left = cfg.moveFrom.left + (cfg.moveTo.left - cfg.moveFrom.left) * progress;
  const bottom = cfg.moveFrom.bottom + (cfg.moveTo.bottom - cfg.moveFrom.bottom) * progress;
  const width = cfg.moveFrom.width + (cfg.moveTo.width - cfg.moveFrom.width) * progress;

  dogImg.style.left = `${left}%`;
  dogImg.style.bottom = `${bottom}%`;
  dogImg.style.width = `${width}%`;
}

function playMotion(key, token, { forceLoop = null } = {}) {
  stopCurrentPlayback();
  const cfg = MOTIONS[key];
  const shouldLoop = forceLoop !== null ? forceLoop : cfg.loop;

  dogImg.className = `dog-img ${key}`;

  return new Promise(async (resolve) => {
    const loaded = await loadMotionFrames(key);
    if (token !== actionToken) {
      resolve(false);
      return;
    }
    if (!loaded.ok) {
      console.warn(`「${cfg.label}」読込エラー(${loaded.failedCount}/${loaded.totalCount}枚): ${loaded.samplePath}`);
      resolve(false);
      return;
    }

    const { urls } = loaded;
    let frameIndex = 0;
    dogImg.src = urls[0];
    applyFramePosition(cfg, 0, urls.length);

    timerId = setInterval(() => {
      if (token !== actionToken) {
        stopCurrentPlayback();
        resolve(false);
        return;
      }

      frameIndex += 1;
      if (frameIndex >= urls.length) {
        if (shouldLoop) {
          frameIndex = 0;
          dogImg.src = urls[0];
          applyFramePosition(cfg, 0, urls.length);
        } else {
          stopCurrentPlayback();
          dogImg.src = urls[urls.length - 1];
          applyFramePosition(cfg, urls.length - 1, urls.length);
          resolve(true);
        }
        return;
      }

      dogImg.src = urls[frameIndex];
      applyFramePosition(cfg, frameIndex, urls.length);
    }, 1000 / cfg.fps);
  });
}