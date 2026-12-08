import type { Request, Response, NextFunction } from 'express';
import { User } from '../models/User.ts';
import { clearAuthCookie, setAuthCookie, signAuthToken } from '../config/jwt.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { ApiError } from '../middleware/errorHandler.ts';

export async function register(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { name, email, password } = req.body;
    const normalizedEmail = String(email).trim().toLowerCase();

    const existing = await User.findOne({ email: normalizedEmail }).lean();
    if (existing) {
      throw new ApiError(409, 'An account with this email address already exists.');
    }

    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      password: String(password),
    });

    const token = signAuthToken(
      { sub: String(user._id), email: user.email, name: user.name },
      false
    );
    setAuthCookie(res, token, false);

    res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      data: {
        token,
        user: {
          _id: String(user._id),
          name: user.name,
          email: user.email,
          createdAt: user.createdAt,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function login(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { email, password, rememberMe } = req.body;
    const normalizedEmail = String(email).trim().toLowerCase();

    const user = await User.findOne({ email: normalizedEmail }).select('+password');
    if (!user) {
      throw new ApiError(401, 'Invalid email address or password.');
    }

    const isMatch = await user.comparePassword(String(password));
    if (!isMatch) {
      throw new ApiError(401, 'Invalid email address or password.');
    }

    const remember = Boolean(rememberMe);
    const token = signAuthToken(
      { sub: String(user._id), email: user.email, name: user.name },
      remember
    );
    setAuthCookie(res, token, remember);

    res.json({
      success: true,
      message: 'Signed in successfully.',
      data: {
        token,
        user: {
          _id: String(user._id),
          name: user.name,
          email: user.email,
          createdAt: user.createdAt,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(_req: Request, res: Response): Promise<void> {
  clearAuthCookie(res);
  res.json({
    success: true,
    message: 'Signed out successfully.',
  });
}

export async function getMe(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new ApiError(401, 'Not authenticated.');
    }
    const user = await User.findById(req.user._id).select('_id name email createdAt').lean();
    if (!user) {
      throw new ApiError(401, 'User account not found.');
    }
    res.json({
      success: true,
      data: {
        token: req.authToken,
        user: {
          _id: String(user._id),
          name: user.name,
          email: user.email,
          createdAt: user.createdAt,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}
