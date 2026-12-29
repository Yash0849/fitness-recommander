const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  REQUIRED_LANDMARKS,
  areLandmarksVisible,
  calculateAngle,
  getSquatAngles,
  getPushupAngles,
  getDeadliftAngles,
  getPlankAngles,
} = require('../utils/poseAngles');

const makeLandmarks = (overrides = {}, visibility = 0.9, length = 33) => {
  const arr = Array.from({ length }, () => ({ x: 0.5, y: 0.5, z: 0, visibility }));
  for (const [idx, pt] of Object.entries(overrides)) {
    arr[Number(idx)] = { z: 0, visibility, ...pt };
  }
  return arr;
};

describe('poseAngles', () => {
  it('calculates right, straight, and zero angles accurately', () => {
    assert.equal(calculateAngle({ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 1, y: 0 }), 90);
    assert.equal(calculateAngle({ x: -1, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 }), 180);
    assert.equal(calculateAngle({ x: 1, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 }), 0);
    // Reflex angle wraps to <= 180
    assert.equal(calculateAngle({ x: 1, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 1 }), 90);
  });

  it('computes accurate squat, pushup, deadlift, and plank angles for known landmarks', () => {
    const standing = makeLandmarks({
      11: { x: 0.5, y: 0.2 }, 12: { x: 0.5, y: 0.2 },
      13: { x: 0.5, y: 0.35 }, 14: { x: 0.5, y: 0.35 },
      15: { x: 0.5, y: 0.5 }, 16: { x: 0.5, y: 0.5 },
      23: { x: 0.5, y: 0.5 }, 24: { x: 0.5, y: 0.5 },
      25: { x: 0.5, y: 0.7 }, 26: { x: 0.5, y: 0.7 },
      27: { x: 0.5, y: 0.9 }, 28: { x: 0.5, y: 0.9 },
    });

    const squat = getSquatAngles(standing);
    assert.equal(squat.kneeAngle, 180);
    assert.equal(squat.hipAngle, 180);
    assert.equal(squat.torsoLean, 0);

    const pushup = getPushupAngles(standing);
    assert.equal(pushup.elbowAngle, 180);
    assert.equal(pushup.bodyLine, 0);

    const deadlift = getDeadliftAngles(standing);
    assert.equal(deadlift.backAngle, 180);
    assert.equal(deadlift.kneeAngle, 180);

    const plank = getPlankAngles(standing);
    assert.equal(plank.bodyLine, 0);
  });

  it('validates landmark array length and visibility', () => {
    assert.equal(areLandmarksVisible([], REQUIRED_LANDMARKS.squat), false);
    assert.equal(areLandmarksVisible(makeLandmarks({}, 0.9, 28), REQUIRED_LANDMARKS.squat), false);
    assert.equal(areLandmarksVisible(makeLandmarks({}, 0.3, 33), REQUIRED_LANDMARKS.squat), false);
    assert.equal(areLandmarksVisible(makeLandmarks({ 28: { x: NaN, y: 0.5 } }, 0.9, 33), REQUIRED_LANDMARKS.squat), false);
    assert.equal(areLandmarksVisible(makeLandmarks({}, 0.9, 33), REQUIRED_LANDMARKS.squat), true);
  });

  it('safely handles empty or incomplete landmark arrays without throwing', () => {
    const squat = getSquatAngles([]);
    const pushup = getPushupAngles([{ x: 0.1, y: 0.2 }]);
    const deadlift = getDeadliftAngles([]);
    const plank = getPlankAngles([]);

    assert.ok(Number.isFinite(squat.kneeAngle));
    assert.ok(Number.isFinite(pushup.elbowAngle));
    assert.ok(Number.isFinite(deadlift.backAngle));
    assert.ok(Number.isFinite(plank.bodyLine));
  });
});
