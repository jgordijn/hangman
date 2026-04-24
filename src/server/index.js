import { createAppServer } from './app.js';
import { createRuntimeConfig } from './config.js';

export async function startConfiguredServer(options = {}) {
  const env = options.env ?? process.env;
  const consoleLike = options.console ?? console;
  const config = createRuntimeConfig(env);
  const app = createAppServer({ config });
  await app.start();
  consoleLike.log(`Hanging Saloon listening on ${app.origin}`);
  return {
    ...app,
    config,
  };
}
