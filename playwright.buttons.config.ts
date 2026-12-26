import base from './playwright.config';

export default { ...base, testDir: 'tests/buttons', workers: 3 };
