const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LENGTH = 254;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
const ALLOWED_FIELDS = ['email', 'password'];

function validateEmail(raw) {
  if (typeof raw !== 'string') return { valid: false, error: 'Email is required.' };
  const email = raw.trim().toLowerCase();
  if (!email) return { valid: false, error: 'Email is required.' };
  if (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) {
    return { valid: false, error: 'Enter a valid email address.' };
  }
  return { valid: true, value: email };
}

function validateSignupBody(body) {
  const input = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const fields = {};
  for (const key of Object.keys(input)) {
    if (!ALLOWED_FIELDS.includes(key)) fields[key] = 'Unknown field.';
  }

  const emailResult = validateEmail(input.email);
  if (!emailResult.valid) fields.email = emailResult.error;

  if (typeof input.password !== 'string' || input.password.length === 0) {
    fields.password = 'Password is required.';
  } else if (input.password.length < MIN_PASSWORD_LENGTH) {
    fields.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  } else if (input.password.length > MAX_PASSWORD_LENGTH) {
    fields.password = `Password must be at most ${MAX_PASSWORD_LENGTH} characters.`;
  }

  if (Object.keys(fields).length > 0) return { valid: false, fields };
  return { valid: true, value: { email: emailResult.value, password: input.password } };
}

function validateLoginBody(body) {
  const input = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const fields = {};
  for (const key of Object.keys(input)) {
    if (!ALLOWED_FIELDS.includes(key)) fields[key] = 'Unknown field.';
  }

  const emailResult = validateEmail(input.email);
  if (!emailResult.valid) fields.email = 'Enter a valid email address.';
  if (typeof input.password !== 'string' || input.password.length === 0) {
    fields.password = 'Password is required.';
  } else if (input.password.length > MAX_PASSWORD_LENGTH) {
    fields.password = 'Email or password is incorrect.';
  }

  if (Object.keys(fields).length > 0) return { valid: false, fields };
  return { valid: true, value: { email: emailResult.value, password: input.password } };
}

module.exports = {
  MIN_PASSWORD_LENGTH,
  validateEmail,
  validateSignupBody,
  validateLoginBody,
};
