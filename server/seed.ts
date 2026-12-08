import 'dotenv/config';
import { connectDB, disconnectDB } from './config/db.ts';
import { User } from './models/User.ts';
import { Trip } from './models/Trip.ts';
import { Traveller } from './models/Traveller.ts';
import { TravelDocument } from './models/Document.ts';
import { ChecklistItem } from './models/ChecklistItem.ts';
import { Booking } from './models/Booking.ts';
import { ActivityLog } from './models/ActivityLog.ts';
import { syncNotificationsForUser } from './services/tripService.ts';

export const DEMO_EMAIL = 'alex.johnson@tripready.demo';
export const DEMO_PASSWORD = 'DemoPass123!';

function offsetDays(days: number): Date {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d;
}

/**
 * Seeds demonstration data (clearly labeled as demo data) only if the demo user does not yet exist.
 */
export async function ensureDemoSeedData(): Promise<void> {
  const existing = await User.findOne({ email: DEMO_EMAIL }).lean();
  if (existing) {
    await syncNotificationsForUser(String(existing._id));
    return;
  }

  const demoUser = await User.create({
    name: 'Alex Johnson',
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
  });

  // 1. Primary Demo Trip: Singapore Family Vacation
  const sgTrip = await Trip.create({
    userId: demoUser._id,
    tripName: 'Singapore Family Vacation',
    destinationCountry: 'Singapore',
    destinationCity: 'Singapore',
    departureDate: offsetDays(24),
    returnDate: offsetDays(33),
    purpose: 'Tourism',
    travelType: 'International',
    status: 'Preparing',
    notes:
      'Demonstration trip data. Confirm Changi arrival card submission window and travel insurance coverage prior to departure.',
    isDemoData: true,
  });

  const [alex, sarah] = await Traveller.insertMany([
    {
      userId: demoUser._id,
      tripId: sgTrip._id,
      fullName: 'Alex Johnson',
      dateOfBirth: new Date('1988-04-14'),
      nationality: 'United States',
      passportNumber: 'US948271403',
      passportExpiryDate: offsetDays(540),
      relationship: 'Self',
      contactInfo: '+1 (415) 555-0148',
    },
    {
      userId: demoUser._id,
      tripId: sgTrip._id,
      fullName: 'Sarah Johnson',
      dateOfBirth: new Date('1990-09-22'),
      nationality: 'United States',
      passportNumber: 'US712049821',
      passportExpiryDate: offsetDays(18),
      relationship: 'Spouse',
      contactInfo: '+1 (415) 555-0192',
    },
  ]);

  // Documents showing all states: Valid, Expiring <=30d, Expiring <=60d, Expired, Missing
  await TravelDocument.insertMany([
    {
      userId: demoUser._id,
      tripId: sgTrip._id,
      travellerId: alex._id,
      documentName: 'Alex Johnson – US Passport',
      documentType: 'Passport',
      documentNumber: 'US948271403',
      issueDate: offsetDays(-1200),
      expiryDate: offsetDays(540),
      verificationStatus: 'Verified',
      isMissing: false,
      notes: 'Valid well beyond return date.',
    },
    {
      userId: demoUser._id,
      tripId: sgTrip._id,
      travellerId: sarah._id,
      documentName: 'Sarah Johnson – US Passport',
      documentType: 'Passport',
      documentNumber: 'US712049821',
      issueDate: offsetDays(-3630),
      expiryDate: offsetDays(18),
      verificationStatus: 'Verified',
      isMissing: false,
      notes: 'Approaching expiry within 30 days — urgent renewal required before travel.',
    },
    {
      userId: demoUser._id,
      tripId: sgTrip._id,
      travellerId: alex._id,
      documentName: 'Global Multi-Trip Travel Insurance',
      documentType: 'Travel Insurance',
      documentNumber: 'TI-2025-88241',
      issueDate: offsetDays(-380),
      expiryDate: offsetDays(-12),
      verificationStatus: 'Verified',
      isMissing: false,
      notes: 'Previous annual policy expired — renew before departure.',
    },
    {
      userId: demoUser._id,
      tripId: sgTrip._id,
      travellerId: sarah._id,
      documentName: 'International Driving Permit',
      documentType: 'Driving Licence',
      documentNumber: 'IDP-441029',
      issueDate: offsetDays(-315),
      expiryDate: offsetDays(48),
      verificationStatus: 'Verified',
      isMissing: false,
      notes: 'Expires within 60 days.',
    },
    {
      userId: demoUser._id,
      tripId: sgTrip._id,
      travellerId: sarah._id,
      documentName: 'Sarah Johnson – Travel Insurance Policy',
      documentType: 'Travel Insurance',
      verificationStatus: 'Pending Verification',
      isMissing: true,
      notes: 'Not yet purchased or attached.',
    },
    {
      userId: demoUser._id,
      tripId: sgTrip._id,
      travellerId: null,
      documentName: 'Singapore Airlines E-Ticket Receipt',
      documentType: 'Flight Ticket',
      documentNumber: 'SQ-618-9942',
      issueDate: offsetDays(-15),
      expiryDate: offsetDays(35),
      verificationStatus: 'Verified',
      isMissing: false,
      notes: 'Round-trip SFO ↔ SIN confirmed.',
    },
  ]);

  await ChecklistItem.insertMany([
    {
      userId: demoUser._id,
      tripId: sgTrip._id,
      travellerId: alex._id,
      itemName: 'Valid passport (Alex Johnson)',
      category: 'Passport',
      description: 'Suggested check: Confirm passport validity meets Singapore entry rules.',
      isRequired: true,
      isCompleted: true,
      dueDate: offsetDays(10),
      isCustom: false,
      isSuggested: true,
    },
    {
      userId: demoUser._id,
      tripId: sgTrip._id,
      travellerId: sarah._id,
      itemName: 'Valid passport (Sarah Johnson)',
      category: 'Passport',
      description: 'Suggested check: Renew passport before travel; verify 6-month rule with official authorities.',
      isRequired: true,
      isCompleted: false,
      dueDate: offsetDays(7),
      isCustom: false,
      isSuggested: true,
    },
    {
      userId: demoUser._id,
      tripId: sgTrip._id,
      travellerId: null,
      itemName: 'Visa information checked',
      category: 'Visa',
      description: 'Suggested check: Verify official visa-free or SG Arrival Card requirements via ICA Singapore.',
      isRequired: true,
      isCompleted: true,
      dueDate: offsetDays(14),
      isCustom: false,
      isSuggested: true,
    },
    {
      userId: demoUser._id,
      tripId: sgTrip._id,
      travellerId: null,
      itemName: 'Flight booking confirmation',
      category: 'Flight Ticket',
      description: 'Suggested check: Store outbound airline itinerary and e-ticket reference.',
      isRequired: true,
      isCompleted: true,
      dueDate: offsetDays(14),
      isCustom: false,
      isSuggested: true,
    },
    {
      userId: demoUser._id,
      tripId: sgTrip._id,
      travellerId: null,
      itemName: 'Hotel confirmation',
      category: 'Hotel Confirmation',
      description: 'Suggested check: Save Marina Bay hotel reservation confirmation.',
      isRequired: true,
      isCompleted: true,
      dueDate: offsetDays(14),
      isCustom: false,
      isSuggested: true,
    },
    {
      userId: demoUser._id,
      tripId: sgTrip._id,
      travellerId: null,
      itemName: 'Travel insurance active for all travellers',
      category: 'Travel Insurance',
      description: 'Suggested check: Renew expired policy and add coverage for both travellers.',
      isRequired: true,
      isCompleted: false,
      dueDate: offsetDays(10),
      isCustom: false,
      isSuggested: true,
    },
    {
      userId: demoUser._id,
      tripId: sgTrip._id,
      travellerId: null,
      itemName: 'Return ticket verified',
      category: 'Return Ticket',
      description: 'Suggested check: Keep proof of return flight itinerary accessible.',
      isRequired: true,
      isCompleted: true,
      dueDate: offsetDays(14),
      isCustom: false,
      isSuggested: true,
    },
    {
      userId: demoUser._id,
      tripId: sgTrip._id,
      travellerId: null,
      itemName: 'Emergency contact card saved offline',
      category: 'Other Documents',
      description: 'Suggested check: Embassy contact and family emergency phone numbers.',
      isRequired: false,
      isCompleted: true,
      dueDate: offsetDays(18),
      isCustom: true,
      isSuggested: false,
    },
  ]);

  await Booking.insertMany([
    {
      userId: demoUser._id,
      tripId: sgTrip._id,
      bookingType: 'Flight',
      providerName: 'Singapore Airlines (SQ 31 / SQ 32)',
      confirmationNumber: 'SQ7K9M',
      bookingDate: offsetDays(-20),
      travelDate: offsetDays(24),
      referenceDetails: 'SFO → SIN Non-stop, Terminal 3 Arrival',
      status: 'Confirmed',
    },
    {
      userId: demoUser._id,
      tripId: sgTrip._id,
      bookingType: 'Hotel',
      providerName: 'Parkroyal Collection Marina Bay',
      confirmationNumber: 'PRC-884210',
      bookingDate: offsetDays(-18),
      travelDate: offsetDays(24),
      referenceDetails: 'Check-in 3:00 PM · 9 nights · Breakfast included',
      status: 'Confirmed',
    },
  ]);

  // 2. Second Demo Trip: Domestic Business Summit (missing hotel booking to demonstrate missing booking flag)
  const chiTrip = await Trip.create({
    userId: demoUser._id,
    tripName: 'Chicago Product Summit',
    destinationCountry: 'United States',
    destinationCity: 'Chicago',
    departureDate: offsetDays(52),
    returnDate: offsetDays(55),
    purpose: 'Business',
    travelType: 'Domestic',
    status: 'Planning',
    notes: 'Demonstration trip data. Hotel booking still pending team confirmation.',
    isDemoData: true,
  });

  const chiAlex = await Traveller.create({
    userId: demoUser._id,
    tripId: chiTrip._id,
    fullName: 'Alex Johnson',
    dateOfBirth: new Date('1988-04-14'),
    nationality: 'United States',
    passportNumber: 'US948271403',
    passportExpiryDate: offsetDays(540),
    relationship: 'Self',
    contactInfo: '+1 (415) 555-0148',
  });

  await TravelDocument.create({
    userId: demoUser._id,
    tripId: chiTrip._id,
    travellerId: chiAlex._id,
    documentName: 'California REAL ID Driver Licence',
    documentType: 'National ID',
    documentNumber: 'CA-D8291042',
    issueDate: offsetDays(-900),
    expiryDate: offsetDays(6),
    verificationStatus: 'Verified',
    isMissing: false,
    notes: 'Expiring within 7 days — renew immediately at DMV.',
  });

  await ChecklistItem.insertMany([
    {
      userId: demoUser._id,
      tripId: chiTrip._id,
      travellerId: chiAlex._id,
      itemName: 'Government-issued photo ID (Alex Johnson)',
      category: 'National ID',
      description: 'Suggested check: REAL ID compliant driver licence or passport for domestic TSA screening.',
      isRequired: true,
      isCompleted: false,
      dueDate: offsetDays(40),
      isCustom: false,
      isSuggested: true,
    },
    {
      userId: demoUser._id,
      tripId: chiTrip._id,
      travellerId: null,
      itemName: 'Transport booking confirmation',
      category: 'Flight Ticket',
      description: 'Suggested check: Confirm round-trip domestic airfare.',
      isRequired: true,
      isCompleted: true,
      dueDate: offsetDays(42),
      isCustom: false,
      isSuggested: true,
    },
    {
      userId: demoUser._id,
      tripId: chiTrip._id,
      travellerId: null,
      itemName: 'Accommodation confirmation',
      category: 'Hotel Confirmation',
      description: 'Suggested check: Book downtown hotel near conference venue.',
      isRequired: true,
      isCompleted: false,
      dueDate: offsetDays(42),
      isCustom: false,
      isSuggested: true,
    },
    {
      userId: demoUser._id,
      tripId: chiTrip._id,
      travellerId: null,
      itemName: 'Business invitation or meeting details',
      category: 'Other Documents',
      description: 'Suggested check: Conference badge QR and client schedule.',
      isRequired: true,
      isCompleted: false,
      dueDate: offsetDays(45),
      isCustom: false,
      isSuggested: true,
    },
  ]);

  await Booking.create({
    userId: demoUser._id,
    tripId: chiTrip._id,
    bookingType: 'Flight',
    providerName: 'United Airlines (UA 642)',
    confirmationNumber: 'UA92PX',
    bookingDate: offsetDays(-5),
    travelDate: offsetDays(52),
    referenceDetails: 'SFO → ORD Economy Plus',
    status: 'Confirmed',
  });

  // 3. Past Completed Demo Trip
  const pastTrip = await Trip.create({
    userId: demoUser._id,
    tripName: 'Vancouver Autumn Retreat',
    destinationCountry: 'Canada',
    destinationCity: 'Vancouver',
    departureDate: offsetDays(-45),
    returnDate: offsetDays(-40),
    purpose: 'Family',
    travelType: 'International',
    status: 'Completed',
    notes: 'Demonstration completed trip record.',
    isDemoData: true,
  });

  await ChecklistItem.insertMany([
    {
      userId: demoUser._id,
      tripId: pastTrip._id,
      travellerId: null,
      itemName: 'Valid passport verified',
      category: 'Passport',
      description: 'Suggested check completed.',
      isRequired: true,
      isCompleted: true,
      isCustom: false,
      isSuggested: true,
    },
    {
      userId: demoUser._id,
      tripId: pastTrip._id,
      travellerId: null,
      itemName: 'Flight & hotel bookings confirmed',
      category: 'Flight Ticket',
      description: 'Suggested check completed.',
      isRequired: true,
      isCompleted: true,
      isCustom: false,
      isSuggested: true,
    },
  ]);

  await ActivityLog.insertMany([
    {
      userId: demoUser._id,
      tripId: sgTrip._id,
      action: 'Trip Created',
      description: 'Created demonstration trip "Singapore Family Vacation" to Singapore.',
    },
    {
      userId: demoUser._id,
      tripId: sgTrip._id,
      action: 'Traveller Added',
      description: 'Added travellers Alex Johnson and Sarah Johnson.',
    },
    {
      userId: demoUser._id,
      tripId: sgTrip._id,
      action: 'Booking Added',
      description: 'Added Flight (Singapore Airlines) and Hotel (Parkroyal Collection Marina Bay).',
    },
    {
      userId: demoUser._id,
      tripId: sgTrip._id,
      action: 'Checklist Item Completed',
      description: 'Completed "Flight booking confirmation" and "Hotel confirmation".',
    },
    {
      userId: demoUser._id,
      tripId: chiTrip._id,
      action: 'Trip Created',
      description: 'Created demonstration trip "Chicago Product Summit" to Chicago, United States.',
    },
  ]);

  await syncNotificationsForUser(String(demoUser._id));
  console.log(`[Seed] Demonstration account created: ${DEMO_EMAIL}`);
}

// Allow running directly via `npm run seed`
const isDirectExecution =
  process.argv[1] &&
  (process.argv[1].endsWith('seed.ts') || process.argv[1].endsWith('seed.js'));

if (isDirectExecution) {
  connectDB()
    .then(() => ensureDemoSeedData())
    .then(() => {
      console.log('[Seed] Completed successfully.');
      return disconnectDB();
    })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Seed] Failed:', err);
      process.exit(1);
    });
}
