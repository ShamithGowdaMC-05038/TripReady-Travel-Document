import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateDocumentExpiry,
  calculateTripReadiness,
  generateSmartChecklistTemplates,
  maskSensitiveNumber,
  validateFileSignature,
  getReadinessLabel,
} from './readiness.ts';

const REF_DATE = new Date('2026-06-15T12:00:00.000Z');

test('evaluateDocumentExpiry classifies expired, 7d, 30d, 60d, valid, and missing documents accurately', () => {
  const expired = evaluateDocumentExpiry('2026-06-10', { referenceDate: REF_DATE });
  assert.equal(expired.status, 'Expired');
  assert.equal(expired.alertTier, 'expired');
  assert.equal(expired.daysUntilExpiry, -5);

  const within7 = evaluateDocumentExpiry('2026-06-20', { referenceDate: REF_DATE });
  assert.equal(within7.status, 'Expiring Soon');
  assert.equal(within7.alertTier, 'within_7_days');
  assert.equal(within7.daysUntilExpiry, 5);

  const within30 = evaluateDocumentExpiry('2026-07-10', { referenceDate: REF_DATE });
  assert.equal(within30.status, 'Expiring Soon');
  assert.equal(within30.alertTier, 'within_30_days');
  assert.equal(within30.daysUntilExpiry, 25);

  const within60 = evaluateDocumentExpiry('2026-08-05', { referenceDate: REF_DATE });
  assert.equal(within60.status, 'Valid');
  assert.equal(within60.alertTier, 'within_60_days');
  assert.equal(within60.daysUntilExpiry, 51);

  const validFar = evaluateDocumentExpiry('2028-01-01', { referenceDate: REF_DATE });
  assert.equal(validFar.status, 'Valid');
  assert.equal(validFar.alertTier, 'valid');

  const missing = evaluateDocumentExpiry(null, { isMissing: true, referenceDate: REF_DATE });
  assert.equal(missing.status, 'Missing');
  assert.equal(missing.alertTier, 'missing');
});

test('getReadinessLabel maps percentage bands strictly according to specification', () => {
  assert.equal(getReadinessLabel(0), 'Needs Attention');
  assert.equal(getReadinessLabel(39), 'Needs Attention');
  assert.equal(getReadinessLabel(40), 'In Progress');
  assert.equal(getReadinessLabel(69), 'In Progress');
  assert.equal(getReadinessLabel(70), 'Almost Ready');
  assert.equal(getReadinessLabel(99), 'Almost Ready');
  assert.equal(getReadinessLabel(100), 'Checklist Complete');
});

test('calculateTripReadiness computes score from required items only and flags missing bookings & docs', () => {
  const summary = calculateTripReadiness({
    checklistItems: [
      { isRequired: true, isCompleted: true },
      { isRequired: true, isCompleted: true },
      { isRequired: true, isCompleted: true },
      { isRequired: true, isCompleted: true },
      { isRequired: true, isCompleted: true },
      { isRequired: true, isCompleted: true },
      { isRequired: true, isCompleted: true },
      { isRequired: true, isCompleted: false },
      { isRequired: true, isCompleted: false },
      { isRequired: true, isCompleted: false },
      { isRequired: false, isCompleted: false },
    ],
    documents: [
      { status: 'Valid' },
      { status: 'Expired' },
      { status: 'Missing' },
      { status: 'Expiring Soon', alertTier: 'within_30_days' },
    ],
    bookings: [{ bookingType: 'Flight', status: 'Confirmed' }],
    travelType: 'International',
  });

  assert.equal(summary.score, 70);
  assert.equal(summary.label, 'Almost Ready');
  assert.equal(summary.totalRequired, 10);
  assert.equal(summary.completedRequired, 7);
  assert.equal(summary.pendingRequired, 3);
  assert.equal(summary.expiredDocumentsCount, 1);
  assert.equal(summary.missingDocumentsCount, 1);
  assert.equal(summary.expiringSoonCount, 1);
  assert.deepEqual(summary.missingExpectedBookings, ['Accommodation (Hotel)']);
  assert.equal(summary.isReady, false);
});

test('generateSmartChecklistTemplates tailors suggestions by travel type and purpose', () => {
  const intlBusiness = generateSmartChecklistTemplates('International', 'Business');
  assert.ok(intlBusiness.some((i) => i.category === 'Passport'));
  assert.ok(intlBusiness.some((i) => i.category === 'Visa'));
  assert.ok(intlBusiness.some((i) => i.itemName.includes('Business invitation')));

  const domesticTourism = generateSmartChecklistTemplates('Domestic', 'Tourism');
  assert.ok(domesticTourism.some((i) => i.category === 'National ID'));
  assert.equal(domesticTourism.some((i) => i.category === 'Visa'), false);
});

test('maskSensitiveNumber hides leading characters of passport numbers', () => {
  assert.equal(maskSensitiveNumber('N84920145'), '•••••0145');
  assert.equal(maskSensitiveNumber('1234'), '••••');
  assert.equal(maskSensitiveNumber(''), '');
});

test('validateFileSignature verifies real PDF, JPEG, PNG headers and rejects spoofed files', () => {
  const pdfBuf = Buffer.from('%PDF-1.7\nhello world');
  assert.equal(validateFileSignature(pdfBuf, 'application/pdf').valid, true);

  const jpgBuf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
  assert.equal(validateFileSignature(jpgBuf, 'image/jpeg').valid, true);

  const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  assert.equal(validateFileSignature(pngBuf, 'image/png').valid, true);

  const spoofedPdf = Buffer.from('<html><script>alert(1)</script></html>');
  assert.equal(validateFileSignature(spoofedPdf, 'application/pdf').valid, false);
});
