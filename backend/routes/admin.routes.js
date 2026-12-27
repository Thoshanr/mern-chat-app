import express from 'express';
import { downloadAdminApk, unlockAdminDownload } from '../controllers/admin.controller.js';

const router = express.Router();
router.post('/unlock', unlockAdminDownload);
router.get('/apk', downloadAdminApk);

export default router;
