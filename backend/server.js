require('dotenv').config();
const app = require('./app');
const connectDB = require('./config/db');
const { PORT } = require('./config/env');

(async () => {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`[server] Vaultline backend running on http://localhost:${PORT}`);
  });
})();
