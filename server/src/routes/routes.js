import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fetchSkin from '../controllers/fetchSkin.js';

import config from '../config/config.js';

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Routes
router.get('/api/fetch-skin/:name', fetchSkin);

// Serve React app in production
if (!config.isDev) {
  const clientBuildPath = path.join(__dirname, '../client/build');
  router.use(express.static(clientBuildPath));
  // The app has no other pages, so unknown URLs show it with a 404 status
  router.get('*', (req, res) => {
    res.status(404).sendFile(path.join(clientBuildPath, 'index.html'));
  });
}

export default router;
