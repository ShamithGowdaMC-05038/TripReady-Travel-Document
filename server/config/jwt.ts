import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import type { Response } from 'express';

// Use configured JWT_SECRET in production; generate an ephemeral high-entropy secret in dev/preview if unset.
const RUNTIME_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

export function getJwtSecret(): string {
  const envSecret = process.env.JWT_SECRET?.trim();
  return envSecret && envSecret.length >= 16 ? envSecret : RUNTIME_FALLBACK_SECRET;
}

export interface JwtPayload {
  sub: string;
  email: string;
  name: string;
}

export function signAuthToken(payload: JwtPayload, rememberMe = false): string {
  const expiresIn = rememberMe ? '30d' : process.env.JWT_EXPIRES_IN || '7d';
  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: expiresIn as jwt.SignOptions['expiresIn'],
  });
}

export function verifyAuthToken(token: string): JwtPayload {
  return jwt.verify(token, getJwtSecret()) as JwtPayload;
}

export const AUTH_COOKIE_NAME = 'tripready_session';

export function setAuthCookie(res: Response, token: string, rememberMe = false): void {
  const maxAgeSeconds = rememberMe ? 30 * 24 * 60 * 60 : 7 * 24 * 60 * 60;
  // Emit HttpOnly; Secure; SameSite=None; Partitioned so sessions work seamlessly
  // across refreshes on both localhost and cross-origin HTTPS iframes without exposing JWT to JS/localStorage.
  const cookieParts = [
    `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
    `Max-Age=${maxAgeSeconds}`,
  ];
  res.setHeader('Set-Cookie', cookieParts.join('; '));
}

export function clearAuthCookie(res: Response): void {
  const cookieParts = [
    `${AUTH_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
    'Max-Age=0',
  ];
  res.setHeader('Set-Cookie', cookieParts.join('; '));
}

export function parseCookies(cookieHeader?: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}
