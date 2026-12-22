import 'dotenv/config';
import { createApp } from './app.js';
import { initRepository } from './database/index.js';

const PORT = Number(process.env.PORT || 4000);

async function bootstrap() {
  await initRepository();
  const app = createApp();

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[ClassRescue API] Server listening on http://localhost:${PORT}`);
    console.log(`[ClassRescue API] Health check: http://localhost:${PORT}/api/health`);
  });
}

bootstrap().catch((err) => {
  console.error('[ClassRescue API] Fatal startup error:', err);
  process.exit(1);
});

