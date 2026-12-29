const Todo = require('../models/Todo');

const pickTodoFields = (body) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Invalid request body' };
  }

  const fields = {};
  if (body.text !== undefined) fields.text = body.text;
  if (body.completed !== undefined) fields.completed = body.completed;
  return { fields };
};

const handleControllerError = (res, err, fallbackMessage) => {
  if (err.name === 'ValidationError' || err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid todo data' });
  }
  console.error(fallbackMessage, err);
  return res.status(500).json({ message: fallbackMessage });
};

exports.createTodo = async (req, res) => {
  try {
    const { fields, error } = pickTodoFields(req.body);
    if (error) {
      return res.status(400).json({ message: error });
    }

    const todo = new Todo({
      ...fields,
      user: req.user.id,
    });
    await todo.save();
    return res.status(201).json(todo);
  } catch (err) {
    return handleControllerError(res, err, 'Error creating todo');
  }
};

exports.getTodos = async (req, res) => {
  try {
    const todos = await Todo.find({ user: req.user.id });
    return res.json(todos);
  } catch (err) {
    return handleControllerError(res, err, 'Error fetching todos');
  }
};

exports.updateTodo = async (req, res) => {
  try {
    const { fields, error } = pickTodoFields(req.body);
    if (error) {
      return res.status(400).json({ message: error });
    }

    if (Object.keys(fields).length === 0) {
      return res.status(400).json({ message: 'No valid fields provided for update' });
    }

    const todo = await Todo.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      { $set: fields },
      { new: true, runValidators: true }
    );
    if (!todo) return res.status(404).json({ message: 'Todo not found' });
    return res.json(todo);
  } catch (err) {
    return handleControllerError(res, err, 'Error updating todo');
  }
};

exports.deleteTodo = async (req, res) => {
  try {
    const todo = await Todo.findOneAndDelete({ _id: req.params.id, user: req.user.id });
    if (!todo) return res.status(404).json({ message: 'Todo not found' });
    return res.json({ message: 'Todo deleted' });
  } catch (err) {
    return handleControllerError(res, err, 'Error deleting todo');
  }
};