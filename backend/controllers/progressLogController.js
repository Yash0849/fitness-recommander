const ProgressLog = require('../models/ProgressLog');

const pickProgressLogFields = (body) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Invalid request body' };
  }

  const fields = {};
  if (body.date !== undefined) fields.date = body.date;
  if (body.weight !== undefined) fields.weight = body.weight;
  if (body.bodyFat !== undefined) fields.bodyFat = body.bodyFat;
  if (body.notes !== undefined) fields.notes = body.notes;
  return { fields };
};

const handleControllerError = (res, err, fallbackMessage) => {
  if (err.name === 'ValidationError' || err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid progress log data' });
  }
  console.error(fallbackMessage, err);
  return res.status(500).json({ message: fallbackMessage });
};

exports.createProgressLog = async (req, res) => {
  try {
    const { fields, error } = pickProgressLogFields(req.body);
    if (error) {
      return res.status(400).json({ message: error });
    }

    const progressLog = new ProgressLog({
      ...fields,
      user: req.user.id,
    });
    await progressLog.save();
    return res.status(201).json(progressLog);
  } catch (err) {
    return handleControllerError(res, err, 'Error creating progress log');
  }
};

exports.getProgressLogs = async (req, res) => {
  try {
    const logs = await ProgressLog.find({ user: req.user.id });
    return res.json(logs);
  } catch (err) {
    return handleControllerError(res, err, 'Error fetching progress logs');
  }
};

exports.updateProgressLog = async (req, res) => {
  try {
    const { fields, error } = pickProgressLogFields(req.body);
    if (error) {
      return res.status(400).json({ message: error });
    }

    if (Object.keys(fields).length === 0) {
      return res.status(400).json({ message: 'No valid fields provided for update' });
    }

    const log = await ProgressLog.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      { $set: fields },
      { new: true, runValidators: true }
    );
    if (!log) return res.status(404).json({ message: 'Progress log not found' });
    return res.json(log);
  } catch (err) {
    return handleControllerError(res, err, 'Error updating progress log');
  }
};

exports.deleteProgressLog = async (req, res) => {
  try {
    const log = await ProgressLog.findOneAndDelete({ _id: req.params.id, user: req.user.id });
    if (!log) return res.status(404).json({ message: 'Progress log not found' });
    return res.json({ message: 'Progress log deleted' });
  } catch (err) {
    return handleControllerError(res, err, 'Error deleting progress log');
  }
};