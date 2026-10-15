// Scripted demo data — kept consistent with wireframes/*.dc.html so the
// pitch deck and the running app tell the same story.

import { IssueCategoryId } from './issues';

export type Coord = { latitude: number; longitude: number };

export type Mechanic = {
  id: string;
  name: string;
  rating: number;
  jobs: number;
  specialty: string;
  etaMin: number;
  coord: Coord;
};

export const driverLocation = 'I-75 · Mile Marker 212, GA';
// Real coordinates on I-75 near Forsyth, GA — used to render an actual map.
export const driverCoord: Coord = { latitude: 33.0357, longitude: -83.9366 };

// The radius dispatch searches from the driver's side (distinct from a
// given mechanic's own serviceRadiusMi in MechanicAccount below).
export const driverSearchRadiusMi = 25;
export const driverSearchRadiusExpandedMi = 60;

export const mechanics: Mechanic[] = [
  { id: 'mike', name: "Mike's Diesel Repair", rating: 4.9, jobs: 216, specialty: 'Diesel & Electrical Certified', etaMin: 8, coord: { latitude: 33.0421, longitude: -83.951 } },
  { id: 'roadfix', name: 'RoadFix Mobile', rating: 4.7, jobs: 142, specialty: 'Electrical, Brakes', etaMin: 14, coord: { latitude: 33.0288, longitude: -83.918 } },
  { id: 'trucksaver', name: 'TruckSaver LLC', rating: 4.6, jobs: 98, specialty: 'Engine, Trailer', etaMin: 21, coord: { latitude: 33.0195, longitude: -83.965 } },
];

export const matchedMechanic = mechanics[0];

// `key` is a translation key under `quote.line<Key>` (e.g. 'diagnostic' →
// t('quote.lineDiagnostic')) — never a display string directly, so every
// screen showing these line items (Quote/Payment/Invoice/the PDF receipt)
// renders in whatever language is active instead of being stuck in English.
export type LineItem = { key: string; amount: number };
export const quoteLineItems: LineItem[] = [
  { key: 'diagnostic', amount: 45 },
  { key: 'labor', amount: 110 },
  { key: 'minorParts', amount: 30 },
];
export const quoteTotal = quoteLineItems.reduce((sum, i) => sum + i.amount, 0); // $185
export const repairDurationMin = 52;

// Mutable — the driver-side quote as it currently stands (base quote,
// or the result of a negotiation round). Payment and Invoice read this,
// not the static quoteLineItems/quoteTotal above, so an accepted
// counter-offer carries all the way through to what's actually charged
// (workflow blueprint §4: "loops back to the quote step"). Reset on
// every new request so repeat demo runs start clean.
export const activeQuote: { lineItems: LineItem[]; total: number } = {
  lineItems: quoteLineItems.map((li) => ({ ...li })),
  total: quoteTotal,
};
export function resetActiveQuote() {
  activeQuote.lineItems = quoteLineItems.map((li) => ({ ...li }));
  activeQuote.total = quoteTotal;
}

// Maps a LineItem.key to its i18n key — call t(lineItemI18nKey[li.key]).
export const lineItemI18nKey: Record<string, string> = {
  diagnostic: 'quote.lineDiagnostic',
  labor: 'quote.lineLabor',
  minorParts: 'quote.lineMinorParts',
  negotiatedAdjustment: 'quote.lineNegotiatedAdjustment',
  handoffTravel: 'quote.lineHandoffTravel',
  handoffDiagnostic: 'quote.lineHandoffDiagnostic',
};

// A company driver's fleet has pre-authorized quotes up to this amount;
// above it, a human at the carrier has to approve (workflow blueprint §4:
// "Fleet-Sponsored, Over Threshold?"). Set below the $185 demo quote so
// the branch triggers naturally when signed up as a company driver.
export const fleetApprovalThreshold = 150;

// Mutable — what the driver actually picked on Home (category → optional
// subcategory, description, attachments, urgency flag). Nothing here is
// forced: categoryId/subissueId stay null if the driver just taps
// REQUEST HELP with no detail, matching real breakdown behavior — a
// driver under stress often doesn't know the exact cause. describeIssue()
// in data/issues.ts turns this into the display text every downstream
// screen shows (Quote, MechanicJob, MechanicTracking, the receipt),
// instead of each of those screens showing the same hardcoded string
// regardless of what was actually requested.
// §2 (docs/callusta-complete-job-workflow.md) — captured by Home's new
// mobility fork, ahead of the category picker. 'moves'/'repair' is the
// original, unchanged path; the other combinations are new.
export type RequestMobility = 'moves' | 'immobile';
export type RequestType = 'repair' | 'tow_only' | 'tow_and_repair';

export type CurrentRequest = {
  mobility: RequestMobility;
  requestType: RequestType;
  categoryId: IssueCategoryId | null;
  subissueId: string | null;
  description: string;
  hasPhoto: boolean;
  hasVideo: boolean;
  blockingTraffic: boolean;
  // Local device URIs + mime types for the picked attach(es) — previously
  // discarded once hasPhoto/hasVideo were set (docs/callusta-technical-blueprint.md
  // §3.1's "not uploaded to Storage" gap). Kept here, not component state,
  // so jobsRepository.requestHelp() can upload them at submit time.
  photoUri: string | null;
  photoMimeType: string | undefined;
  videoUri: string | null;
  videoMimeType: string | undefined;
  // ADR-12/§7.2 (Sep 8) — tow-only asks the driver for this directly at
  // request time; nothing else in the system could know where an
  // undiagnosed, immobile truck should go. Ignored for every other
  // requestType (tow_and_repair derives its drop-off from the assigned
  // mechanic's shop instead, §7.3).
  dropoffAddress: string;
};
export const currentRequest: CurrentRequest = {
  mobility: 'moves',
  requestType: 'repair',
  categoryId: null,
  subissueId: null,
  description: '',
  hasPhoto: false,
  hasVideo: false,
  blockingTraffic: false,
  photoUri: null,
  photoMimeType: undefined,
  videoUri: null,
  videoMimeType: undefined,
  dropoffAddress: '',
};
export function resetCurrentRequest() {
  currentRequest.mobility = 'moves';
  currentRequest.requestType = 'repair';
  currentRequest.categoryId = null;
  currentRequest.subissueId = null;
  currentRequest.description = '';
  currentRequest.hasPhoto = false;
  currentRequest.hasVideo = false;
  currentRequest.blockingTraffic = false;
  currentRequest.photoUri = null;
  currentRequest.photoMimeType = undefined;
  currentRequest.videoUri = null;
  currentRequest.videoMimeType = undefined;
  currentRequest.dropoffAddress = '';
}

export type ChatMessage = { from: 'me' | 'them'; text: string; translatedFrom?: string };
export const chatMessages: ChatMessage[] = [
  { from: 'them', text: "Hey, I'm about 6 min out — you near the rest stop exit?" },
  { from: 'me', text: 'Yes, white Freightliner, hazards on, right shoulder.' },
  { from: 'them', text: "Perfect, I'll see you there shortly.", translatedFrom: 'Spanish' },
  { from: 'me', text: 'Got it, see you soon!' },
];

// Which rail actually settled this job — set on Payment, read back on
// Invoice/the PDF receipt so what's shown as "paid via" matches what the
// driver picked instead of always saying Stripe (workflow blueprint §4:
// all three payment paths converge into one Generate Invoice node).
export const paymentState: { method: string } = { method: 'card' };

// Display label/sub for each id lives in i18n (payment.cardLabel etc.) —
// this is just the ordered list of ids.
export const paymentMethodIds = ['card', 'comcheck', 'fleet'] as const;

// Employment type is captured at driver signup (AuthScreen) and read back
// here on Payment — a company driver has no spending authority of their
// own, so the app should default them toward their fleet's payment rail
// instead of a personal card (SAD ADR-7).
export type EmploymentType = 'owner-operator' | 'company-driver';
export const driverAccount: { employmentType: EmploymentType; fleetName: string; fleetDot: string } = {
  employmentType: 'owner-operator',
  fleetName: '',
  fleetDot: '',
};

export const towPartner = 'Peach State Towing';
export const towFeeDefault = 95;

// ADR-12/§7.4 (Sep 8) — the no-shop handoff: an on-site mechanic with no
// shop of their own releases a repair to the sight-unseen pool, carrying
// real findings forward instead of a cold guess. Payout for that original
// mechanic lands as extra line items on the driver's bill (not deducted
// from the shop mechanic who picks it up) — a flat travel fee (reuses
// ADR-10's existing concept, nothing new to define) plus a small
// diagnostic-handoff percentage of the shop mechanic's own quoted total.
// Real charging still waits on Stripe Connect like every other billing
// amount in this project; these are the mocked figures for now.
export const handoffTravelFee = 40;
export const diagnosticHandoffRate = 0.01;

// Any 6-digit code is accepted in the demo — a real Comdata/EFS
// verification call slots in behind the same jobsRepository interface later.
export const comcheckCodeLength = 6;

export const serviceCategories = ['Diesel', 'Tire', 'Brakes', 'Electrical', 'Engine', 'Transmission', 'Trailer', 'Reefer'];

// Captured at mechanic signup (workflow blueprint §1: Service Radius,
// Mobile-Capable?) and read back on the mechanic dashboard — same
// capture-then-display pattern as driverAccount below.
export const serviceRadiusOptions = [15, 25, 50, 75];
export type MechanicAccount = { serviceRadiusMi: number; mobileCapable: boolean };
export const mechanicAccount: MechanicAccount = { serviceRadiusMi: 25, mobileCapable: true };

// Call Usta's take on each completed job — the rest is the mechanic's payout.
export const platformFeeRate = 0.18;

// `id` doubles as the i18n key under mechanicDashboard.earningJob.<id>.
export type EarningRecord = { id: string; date: string; total: number };
export const mechanicEarnings: EarningRecord[] = [
  { id: 'e1', date: 'Aug 20', total: 185 },
  { id: 'e2', date: 'Aug 18', total: 240 },
  { id: 'e3', date: 'Aug 15', total: 310 },
  { id: 'e4', date: 'Aug 12', total: 165 },
  { id: 'e5', date: 'Aug 9', total: 220 },
];

// Driver-side completed-job history — the other side of the same jobs
// mechanicEarnings reflects, shown back to the driver via the Repair
// History screen (clock icon on Home). `id` doubles as the i18n key
// under repairHistory.job.<id>.
export type RepairHistoryRecord = { id: string; date: string; mechanicName: string; total: number; method: string; rating: number };
export const driverRepairHistory: RepairHistoryRecord[] = [
  { id: 'h1', date: 'Aug 20', mechanicName: mechanics[0].name, total: 185, method: 'card', rating: 5 },
  { id: 'h2', date: 'Aug 18', mechanicName: mechanics[1].name, total: 240, method: 'comcheck', rating: 4 },
  { id: 'h3', date: 'Aug 15', mechanicName: mechanics[2].name, total: 310, method: 'fleet', rating: 5 },
  { id: 'h4', date: 'Aug 12', mechanicName: mechanics[0].name, total: 165, method: 'card', rating: 4 },
  { id: 'h5', date: 'Aug 9', mechanicName: mechanics[1].name, total: 220, method: 'comcheck', rating: 5 },
];
