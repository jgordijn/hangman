export interface Config {
  host: string;
  port: number;
  baseUrl: string;
}

function getEnv(key: string, fallback: string): string {
  return process.env[key] || fallback;
}

export const config: Config = {
  host: getEnv('HOST', '0.0.0.0'),
  port: parseInt(getEnv('PORT', '4000'), 10),
  baseUrl: getEnv('BASE_URL', ''),
};
