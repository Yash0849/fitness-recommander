const Goal = require('../models/Goal');
const User = require('../models/User');

const GOAL_TYPE_FIELDS = [
  { field: 'targetCalories', type: 'Calories' },
  { field: 'targetSteps', type: 'Steps' },
  { field: 'targetMinutes', type: 'Minutes' },
];

const parseTargetNumber = (value) => {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? value : null;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed === '') {
      return null;
    }
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  }
  return null;
};

const extractGoalEntries = (body) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Invalid request body' };
  }

  const entries = [];
  for (const { field, type } of GOAL_TYPE_FIELDS) {
    if (body[field] === undefined) {
      continue;
    }
    const target = parseTargetNumber(body[field]);
    if (target === null) {
      return { error: `${field} must be a non-negative number` };
    }
    entries.push({ type, target });
  }

  if (entries.length === 0) {
    return { error: 'At least one of targetCalories, targetSteps, or targetMinutes is required' };
  }

  return { entries };
};

// Create a new fitness goal (or one per distinct target field supplied) for a user
exports.createGoal = async (req, res) => {
  const userId = req.user.id;
  const { entries, error } = extractGoalEntries(req.body);

  if (error) {
    return res.status(400).json({ message: error });
  }

  try {
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const now = new Date();
    if (entries.length === 1) {
      const goal = new Goal({
        user: userId,
        type: entries[0].type,
        target: entries[0].target,
        progress: 0,
        date: now,
      });
      await goal.save();
      return res.status(201).json({ message: 'Goal created successfully', goal, goals: [goal] });
    }

    const docs = entries.map(({ type, target }) => ({
      user: userId,
      type,
      target,
      progress: 0,
      date: now,
    }));
    const goals = await Goal.insertMany(docs);
    return res.status(201).json({ message: 'Goals created successfully', goal: goals[0], goals });
  } catch (err) {
    if (err.name === 'ValidationError' || err.name === 'CastError') {
      return res.status(400).json({ message: 'Invalid goal data' });
    }
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
};

// Get all goals for a user
exports.getGoals = async (req, res) => {
  const userId = req.user.id;

  try {
    const goals = await Goal.find({ user: userId });
    return res.status(200).json({ goals });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
};

// Update a user's goal
exports.updateGoal = async (req, res) => {
  const { goalId } = req.params;
  const userId = req.user.id;
  const { entries, error } = extractGoalEntries(req.body);

  if (error) {
    return res.status(400).json({ message: error });
  }

  if (entries.length > 1) {
    return res.status(400).json({ message: 'Provide a single goal target when updating a goal' });
  }

  try {
    const goal = await Goal.findOneAndUpdate(
      { _id: goalId, user: userId },
      {
        $set: {
          type: entries[0].type,
          target: entries[0].target,
          date: new Date(),
        },
      },
      { new: true, runValidators: true }
    );

    if (!goal) {
      return res.status(404).json({ message: 'Goal not found' });
    }

    return res.status(200).json({ message: 'Goal updated successfully', goal });
  } catch (err) {
    if (err.name === 'ValidationError' || err.name === 'CastError') {
      return res.status(400).json({ message: 'Invalid goal data' });
    }
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
};

// Delete a user's goal
exports.deleteGoal = async (req, res) => {
  const { goalId } = req.params;
  const userId = req.user.id;

  try {
    const goal = await Goal.findOneAndDelete({ _id: goalId, user: userId });

    if (!goal) {
      return res.status(404).json({ message: 'Goal not found' });
    }

    return res.status(200).json({ message: 'Goal deleted successfully' });
  } catch (err) {
    if (err.name === 'CastError') {
      return res.status(400).json({ message: 'Invalid goal ID' });
    }
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
};
