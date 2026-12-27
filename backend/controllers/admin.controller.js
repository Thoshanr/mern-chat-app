import { randomUUID, timingSafeEqual } from 'node:crypto';
import { Readable } from 'node:stream';
import jwt from 'jsonwebtoken';

const failedAttempts = new Map();
const MAX_ATTEMPTS = 5;
const LOCK_TIME_MS = 10 * 60 * 1000;
const usedAdminDownloadTokens = new Set();

export const unlockAdminDownload = (req, res) => {
  const address = req.ip || 'unknown';
  const attempt = failedAttempts.get(address);
  if (attempt?.lockedUntil > Date.now()) {
    return res.status(429).json({ error: 'Too many attempts. Wait a few minutes, then try again.' });
  }

  const expectedPassword = process.env.ADMIN_PASSWORD || '';
  const suppliedPassword = String(req.body?.password || '');
  const expected = Buffer.from(expectedPassword);
  const supplied = Buffer.from(suppliedPassword);
  if (expected.length < 10) {
    return res.status(503).json({ error: 'Admin download access has not been configured on the server.' });
  }
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
    const failures = (attempt?.failures || 0) + 1;
    failedAttempts.set(address, {
      failures: failures >= MAX_ATTEMPTS ? 0 : failures,
      lockedUntil: failures >= MAX_ATTEMPTS ? Date.now() + LOCK_TIME_MS : 0,
    });
    return res.status(401).json({ error: 'That admin password did not match.' });
  }

  failedAttempts.delete(address);
  const accessToken = jwt.sign({ purpose: 'admin-download', jti: randomUUID() }, process.env.JWT_SECRET, { expiresIn: '5m' });
  res.cookie('adminDownloadAccess', accessToken, {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV !== 'development',
    maxAge: 5 * 60 * 1000,
    path: '/api/admin',
  });
  return res.status(200).json({ unlocked: true });
};

export const downloadAdminApk = async (req, res) => {
  try {
    const decoded = jwt.verify(req.cookies?.adminDownloadAccess || '', process.env.JWT_SECRET);
    if (decoded.purpose !== 'admin-download') return res.status(403).json({ error: 'Admin access required.' });
    if (!decoded.jti || usedAdminDownloadTokens.has(decoded.jti)) {
      return res.status(403).json({ error: 'This verification was already used. Verify your password again for another download.' });
    }
    usedAdminDownloadTokens.add(decoded.jti);
  } catch {
    return res.status(403).json({ error: 'Admin access expired. Unlock again to download the APK.' });
  }

  try {
    const upstream = await fetch('https://github.com/Thoshanr/ShrineTechInstaller/releases/download/v1.20/app-release.apk', {
      signal: AbortSignal.timeout(45_000),
      redirect: 'follow',
    });
    if (!upstream.ok || !upstream.body) {
      console.error('APK release download returned status:', upstream.status);
      return res.status(502).json({ error: 'The Shrine Tech APK release could not be reached. Try again shortly.' });
    }
    res.set({
      'Cache-Control': 'private, no-store',
      'Content-Type': 'application/vnd.android.package-archive',
      'Content-Disposition': 'attachment; filename="Shrine-Tech.apk"',
      'X-Content-Type-Options': 'nosniff',
    });
    const contentLength = upstream.headers.get('content-length');
    if (contentLength) res.set('Content-Length', contentLength);
    return Readable.fromWeb(upstream.body).pipe(res);
  } catch (error) {
    console.error('Could not fetch the private admin APK:', error.message);
    return res.status(502).json({ error: 'Could not download the APK right now. Check the release link and try again.' });
  }
};
