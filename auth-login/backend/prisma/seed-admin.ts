// `npm run seed:admin -w backend`. The logic is compiled with the app (src/cli/seed-admin.ts), so that it
// also runs in the production image: build first (the dev container already has the build).
import '../dist/cli/seed-admin.js';
