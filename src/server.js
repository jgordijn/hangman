import { createApp } from './app.js';
import { loadConfig } from './config.js';

const config = loadConfig();
const { server } = createApp(config);

server.listen(config.port, config.host, () => {
  const advertisedBaseUrl = config.baseUrl || `http://localhost:${config.port}`;
  console.log(`Multiplayer hangman running at ${advertisedBaseUrl}`);
});
