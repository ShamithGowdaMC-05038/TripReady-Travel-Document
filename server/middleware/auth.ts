import type { Request, Response, NextFunction } from 'express';
import { User } from '../models/User.ts';
import { AUTH_COOKIE_NAME, parseCookies, verifyAuthToken } from '../config/jwt.ts';

export interface AuthenticatedRequest extends Request {
  user?: {
    _id: string;
    name: string;
    email: string;
  };
  authToken?: string;
}

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    let token: string | undefined;
    let viaCookie = false;

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    }

    if (!token) {
      const cookies = parseCookies(req.headers.cookie);
      if (cookies[AUTH_COOKIE_NAME]) {
        token = cookies[AUTH_COOKIE_NAME];
        viaCookie = true;
      }
    }

    if (!token) {
      res.status(401).json({
        success: false,
        message: 'Authentication required. Please sign in to continue.',
      });
      return;
    }

    // CSRF protection when authenticating via cookie on mutating requests
    if (viaCookie && MUTATING_METHODS.has(req.method.toUpperCase())) {
      const xRequestedWith = req.headers['x-requested-with'];
      const origin = req.headers.origin;
      const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;

      let originMatchesHost = false;
      if (origin && host) {
        try {
          originMatchesHost = new URL(origin).host === host;
        } catch {
          originMatchesHost = false;
        }
      }

      if (xRequestedWith !== 'XMLHttpRequest' && !originMatchesHost) {
        res.status(403).json({
          success: false,
          message: 'Cross-site request rejected.',
        });
        return;
      }
    }

    const decoded = verifyAuthToken(token);
    const user = await User.findById(decoded.sub).select('_id name email').lean();
    if (!user) {
      res.status(401).json({
        success: false,
        message: 'Session is no longer valid. Please sign in again.',
      });
      return;
    }

    req.user = {
      _id: String(user._id),
      name: user.name,
      email: user.email,
    };
    req.authToken = token;
    next();
  } catch {
    res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token.',
    });
  }
}
