const config = {
  host: process.env.HOST || '0.0.0.0',
  port: parseInt(process.env.PORT, 10) || 3000,
  baseUrl: process.env.BASE_URL || null,
};

function getBaseUrl() {
  if (config.baseUrl) {
    return config.baseUrl.replace(/\/$/, '');
  }
  return `http://localhost:${config.port}`;
}

module.exports = { config, getBaseUrl };
