import type { Request, Response, NextFunction } from 'express';
import { validationResult } from 'express-validator';
import mongoose from 'mongoose';

export function handleValidationErrors(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    const formatted = result.array().map((err) => ({
      field: err.type === 'field' ? err.path : 'request',
      message: err.msg,
    }));
    res.status(400).json({
      success: false,
      message: formatted[0]?.message || 'Validation failed. Please check your inputs.',
      errors: formatted,
    });
    return;
  }
  next();
}

export function validateObjectIdParam(paramName = 'id') {
  return (req: Request, res: Response, next: NextFunction): void => {
    const val = req.params[paramName];
    if (!val || !mongoose.Types.ObjectId.isValid(val)) {
      res.status(400).json({
        success: false,
        message: `Invalid identifier provided for ${paramName}.`,
      });
      return;
    }
    next();
  };
}
