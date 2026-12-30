// Counts push-ups and pull-ups from the joints that the body tracking finds in
// each picture. Knows nothing about cameras or pages, so it can be tested.

// Joints, numbered as in MediaPipe's pose landmarker.
const MOUTH = [9, 10];
const SHOULDERS = [11, 12];
const ELBOWS = [13, 14];
const WRISTS = [15, 16];
const HIPS = [23, 24];

// Joints the tracking is less sure about are guesses.
const VISIBLE = 0.5;
// How long someone has to hold the starting position before counting begins.
const READY_MS = 300;
// Out of position or out of the picture for longer than this: start again.
const LOST_MS = 1500;
// Faster than this is a tracking error, not a rep.
const MIN_REP_MS = 500;
// Evens out jitter in the elbow angle.
const SMOOTH_MS = 80;

// With straight arms, the shoulders are at least this far (in metres) above
// the hands in a push-up, or below them when hanging from a bar.
const MIN_REACH = 0.28;
// The shoulders move at least this far (in metres) in a rep.
const MIN_TRAVEL = 0.1;
// The hands stay where they are. If they move more than this share of what the
// shoulders do, it's another exercise, such as a shoulder press or a row.
const MAX_HAND_SHARE = 0.7;

// Angles at the elbow: arms straight, arms bent enough for a rep, and arms
// bent enough to have been a try at one.
const RULES = {
  'push-ups': { straight: 148, bent: 118, tried: 135 },
  'pull-ups': { straight: 142, bent: 120, tried: 120 },
};

const minus = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const length = (v) => Math.hypot(v.x, v.y, v.z);
const middle = (joints, [a, b], axis) => (joints[a][axis] + joints[b][axis]) / 2;

/** Angle at the elbow in degrees: 180 is a straight arm. */
const elbowAngle = (joints, side) => {
  const upper = minus(joints[SHOULDERS[side]], joints[ELBOWS[side]]);
  const lower = minus(joints[WRISTS[side]], joints[ELBOWS[side]]);
  const cos =
    (upper.x * lower.x + upper.y * lower.y + upper.z * lower.z) /
    (length(upper) * length(lower) || 1);

  return (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI;
};

/**
 * What the picture shows, or null without a clearly visible arm.
 * `image` has the joints' places in the picture (0 to 1), `world` in metres
 * around the hips. `aspect` is the picture's width divided by its height.
 */
const readBody = (image, world, aspect) => {
  const sides = [0, 1].filter((side) =>
    [SHOULDERS, ELBOWS, WRISTS].every(
      (joint) => image[joint[side]].visibility >= VISIBLE
    )
  );

  if (sides.length === 0) return null;

  const place = (joint) => ({ x: image[joint].x * aspect, y: image[joint].y });
  const flatLength = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const lines = sides.flatMap((side) => [
    [SHOULDERS[side], ELBOWS[side]],
    [ELBOWS[side], WRISTS[side]],
    [SHOULDERS[side], HIPS[side]],
  ]);
  const total = (length) => lines.reduce((sum, [a, b]) => sum + length(a, b), 0);
  // How many metres one picture height is, where the person is.
  const metres =
    total((a, b) => flatLength(world[a], world[b])) /
    (total((a, b) => flatLength(place(a), place(b))) || 1);
  const average = (value) =>
    sides.reduce((sum, side) => sum + value(side), 0) / sides.length;

  const torso = Math.hypot(
    ...['x', 'y', 'z'].map(
      (axis) => middle(world, HIPS, axis) - middle(world, SHOULDERS, axis)
    )
  );

  return {
    angle: average((side) => elbowAngle(world, side)),
    sides,
    metres,
    hands: WRISTS.map(place),
    shoulders: SHOULDERS.map(place),
    // Height of the shoulders above the hands. In the picture, y grows
    // downwards.
    reach:
      average((side) => image[WRISTS[side]].y - image[SHOULDERS[side]].y) *
      metres,
    // 1 when upright, 0 when lying flat.
    upright:
      (middle(world, HIPS, 'y') - middle(world, SHOULDERS, 'y')) / (torso || 1),
    handsAboveShoulders: sides.every(
      (side) => image[WRISTS[side]].y < image[SHOULDERS[side]].y
    ),
    chinOverBar:
      middle(image, MOUTH, 'y') <
      Math.max(...sides.map((side) => image[WRISTS[side]].y)),
  };
};

/** Whether the shoulders moved between two pictures and the hands didn't. */
const movedAroundHands = (before, body) => {
  const moved = (joints) =>
    (body.sides.reduce(
      (sum, side) =>
        sum +
        Math.hypot(
          body[joints][side].x - before[joints][side].x,
          body[joints][side].y - before[joints][side].y
        ),
      0
    ) /
      body.sides.length) *
    before.metres;
  const travel = moved('shoulders');

  return travel >= MIN_TRAVEL && moved('hands') <= travel * MAX_HAND_SHARE;
};

export const createCounter = (exercise) => {
  const rules = RULES[exercise];
  if (!rules) throw new Error(`Can't count ${exercise}`);

  const isPushUp = exercise === 'push-ups';
  const inPosition = isPushUp
    ? (body) => !body.handsAboveShoulders && body.upright < 0.6
    : (body) => body.handsAboveShoulders && body.upright > 0.5;

  let reps = 0;
  // SEARCHING -> START (arms straight) <-> HALFWAY
  let phase = 'SEARCHING';
  let angle = null;
  // The last picture with straight arms.
  let start = null;
  // The picture with the most bent arms in this push-up.
  let halfway = null;
  let lastTime = 0;
  let readySince = null;
  let lastInPosition = 0;
  let lastRepAt = -Infinity;
  let smallest = 180;

  const isAtTheBar = (body) =>
    angle <= rules.bent && body.chinOverBar && movedAroundHands(start, body);

  const count = (time) => {
    if (time - lastRepAt < MIN_REP_MS) return;
    reps += 1;
    lastRepAt = time;
  };

  /**
   * Returns `{ reps, phase, hint, seen }` for the picture taken at `time` (ms).
   * `seen` says whether an arm is clearly visible.
   */
  const update = (image, world, time, aspect) => {
    const body = image && world ? readBody(image, world, aspect) : null;
    const seen = body !== null;
    let hint = null;

    if (!body || !inPosition(body)) {
      readySince = null;
      if (time - lastInPosition > LOST_MS) {
        phase = 'SEARCHING';
        angle = null;
      }
      return { reps, phase, hint, seen };
    }

    const weight =
      angle === null ? 1 : 1 - Math.exp(-(time - lastTime) / SMOOTH_MS);
    angle = angle === null ? body.angle : angle + weight * (body.angle - angle);
    lastTime = time;
    lastInPosition = time;

    const straight =
      angle >= rules.straight && Math.abs(body.reach) >= MIN_REACH;

    if (phase === 'SEARCHING') {
      if (!straight) readySince = null;
      else if (readySince === null) readySince = time;
      else if (time - readySince >= READY_MS) {
        phase = 'START';
        smallest = 180;
      }
    } else if (phase === 'START') {
      smallest = Math.min(smallest, angle);

      if (isPushUp ? angle <= rules.bent : isAtTheBar(body)) {
        phase = 'HALFWAY';
        halfway = body;
        // A pull-up counts at the top. Coming down is part of the next one.
        if (!isPushUp) count(time);
      } else if (straight) {
        if (smallest <= rules.tried) hint = 'TOO_SHORT';
        smallest = 180;
      }
    } else if (straight) {
      phase = 'START';
      smallest = 180;
      // A push-up counts when the arms are straight again.
      if (isPushUp && movedAroundHands(halfway, body)) count(time);
    } else if (body.angle < halfway.angle) {
      halfway = body;
    }

    if (straight) start = body;

    return { reps, phase, hint, seen };
  };

  return { update };
};
