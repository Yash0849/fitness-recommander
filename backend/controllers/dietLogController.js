const DietLog = require('../models/DietLog');

const pickMealFields = (meal) => {
  if (!meal || typeof meal !== 'object' || Array.isArray(meal)) {
    return null;
  }

  const picked = {};
  if (meal.name !== undefined) picked.name = meal.name;
  if (meal.calories !== undefined) picked.calories = meal.calories;
  if (meal.protein !== undefined) picked.protein = meal.protein;
  if (meal.carbs !== undefined) picked.carbs = meal.carbs;
  if (meal.fat !== undefined) picked.fat = meal.fat;
  return picked;
};

const pickDietLogFields = (body) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Invalid request body' };
  }

  const fields = {};

  if (body.date !== undefined) fields.date = body.date;
  if (body.mealType !== undefined) fields.mealType = body.mealType;
  if (body.totalCalories !== undefined) fields.totalCalories = body.totalCalories;

  if (body.meals !== undefined) {
    if (!Array.isArray(body.meals)) {
      return { error: 'Meals must be an array' };
    }

    const sanitizedMeals = body.meals.map(pickMealFields);
    if (sanitizedMeals.some((meal) => meal === null)) {
      return { error: 'Each meal must be an object' };
    }
    fields.meals = sanitizedMeals;
  }

  return { fields };
};

const handleControllerError = (res, err, fallbackMessage) => {
  if (err.name === 'ValidationError' || err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid diet log data' });
  }
  console.error(fallbackMessage, err);
  return res.status(500).json({ message: fallbackMessage });
};

exports.createDietLog = async (req, res) => {
  try {
    const { fields, error } = pickDietLogFields(req.body);
    if (error) {
      return res.status(400).json({ message: error });
    }

    const dietLog = new DietLog({
      ...fields,
      user: req.user.id,
    });
    await dietLog.save();
    return res.status(201).json(dietLog);
  } catch (err) {
    return handleControllerError(res, err, 'Error creating diet log');
  }
};

exports.getDietLogs = async (req, res) => {
  try {
    const logs = await DietLog.find({ user: req.user.id });
    return res.json(logs);
  } catch (err) {
    return handleControllerError(res, err, 'Error fetching diet logs');
  }
};

exports.updateDietLog = async (req, res) => {
  try {
    const { fields, error } = pickDietLogFields(req.body);
    if (error) {
      return res.status(400).json({ message: error });
    }

    if (Object.keys(fields).length === 0) {
      return res.status(400).json({ message: 'No valid fields provided for update' });
    }

    const log = await DietLog.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      { $set: fields },
      { new: true, runValidators: true }
    );
    if (!log) return res.status(404).json({ message: 'Diet log not found' });
    return res.json(log);
  } catch (err) {
    return handleControllerError(res, err, 'Error updating diet log');
  }
};

exports.deleteDietLog = async (req, res) => {
  try {
    const log = await DietLog.findOneAndDelete({ _id: req.params.id, user: req.user.id });
    if (!log) return res.status(404).json({ message: 'Diet log not found' });
    return res.json({ message: 'Diet log deleted' });
  } catch (err) {
    return handleControllerError(res, err, 'Error deleting diet log');
  }
};