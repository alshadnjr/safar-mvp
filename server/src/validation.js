const MAX_DESTINATION_LENGTH = 100;
const MAX_INTEREST_LENGTH = 50;
const MAX_INTERESTS = 10;

const LIMITS = Object.freeze({
  days: { min: 1, max: 30, default: 1 },
  people: { min: 1, max: 50, default: 1 },
  budget: { min: 0, default: 0 },
  destinationMaxLength: MAX_DESTINATION_LENGTH,
  interestsMax: MAX_INTERESTS,
  interestMaxLength: MAX_INTEREST_LENGTH,
});

function validateDestination(rawDestination) {
  if (rawDestination === undefined || rawDestination === null) {
    return { valid: false, error: 'destination is required' };
  }
  if (typeof rawDestination !== 'string') {
    return { valid: false, error: 'destination must be a string' };
  }
  const destination = rawDestination.trim();
  if (destination.length === 0) {
    return { valid: false, error: 'destination is required' };
  }
  if (destination.length > MAX_DESTINATION_LENGTH) {
    return { valid: false, error: `destination must be at most ${MAX_DESTINATION_LENGTH} characters` };
  }
  return { valid: true, value: destination };
}

function validateItineraryInput(body) {
  const input = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const errors = [];

  const destinationResult = validateDestination(input.destination);
  if (!destinationResult.valid) {
    errors.push(destinationResult.error);
  }

  const days = input.days === undefined ? LIMITS.days.default : input.days;
  if (typeof days !== 'number' || !Number.isInteger(days) || days < LIMITS.days.min || days > LIMITS.days.max) {
    errors.push(`days must be an integer between ${LIMITS.days.min} and ${LIMITS.days.max}`);
  }

  const people = input.people === undefined ? LIMITS.people.default : input.people;
  if (typeof people !== 'number' || !Number.isInteger(people) || people < LIMITS.people.min || people > LIMITS.people.max) {
    errors.push(`people must be an integer between ${LIMITS.people.min} and ${LIMITS.people.max}`);
  }

  const budget = input.budget === undefined ? LIMITS.budget.default : input.budget;
  if (typeof budget !== 'number' || !Number.isFinite(budget) || budget < LIMITS.budget.min) {
    errors.push(`budget must be a number greater than or equal to ${LIMITS.budget.min}`);
  }

  const interests = [];
  if (input.interests !== undefined) {
    if (!Array.isArray(input.interests)) {
      errors.push('interests must be an array of strings');
    } else if (input.interests.length > MAX_INTERESTS) {
      errors.push(`interests must contain at most ${MAX_INTERESTS} items`);
    } else {
      for (const item of input.interests) {
        if (typeof item !== 'string') {
          errors.push('interests must be an array of strings');
          break;
        }
        const trimmed = item.trim();
        if (trimmed.length === 0 || trimmed.length > MAX_INTEREST_LENGTH) {
          errors.push(`each interest must be 1-${MAX_INTEREST_LENGTH} characters`);
          break;
        }
        interests.push(trimmed);
      }
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    value: {
      destination: destinationResult.value,
      days,
      people,
      budget,
      interests,
    },
  };
}

module.exports = {
  LIMITS,
  validateDestination,
  validateItineraryInput,
};
