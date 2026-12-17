// Configuración de la base de datos y servicios.
// Los datos de acceso se leen de variables de entorno (Vercel o .env.local).
// No escribas contraseñas ni claves en este archivo: el repo es público.
const config = {
  database: {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 3306,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    charset: 'utf8mb4',
    connectTimeout: 30000,
    acquireTimeout: 30000,
    timeout: 30000
  },
  server: {
    port: process.env.PORT || 5001
  },
  deepseek: {
    apiKey: process.env.DEEPSEEK_API_KEY || '',
    baseURL: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat'
  }
};

module.exports = config;
