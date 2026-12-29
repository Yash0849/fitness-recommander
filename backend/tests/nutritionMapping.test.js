const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  mapPredictionToFood,
  estimateNutritionFromPredictions,
} = require('../utils/nutritionMapping');

describe('nutritionMapping', () => {
  it('matches exact multi-word phrases and whole-word tokens', () => {
    assert.equal(mapPredictionToFood('ice cream'), 'icecream');
    assert.equal(mapPredictionToFood('vanilla ice cream scoop'), 'icecream');
    assert.equal(mapPredictionToFood('french fries'), 'fries');
    assert.equal(mapPredictionToFood('crispy french fries'), 'fries');
    assert.equal(mapPredictionToFood('chicken breast'), 'chicken breast');
    assert.equal(mapPredictionToFood('grilled chicken breast'), 'chicken breast');
    assert.equal(mapPredictionToFood('pepperoni pizza'), 'pizza');
    assert.equal(mapPredictionToFood('masala dosa'), 'dosa');
  });

  it('does not misclassify ambiguous words', () => {
    assert.notEqual(mapPredictionToFood('orange juice'), 'icecream');
    assert.equal(mapPredictionToFood('orange juice'), null);

    assert.notEqual(mapPredictionToFood('french toast'), 'fries');
    assert.equal(mapPredictionToFood('french toast'), null);

    assert.notEqual(mapPredictionToFood('cinnamon roll'), 'wrap');
    assert.equal(mapPredictionToFood('cinnamon roll'), null);

    assert.notEqual(mapPredictionToFood('iceberg lettuce'), 'icecream');
    assert.equal(mapPredictionToFood('iceberg lettuce'), null);

    assert.notEqual(mapPredictionToFood('cream cheese'), 'icecream');
    assert.equal(mapPredictionToFood('cream cheese'), null);
  });

  it('handles fallback nutrition estimation without ambiguous matches', () => {
    assert.deepEqual(
      estimateNutritionFromPredictions([{ label: 'orange juice', confidence: 0.9 }], 'drink.jpg'),
      []
    );
    assert.deepEqual(
      estimateNutritionFromPredictions([{ label: 'cinnamon roll', confidence: 0.85 }], 'bakery.jpg'),
      []
    );
    const toastEstimate = estimateNutritionFromPredictions(
      [{ label: 'french toast', confidence: 0.8 }],
      'breakfast.jpg'
    );
    assert.equal(toastEstimate[0]?.foodName, 'bread');
  });

  it('safely returns null for empty or non-string labels', () => {
    assert.equal(mapPredictionToFood(''), null);
    assert.equal(mapPredictionToFood('   '), null);
    assert.equal(mapPredictionToFood(null), null);
    assert.equal(mapPredictionToFood(undefined), null);
  });
});
