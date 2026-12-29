const allowedGenders = ['male', 'female', 'non-binary', 'prefer-not-to-say'];
const allowedGoals = ['weight-loss', 'muscle-gain', 'maintenance', 'endurance', 'general-fitness'];
const allowedExperienceLevels = ['beginner', 'intermediate', 'advanced'];

const MAX_PROFILE_PHOTO_URL_LENGTH = 2048;
const MAX_PROFILE_PHOTO_DATA_URL_LENGTH = 100 * 1024;
const DATA_IMAGE_REGEX = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

const isValidNumber = (value) => typeof value === 'number' && Number.isFinite(value);

const parseStrictNumber = (value) => {
  if (value === undefined || value === null) {
    return NaN;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed === '') {
      return NaN;
    }
    return Number(trimmed);
  }
  if (typeof value === 'number') {
    return value;
  }
  return NaN;
};

const normalizeString = (value) => (typeof value === 'string' ? value.trim() : '');

const sanitizeStringArray = (value) => {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter((item) => typeof item === 'string' || typeof item === 'number')
    .map((item) => `${item}`.trim())
    .filter(Boolean)
    .slice(0, 10);
};

const validateProfilePhoto = (profilePhoto) => {
  if (profilePhoto === '') {
    return null;
  }

  if (DATA_IMAGE_REGEX.test(profilePhoto)) {
    if (profilePhoto.length > MAX_PROFILE_PHOTO_DATA_URL_LENGTH) {
      return 'Profile photo data URL exceeds the maximum allowed size';
    }
    return null;
  }

  if (profilePhoto.length > MAX_PROFILE_PHOTO_URL_LENGTH) {
    return 'Profile photo URL exceeds the maximum allowed length';
  }

  try {
    const parsedUrl = new URL(profilePhoto);
    if (parsedUrl.protocol === 'http:' || parsedUrl.protocol === 'https:') {
      return null;
    }
  } catch {
    // Fall through to invalid scheme/format error
  }

  return 'Profile photo must be an http(s) URL or a valid raster image data URL';
};

const validateFitnessProfile = (req, res, next) => {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: { body: 'Invalid request body' },
    });
  }

  const {
    fullName,
    username,
    profilePhoto,
    age,
    gender,
    height,
    weight,
    fitnessGoal,
    sleepHours,
    injuryHistory,
    experienceLevel,
  } = req.body;

  const rawProfilePhoto = profilePhoto === undefined || profilePhoto === null ? '' : profilePhoto;
  const normalizedBody = {
    fullName: normalizeString(fullName),
    username: normalizeString(username),
    profilePhoto: typeof rawProfilePhoto === 'string' ? rawProfilePhoto.trim() : null,
    age: parseStrictNumber(age),
    gender: normalizeString(gender),
    height: parseStrictNumber(height),
    weight: parseStrictNumber(weight),
    fitnessGoal: normalizeString(fitnessGoal),
    sleepHours: parseStrictNumber(sleepHours),
    injuryHistory: sanitizeStringArray(injuryHistory),
    experienceLevel: normalizeString(experienceLevel),
  };

  const errors = {};

  if (!normalizedBody.fullName || normalizedBody.fullName.length < 2) {
    errors.fullName = 'Full name must be at least 2 characters long';
  }

  if (!normalizedBody.username || normalizedBody.username.length < 3) {
    errors.username = 'Username must be at least 3 characters long';
  }

  if (normalizedBody.profilePhoto === null) {
    errors.profilePhoto = 'Profile photo must be a string';
  } else {
    const profilePhotoError = validateProfilePhoto(normalizedBody.profilePhoto);
    if (profilePhotoError) {
      errors.profilePhoto = profilePhotoError;
    }
  }

  if (!isValidNumber(normalizedBody.age) || normalizedBody.age < 10 || normalizedBody.age > 100) {
    errors.age = 'Age must be between 10 and 100';
  }

  if (!allowedGenders.includes(normalizedBody.gender)) {
    errors.gender = 'Please select a valid gender';
  }

  if (!isValidNumber(normalizedBody.height) || normalizedBody.height < 100 || normalizedBody.height > 250) {
    errors.height = 'Height must be between 100 cm and 250 cm';
  }

  if (!isValidNumber(normalizedBody.weight) || normalizedBody.weight < 25 || normalizedBody.weight > 300) {
    errors.weight = 'Weight must be between 25 kg and 300 kg';
  }

  if (!allowedGoals.includes(normalizedBody.fitnessGoal)) {
    errors.fitnessGoal = 'Please select a valid fitness goal';
  }

  if (!isValidNumber(normalizedBody.sleepHours) || normalizedBody.sleepHours < 0 || normalizedBody.sleepHours > 24) {
    errors.sleepHours = 'Sleep hours must be between 0 and 24';
  }

  if (!allowedExperienceLevels.includes(normalizedBody.experienceLevel)) {
    errors.experienceLevel = 'Please select a valid workout experience level';
  }

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors,
    });
  }

  req.body = normalizedBody;
  next();
};

module.exports = validateFitnessProfile;
