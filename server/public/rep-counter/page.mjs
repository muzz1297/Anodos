// The camera screen of the app. It runs in a web view: the app opens it with
// ?exercise=push-ups and gets a message with the number of reps at the end.
// The pictures are only looked at here. Nothing in this page sends them away,
// and the server's headers (lib/repCounter.ts) don't let it.
import { createCounter } from './counter.mjs';

// Never changes for one version, so phones keep it after the first download.
const TRACKING = new URL('tracking/1.5.0/', import.meta.url).href;
const SLOW_MS = 180;
const HINT_MS = 2000;

const EXERCISES = {
  'push-ups': {
    name: 'push-ups',
    tips: [
      'Put your phone on the floor against something, about 2 metres away and to your side.',
      'Your arms, head and hips have to stay in the picture.',
      'Start with straight arms. Every push-up counts when your arms are straight again.',
    ],
    ready: 'Get into position: hands on the floor, arms straight.',
    tooShort: 'Go lower for a full push-up.',
  },
  'pull-ups': {
    name: 'pull-ups',
    tips: [
      'Put your phone 2 to 3 metres from the bar, in front of or behind you.',
      'The bar and your body down to the hips have to stay in the picture.',
      'Start hanging with straight arms. Every pull-up counts when your chin is over the bar.',
    ],
    ready: 'Hang from the bar with straight arms.',
    tooShort: 'Get your chin over the bar.',
  },
};
const LINES = [
  [11, 13], [13, 15], [12, 14], [14, 16], [11, 12], [11, 23], [12, 24], [23, 24],
];

const byId = (id) => document.getElementById(id);
const id = new URLSearchParams(location.search).get('exercise');
const exercise = EXERCISES[id];
const video = byId('video');
const canvas = byId('lines');
const draw = canvas.getContext('2d');

let tracker = null;
let counter = null;
let stream = null;
let sound = null;
let facingMode = 'user';
let running = false;
// Counted before the camera was flipped.
let earlier = 0;
let counted = 0;
let total = 0;
let hintUntil = 0;
// How long one picture takes, on average. The first one takes much longer.
let pictureMs = null;

const show = (step) => {
  document.body.dataset.step = step;
};

const setText = (element, text) => {
  if (element.textContent !== text) element.textContent = text;
};

const setTotal = (reps) => {
  total = Math.min(9999, Math.max(0, reps));
  setText(byId('total'), String(total));
  byId('use').disabled = total === 0;
};

const finish = (note) => {
  stopCamera();
  setTotal(counted);
  setText(byId('note'), note);
  show('result');
};

/** Shows what went wrong, but never throws away reps that were counted. */
const fail = (message) => {
  if (counted > 0) return finish(message);
  stopCamera();
  setText(byId('problem'), message);
  show('error');
};

const send = (message) =>
  window.ReactNativeWebView?.postMessage(JSON.stringify(message));

const beep = () => {
  if (sound?.state !== 'running') return;
  const tone = sound.createOscillator();
  const volume = sound.createGain();
  tone.frequency.value = 880;
  volume.gain.setValueAtTime(0.4, sound.currentTime);
  volume.gain.exponentialRampToValueAtTime(0.001, sound.currentTime + 0.2);
  tone.connect(volume).connect(sound.destination);
  tone.start();
  tone.stop(sound.currentTime + 0.2);
};

const drawLines = (image) => {
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  if (!image) return;

  draw.lineWidth = canvas.height / 120;
  draw.lineCap = 'round';
  draw.strokeStyle = '#FF6B35';
  draw.beginPath();
  for (const [from, to] of LINES) {
    if (image[from].visibility < 0.5 || image[to].visibility < 0.5) continue;
    draw.moveTo(image[from].x * canvas.width, image[from].y * canvas.height);
    draw.lineTo(image[to].x * canvas.width, image[to].y * canvas.height);
  }
  draw.stroke();
};

const describe = ({ seen, phase, hint }, now) => {
  if (hint === 'TOO_SHORT') hintUntil = now + HINT_MS;
  if (now < hintUntil) return exercise.tooShort;
  if (phase !== 'SEARCHING') {
    return pictureMs > SLOW_MS
      ? 'This phone is slow at this. Fast reps may be missed.'
      : 'Counting.';
  }
  return seen
    ? exercise.ready
    : "I can't see your arms and hips. Move back or turn the phone.";
};

const look = () => {
  const now = performance.now();
  const { landmarks, worldLandmarks } = tracker.detectForVideo(video, now);
  const result = counter.update(
    landmarks[0],
    worldLandmarks[0],
    now,
    video.videoWidth / video.videoHeight
  );
  const spent = performance.now() - now;
  pictureMs = pictureMs === null ? 0 : pictureMs + 0.05 * (spent - pictureMs);

  if (earlier + result.reps > counted) {
    counted = earlier + result.reps;
    hintUntil = 0;
    beep();
  }
  setText(byId('reps'), String(counted));
  setText(byId('status'), describe(result, now));
  drawLines(landmarks[0]);
};

let lastPicture = -1;
const loop = () => {
  if (!running) return;
  try {
    if (video.readyState >= 2 && video.currentTime !== lastPicture) {
      lastPicture = video.currentTime;
      look();
    }
  } catch (error) {
    console.error(error);
    fail('The counter stopped. Try again, or type in the number yourself.');
    return;
  }
  requestAnimationFrame(loop);
};

function stopCamera() {
  running = false;
  stream?.getTracks().forEach((track) => track.stop());
  stream = null;
  video.srcObject = null;
}

const startCamera = async () => {
  stopCamera();
  earlier = counted;
  counter = createCounter(id);
  setText(byId('reps'), String(counted));
  setText(byId('status'), 'Starting the camera...');
  show('counting');

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode, width: { ideal: 640 }, height: { ideal: 480 } },
    });
    // Another app can take the camera away, for example during a call.
    stream.getVideoTracks()[0].onended = () => {
      if (running) fail('The camera was turned off.');
    };
    video.className = canvas.className = facingMode === 'user' ? 'mirrored' : '';
    video.srcObject = stream;
    await video.play();
    running = true;
    loop();
  } catch (error) {
    console.error(error);
    fail(
      error.name === 'NotAllowedError'
        ? "ANODOS isn't allowed to use the camera. You can change that in your phone's settings."
        : "The camera didn't start. Close other apps that use it and try again."
    );
  }
};

const loadTracker = async () => {
  const { PoseLandmarker } = await import(`${TRACKING}vision_bundle.mjs`);
  tracker = await PoseLandmarker.createFromOptions(
    {
      wasmLoaderPath: `${TRACKING}vision_wasm_internal.js`,
      wasmBinaryPath: `${TRACKING}vision_wasm_internal.wasm`,
    },
    {
      baseOptions: {
        modelAssetPath: `${TRACKING}pose_landmarker_lite.task`,
        delegate: 'CPU',
      },
      runningMode: 'VIDEO',
      numPoses: 1,
    }
  );
  setText(byId('loading'), 'Ready.');
  byId('start').disabled = false;
};

byId('start').onclick = () => {
  // Phones only allow sound after a tap.
  sound ??= new AudioContext();
  void sound.resume();
  counted = 0;
  void startCamera();
};
byId('flip').onclick = () => {
  facingMode = facingMode === 'user' ? 'environment' : 'user';
  void startCamera();
};
byId('finish').onclick = () => finish('Not right? Correct it with − and +.');
byId('less').onclick = () => setTotal(total - 1);
byId('more').onclick = () => setTotal(total + 1);
byId('again').onclick = byId('start').onclick;
byId('use').onclick = () => send({ type: 'done', reps: total, counted });
byId('retry').onclick = () => location.reload();
window.addEventListener('pagehide', stopCamera);

if (!exercise) {
  fail("The camera can't count this exercise.");
} else {
  document.querySelectorAll('.exercise').forEach((element) => {
    element.textContent = exercise.name;
  });
  document.querySelector('.tips').append(
    ...exercise.tips.map((tip) =>
      Object.assign(document.createElement('li'), { textContent: tip })
    )
  );

  if (!navigator.mediaDevices) {
    fail('The camera only works if the address of the server starts with https.');
  } else {
    loadTracker().catch((error) => {
      console.error(error);
      fail("The counter couldn't be loaded. Check your connection and try again.");
    });
  }
}
