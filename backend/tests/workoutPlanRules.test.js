const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  createDayPlan,
  getExercisesForType,
  applyInjuryAdjustments,
  applySleepAdjustments,
} = require('../utils/workoutPlanRules');
const { generateWorkoutPlan } = require('../services/workoutRecommendationService');

describe('workoutPlanRules', () => {
  it('returns exercises for Lower Strength across experience levels', () => {
    for (const level of ['beginner', 'intermediate', 'advanced']) {
      const exercises = getExercisesForType('Lower Strength', level);
      assert.ok(exercises.length > 0, `Expected Lower Strength exercises for ${level}`);
    }
  });

  it('preserves 0-minute duration on Rest days in createDayPlan', () => {
    const restDay = createDayPlan({
      workoutType: 'Rest',
      exercises: [],
      duration: 0,
      intensity: 'low',
    });
    assert.equal(restDay.duration, 0);
    assert.deepEqual(restDay.exercises, []);
  });

  it('keeps Rest days at 0 duration when sleepQuality is poor', () => {
    const restDay = createDayPlan({
      workoutType: 'Rest',
      exercises: [],
      duration: 0,
      intensity: 'low',
      focus: 'Rest and recovery',
    });
    const adjusted = applySleepAdjustments(restDay, 'poor');
    assert.equal(adjusted.workoutType, 'Rest');
    assert.equal(adjusted.duration, 0);
    assert.deepEqual(adjusted.exercises, []);
  });

  it('swaps high-intensity days to Recovery Reset when sleepQuality is poor', () => {
    const hardDay = createDayPlan({
      workoutType: 'Sprint Intervals',
      exercises: getExercisesForType('Sprint Intervals', 'advanced'),
      duration: 65,
      intensity: 'high',
    });
    const adjusted = applySleepAdjustments(hardDay, 'poor');
    assert.equal(adjusted.workoutType, 'Recovery Reset');
    assert.equal(adjusted.intensity, 'low');
    assert.equal(adjusted.duration, 30);
    assert.ok(adjusted.warnings.length > 0);
  });

  it('leaves days unchanged when sleepQuality is not poor', () => {
    const day = createDayPlan({
      workoutType: 'Push Day',
      exercises: getExercisesForType('Push Day', 'intermediate'),
      duration: 50,
      intensity: 'moderate',
    });
    assert.deepEqual(applySleepAdjustments(day, 'good'), day);
    assert.deepEqual(applySleepAdjustments(day, 'average'), day);
  });

  it('applies knee, shoulder, and back injury substitutions cleanly', () => {
    const baseDay = createDayPlan({
      workoutType: 'Full Body',
      duration: 50,
      intensity: 'moderate',
      exercises: [
        { name: 'Back Squat', sets: 4, reps: 8, duration: 0, notes: '', substitutedFrom: '' },
        { name: 'Overhead Press', sets: 3, reps: 10, duration: 0, notes: '', substitutedFrom: '' },
        { name: 'Romanian Deadlift', sets: 4, reps: 8, duration: 0, notes: '', substitutedFrom: '' },
      ],
    });

    const adjusted = applyInjuryAdjustments(baseDay, ['knee pain', 'shoulder impingement', 'lower back']);
    assert.equal(adjusted.exercises[0].name, 'Leg Press');
    assert.equal(adjusted.exercises[0].substitutedFrom, 'Back Squat');
    assert.equal(adjusted.exercises[1].name, 'Landmine Press');
    assert.equal(adjusted.exercises[1].substitutedFrom, 'Overhead Press');
    assert.equal(adjusted.exercises[2].name, 'Glute Bridge');
    assert.equal(adjusted.exercises[2].substitutedFrom, 'Romanian Deadlift');
    assert.equal(adjusted.warnings.length, 3);
  });

  it('applies poor-sleep high-intensity swap and Rest guard inside generateWorkoutPlan', () => {
    const plan = generateWorkoutPlan({
      goal: 'weight-loss',
      bmi: 24,
      age: 28,
      sleepHours: 4.5,
      injuryHistory: [],
      experienceLevel: 'advanced',
    });
    assert.equal(plan.sleepQuality, 'poor');
    assert.equal(plan.weeklyPlan.monday.workoutType, 'Recovery Reset');
    assert.equal(plan.weeklyPlan.sunday.workoutType, 'Rest');
    assert.equal(plan.weeklyPlan.sunday.duration, 0);
  });
});
