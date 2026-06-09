import { createServer } from './server.js';
import { loadConfig } from './config.js';

const config = loadConfig();
const server = createServer(config);

server.listen(config.port, config.host, () => {
  console.log(`hangman saloon open on ${config.host}:${config.port}`);
  console.log(`room links advertised as ${config.baseUrl}`);
});
