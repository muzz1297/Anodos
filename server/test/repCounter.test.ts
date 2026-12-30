import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import { pathToFileURL } from 'node:url';

// Where the body tracking saw the joints in real videos (Wikimedia Commons, see
// "source" in the file). No pictures, only positions: per picture the time in
// ms, then for each joint x, y and visibility in the picture and x, y, z in
// metres.
const JOINTS = [9, 10, 11, 12, 13, 14, 15, 16, 23, 24];
const movements: {
  name: string;
  aspect: number;
  frames: number[][];
}[] = JSON.parse(
  readFileSync(path.join(__dirname, 'data/movements.json'), 'utf8')
);

type Joint = { x: number; y: number; z?: number; visibility?: number };

const read = ([time, ...numbers]: number[]) => {
  if (numbers.length === 0) return { time };

  const image: Joint[] = [];
  const world: Joint[] = [];
  JOINTS.forEach((joint, index) => {
    const [x, y, visibility, ...place] = numbers.slice(index * 6);
    image[joint] = { x, y, visibility };
    world[joint] = { x: place[0], y: place[1], z: place[2] };
  });

  return { time, image, world };
};

/** Plays a movement to the counter, `every` how many pictures it gets one. */
const play = async (
  name: string,
  exercise: string,
  { every = 1, change = (image: Joint[]) => image } = {}
) => {
  const page = path.join(__dirname, '../public/rep-counter/counter.mjs');
  const { createCounter } = await import(pathToFileURL(page).href);
  const counter = createCounter(exercise);
  const movement = movements.find((item) => item.name === name)!;
  let result = { reps: 0, phase: '', seen: false };
  const hints: string[] = [];

  movement.frames.forEach((frame, index) => {
    if (index % every) return;
    const { time, image, world } = read(frame);
    result = counter.update(image && change(image), world, time, movement.aspect);
    const { hint } = result as { hint?: string };
    if (hint) hints.push(hint);
  });

  return { ...result, hints };
};

describe('Counting reps', () => {
  // Counted by eye in the videos.
  const expected = [
    ['push-ups from the side', 5, 0],
    ['slow push-ups, then standing up', 3, 0],
    ['a pull-up from behind', 0, 1],
    ['pull-ups, then standing next to the bar', 0, 2],
    ['shoulder presses with a barbell', 0, 0],
    ['arms stretched out while lying, then a push-up', 1, 0],
  ] as const;

  for (const [name, pushUps, pullUps] of expected) {
    test(`${name}: ${pushUps} push-ups, ${pullUps} pull-ups`, async () => {
      assert.equal((await play(name, 'push-ups')).reps, pushUps);
      assert.equal((await play(name, 'pull-ups')).reps, pullUps);
    });
  }

  test('pull-ups are also counted by a phone that manages 5 pictures a second', async () => {
    const { reps } = await play('pull-ups, then standing next to the bar', 'pull-ups', {
      every: 2,
    });
    assert.equal(reps, 2);
  });

  test('it does not matter which side is filmed', async () => {
    const mirror = (image: Joint[]) =>
      image.map((joint) => ({ ...joint, x: 1 - joint.x }));

    const { reps } = await play('push-ups from the side', 'push-ups', {
      change: mirror,
    });
    assert.equal(reps, 5);
  });

  test('arms that are not clearly visible are not counted', async () => {
    const hide = (image: Joint[]) =>
      image.map((joint) => ({ ...joint, visibility: 0.3 }));

    const { reps, seen } = await play('push-ups from the side', 'push-ups', {
      change: hide,
    });
    assert.equal(reps, 0);
    assert.equal(seen, false);
  });

  test('a try that does not count gets a hint', async () => {
    const { hints } = await play('shoulder presses with a barbell', 'pull-ups');
    assert.ok(hints.includes('TOO_SHORT'));
  });
});
