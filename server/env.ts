import { config } from 'dotenv';

/**
 * While developing, the project's own .env wins. A key exported in a shell profile long ago would otherwise
 * be used in its place, and the only sign is a service that refuses a key you know is good.
 */
config({ override: process.env.NODE_ENV !== 'production', quiet: true });
