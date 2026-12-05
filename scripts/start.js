// Used by the online host: fills the demo school the first time
// (when the database is empty), then starts the server.
import { db } from '../server/db.js';

const { n } = db.prepare('SELECT COUNT(*) AS n FROM students').get();
if (n === 0) await import('./seed.js');
await import('../server/app.js');
