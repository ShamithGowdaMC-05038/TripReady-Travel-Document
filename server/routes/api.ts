import { Router } from 'express';
import { body } from 'express-validator';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { requireAuth } from '../middleware/auth.ts';
import { handleValidationErrors, validateObjectIdParam } from '../middleware/validate.ts';
import * as authController from '../controllers/authController.ts';
import * as tripController from '../controllers/tripController.ts';
import * as travellerController from '../controllers/travellerController.ts';
import * as documentController from '../controllers/documentController.ts';
import * as checklistController from '../controllers/checklistController.ts';
import * as bookingController from '../controllers/bookingController.ts';
import * as dashboardController from '../controllers/dashboardController.ts';
import * as notificationController from '../controllers/notificationController.ts';
import { DOCUMENT_TYPES } from '../models/Document.ts';
import { BOOKING_TYPES } from '../models/Booking.ts';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please wait a few minutes and try again.',
  },
});

const maxFileSizeMb = Math.min(20, Math.max(1, Number(process.env.MAX_FILE_SIZE_MB) || 5));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maxFileSizeMb * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const allowed = ['application/pdf', 'image/jpeg', 'image/png'];
    if (!allowed.includes(file.mimetype)) {
      cb(new Error('Only PDF, JPG, and PNG files are allowed.'));
      return;
    }
    cb(null, true);
  },
});

// ========================
// AUTHENTICATION ROUTES
// ========================
router.post(
  '/auth/register',
  authLimiter,
  [
    body('name')
      .isString()
      .trim()
      .isLength({ min: 2, max: 80 })
      .withMessage('Full name must be between 2 and 80 characters.'),
    body('email').isEmail().normalizeEmail().withMessage('Please enter a valid email address.'),
    body('password')
      .isString()
      .isLength({ min: 8, max: 128 })
      .withMessage('Password must be at least 8 characters long.'),
    body('confirmPassword').custom((val, { req }) => {
      if (val !== undefined && val !== req.body.password) {
        throw new Error('Passwords do not match.');
      }
      return true;
    }),
  ],
  handleValidationErrors,
  authController.register
);

router.post(
  '/auth/login',
  authLimiter,
  [
    body('email').isEmail().normalizeEmail().withMessage('Please enter a valid email address.'),
    body('password').isString().notEmpty().withMessage('Password is required.'),
  ],
  handleValidationErrors,
  authController.login
);

router.post('/auth/logout', authController.logout);
router.get('/auth/me', requireAuth, authController.getMe);

// ========================
// DASHBOARD ROUTES
// ========================
router.get('/dashboard/stats', requireAuth, dashboardController.getDashboardStats);
router.get('/dashboard/upcoming-trips', requireAuth, dashboardController.getUpcomingTrips);
router.get('/dashboard/alerts', requireAuth, dashboardController.getDocumentAlerts);

// ========================
// TRIPS ROUTES
// ========================
router.get('/trips', requireAuth, tripController.listTrips);

router.post(
  '/trips',
  requireAuth,
  [
    body('tripName')
      .isString()
      .trim()
      .isLength({ min: 2, max: 120 })
      .withMessage('Trip name must be between 2 and 120 characters.'),
    body('destinationCountry')
      .isString()
      .trim()
      .isLength({ min: 2, max: 80 })
      .withMessage('Destination country is required.'),
    body('destinationCity')
      .isString()
      .trim()
      .isLength({ min: 2, max: 80 })
      .withMessage('Destination city is required.'),
    body('departureDate').isISO8601().withMessage('Valid departure date is required.'),
    body('returnDate').isISO8601().withMessage('Valid return date is required.'),
    body('purpose')
      .optional()
      .isIn(['Tourism', 'Business', 'Education', 'Family', 'Other'])
      .withMessage('Invalid trip purpose.'),
    body('travelType')
      .optional()
      .isIn(['Domestic', 'International'])
      .withMessage('Travel type must be Domestic or International.'),
    body('status')
      .optional()
      .isIn(['Planning', 'Preparing', 'Ready', 'Completed', 'Cancelled'])
      .withMessage('Invalid trip status.'),
  ],
  handleValidationErrors,
  tripController.createTrip
);

router.get('/trips/:id', requireAuth, validateObjectIdParam('id'), tripController.getTripById);

router.put(
  '/trips/:id',
  requireAuth,
  validateObjectIdParam('id'),
  [
    body('tripName').optional().isString().trim().isLength({ min: 2, max: 120 }),
    body('destinationCountry').optional().isString().trim().isLength({ min: 2, max: 80 }),
    body('destinationCity').optional().isString().trim().isLength({ min: 2, max: 80 }),
    body('departureDate').optional().isISO8601(),
    body('returnDate').optional().isISO8601(),
    body('purpose').optional().isIn(['Tourism', 'Business', 'Education', 'Family', 'Other']),
    body('travelType').optional().isIn(['Domestic', 'International']),
    body('status').optional().isIn(['Planning', 'Preparing', 'Ready', 'Completed', 'Cancelled']),
  ],
  handleValidationErrors,
  tripController.updateTrip
);

router.delete('/trips/:id', requireAuth, validateObjectIdParam('id'), tripController.deleteTrip);

// ========================
// TRAVELLERS ROUTES
// ========================
router.get(
  '/trips/:tripId/travellers',
  requireAuth,
  validateObjectIdParam('tripId'),
  travellerController.listTripTravellers
);

router.post(
  '/trips/:tripId/travellers',
  requireAuth,
  validateObjectIdParam('tripId'),
  [
    body('fullName')
      .isString()
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage('Traveller full name is required.'),
    body('nationality')
      .isString()
      .trim()
      .isLength({ min: 2, max: 80 })
      .withMessage('Nationality is required.'),
    body('relationship')
      .optional()
      .isString()
      .trim()
      .isLength({ min: 1, max: 60 }),
    body('dateOfBirth').optional({ values: 'falsy' }).isISO8601(),
    body('passportExpiryDate').optional({ values: 'falsy' }).isISO8601(),
  ],
  handleValidationErrors,
  travellerController.createTraveller
);

router.put(
  '/travellers/:id',
  requireAuth,
  validateObjectIdParam('id'),
  [
    body('fullName').optional().isString().trim().isLength({ min: 2, max: 100 }),
    body('nationality').optional().isString().trim().isLength({ min: 2, max: 80 }),
    body('dateOfBirth').optional({ values: 'falsy' }).isISO8601(),
    body('passportExpiryDate').optional({ values: 'falsy' }).isISO8601(),
  ],
  handleValidationErrors,
  travellerController.updateTraveller
);

router.delete(
  '/travellers/:id',
  requireAuth,
  validateObjectIdParam('id'),
  travellerController.deleteTraveller
);

// ========================
// DOCUMENTS ROUTES
// ========================
router.get('/documents', requireAuth, documentController.listAllUserDocuments);

router.get(
  '/trips/:tripId/documents',
  requireAuth,
  validateObjectIdParam('tripId'),
  documentController.listTripDocuments
);

router.post(
  '/trips/:tripId/documents',
  requireAuth,
  validateObjectIdParam('tripId'),
  [
    body('documentName')
      .isString()
      .trim()
      .isLength({ min: 2, max: 140 })
      .withMessage('Document name is required.'),
    body('documentType')
      .isIn([...DOCUMENT_TYPES])
      .withMessage('Valid document type is required.'),
    body('issueDate').optional({ values: 'falsy' }).isISO8601(),
    body('expiryDate').optional({ values: 'falsy' }).isISO8601(),
    body('verificationStatus')
      .optional()
      .isIn(['Verified', 'Pending Verification']),
  ],
  handleValidationErrors,
  documentController.createDocument
);

router.put(
  '/documents/:id',
  requireAuth,
  validateObjectIdParam('id'),
  [
    body('documentName').optional().isString().trim().isLength({ min: 2, max: 140 }),
    body('documentType').optional().isIn([...DOCUMENT_TYPES]),
    body('issueDate').optional({ values: 'falsy' }).isISO8601(),
    body('expiryDate').optional({ values: 'falsy' }).isISO8601(),
    body('verificationStatus').optional().isIn(['Verified', 'Pending Verification']),
  ],
  handleValidationErrors,
  documentController.updateDocument
);

router.delete(
  '/documents/:id',
  requireAuth,
  validateObjectIdParam('id'),
  documentController.deleteDocument
);

router.post(
  '/documents/:id/upload',
  requireAuth,
  validateObjectIdParam('id'),
  upload.single('file'),
  documentController.uploadDocumentFile
);

router.get(
  '/documents/:id/download',
  requireAuth,
  validateObjectIdParam('id'),
  documentController.downloadDocumentFile
);

// ========================
// CHECKLIST ROUTES
// ========================
router.get(
  '/trips/:tripId/checklist',
  requireAuth,
  validateObjectIdParam('tripId'),
  checklistController.listChecklist
);

router.post(
  '/trips/:tripId/checklist',
  requireAuth,
  validateObjectIdParam('tripId'),
  [
    body('itemName')
      .isString()
      .trim()
      .isLength({ min: 2, max: 160 })
      .withMessage('Checklist item name is required.'),
    body('category').optional().isString().trim(),
    body('dueDate').optional({ values: 'falsy' }).isISO8601(),
  ],
  handleValidationErrors,
  checklistController.createChecklistItem
);

router.put(
  '/checklist/:id',
  requireAuth,
  validateObjectIdParam('id'),
  [
    body('itemName').optional().isString().trim().isLength({ min: 2, max: 160 }),
    body('dueDate').optional({ values: 'falsy' }).isISO8601(),
  ],
  handleValidationErrors,
  checklistController.updateChecklistItem
);

router.delete(
  '/checklist/:id',
  requireAuth,
  validateObjectIdParam('id'),
  checklistController.deleteChecklistItem
);

// ========================
// BOOKINGS ROUTES
// ========================
router.get('/bookings', requireAuth, bookingController.listAllUserBookings);

router.get(
  '/trips/:tripId/bookings',
  requireAuth,
  validateObjectIdParam('tripId'),
  bookingController.listTripBookings
);

router.post(
  '/trips/:tripId/bookings',
  requireAuth,
  validateObjectIdParam('tripId'),
  [
    body('bookingType').isIn([...BOOKING_TYPES]).withMessage('Valid booking type is required.'),
    body('providerName')
      .isString()
      .trim()
      .isLength({ min: 2, max: 120 })
      .withMessage('Provider name is required.'),
    body('bookingDate').optional({ values: 'falsy' }).isISO8601(),
    body('travelDate').optional({ values: 'falsy' }).isISO8601(),
    body('status').optional().isIn(['Confirmed', 'Pending', 'Cancelled']),
  ],
  handleValidationErrors,
  bookingController.createBooking
);

router.put(
  '/bookings/:id',
  requireAuth,
  validateObjectIdParam('id'),
  [
    body('bookingType').optional().isIn([...BOOKING_TYPES]),
    body('providerName').optional().isString().trim().isLength({ min: 2, max: 120 }),
    body('bookingDate').optional({ values: 'falsy' }).isISO8601(),
    body('travelDate').optional({ values: 'falsy' }).isISO8601(),
    body('status').optional().isIn(['Confirmed', 'Pending', 'Cancelled']),
  ],
  handleValidationErrors,
  bookingController.updateBooking
);

router.delete(
  '/bookings/:id',
  requireAuth,
  validateObjectIdParam('id'),
  bookingController.deleteBooking
);

// ========================
// NOTIFICATIONS ROUTES
// ========================
router.get('/notifications', requireAuth, notificationController.listNotifications);
router.patch(
  '/notifications/read-all',
  requireAuth,
  notificationController.markAllNotificationsRead
);
router.patch(
  '/notifications/:id/read',
  requireAuth,
  validateObjectIdParam('id'),
  notificationController.markNotificationRead
);

export default router;
