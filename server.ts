import express, { Request, Response, NextFunction } from 'express';
import { createServer as createHttpServer } from 'http';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
// Single authoritative shared database unified with User Panel (skillclash-db.json)
const DB_FILE = path.join(DATA_DIR, 'skillclash-db.json');
const LEGACY_DB_FILE = path.join(DATA_DIR, 'skillbattle-db.json');
const SESSIONS_FILE = path.join(DATA_DIR, 'skillbattle-sessions.json');

export type PlayerStatus = 'active' | 'blocked';
export type MatchStatus = 'upcoming' | 'active' | 'completed' | 'cancelled';
export type MatchFormat = 'Solo' | 'Duo' | 'Squad';
export type WithdrawalStatus = 'pending' | 'approved' | 'rejected';
export type DepositStatus = 'PENDING' | 'SUCCESS' | 'REJECTED';

interface StoredAdmin {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  salt: string;
  role: 'admin';
  claimedAt: string;
}

interface StoredUser {
  id: string;
  playerUid?: string;
  role: 'player' | 'admin';
  status: 'Active' | 'Banned';
  restricted?: boolean;
  restrictionReason?: string;
  isGuest?: boolean;
  firstName: string;
  lastName: string;
  username: string;
  countryCode: string;
  mobile: string;
  email?: string;
  referralCode: string;
  myReferralCode: string;
  referralProcessed?: boolean;
  rankTitle: string;
  level: number;
  balance: number;
  depositedBalance: number;
  winningBalance: number;
  bonusBalance: number;
  coins: number;
  payoutsCount: number;
  totalWithdrawals: number;
  matchesPlayed: number;
  matchesWon?: number;
  totalKilled: number;
  amountWon: number;
  winRate: number;
  darkMode: boolean;
  language: string;
  dateOfBirth?: string;
  gender?: 'Male' | 'Female';
  avatarPreset?: string;
  avatarUrl?: string;
  savedGameName?: string;
  savedGameUid?: string;
  referredCount: number;
  referralEarnings: number;
  googleId?: string;
  authProvider?: 'password' | 'google' | 'guest';
  termsVersionAccepted?: string;
  privacyVersionAccepted?: string;
  legalAcceptedAt?: string;
  marketingConsent?: boolean;
  marketingConsentAt?: string;
  optionalPermissions?: {
    marketingUpdates?: boolean;
  };
  passwordHash: string;
  passwordSalt: string;
  isDemoAccount?: boolean;
  createdAt?: string;
  lastActiveAt?: string;
}

interface UserSessionRecord {
  id: string;
  userId: string;
  createdAt: string;
  expiresAt: number;
}

interface JoinedUserEntry {
  userId: string;
  username: string;
  inGameName: string;
  uid: string;
  position?: number;
  joinedAt: string;
  kills?: number;
  rank?: number | null;
  prizeWon?: number;
  resultUpdated?: boolean;
}

interface MatchResultRow {
  rank: number;
  playerName: string;
  kills: number;
  winning: number;
}

interface UnifiedMatch {
  id: string;
  code?: string;
  categoryId: string;
  title: string;
  mode: string;
  game?: string;
  map: string;
  teamType: 'Solo' | 'Duo' | 'Squad' | '1v1' | '2v2' | '4v4';
  entryFee: number;
  prizePool: number;
  perKill: number;
  maxSlots: number;
  filledSlots: number;
  takenPositions?: number[];
  startTime: string;
  dateLabel?: string;
  timeLabel?: string;
  startsAt?: string;
  revealAt?: string;
  roomRevealed?: boolean;
  status: 'UPCOMING' | 'ONGOING' | 'RESULTS' | 'CANCELLED';
  winnerUsername?: string;
  winnerUid?: string;
  roomId?: string;
  roomPassword?: string;
  isPrivate?: boolean;
  inviteCode?: string;
  hostUsername?: string;
  hostUid?: string;
  rank1Prize?: number;
  rank2Prize?: number;
  rank3Prize?: number;
  bannerUrl?: string;
  publishedToUserPanel?: boolean;
  publishedAt?: string;
  refunded?: boolean;
  resultsStatus?: 'NONE' | 'DRAFT' | 'PUBLISHED';
  results?: MatchResultRow[];
  gameRule?: string;
  ageRestricted?: boolean;
  minAge?: number | null;
  joinedUsers: JoinedUserEntry[];
}

interface WalletTransaction {
  id: string;
  userId: string;
  type: 'ADD_COINS' | 'WITHDRAW' | 'ENTRY_FEE' | 'WINNING' | 'BONUS' | 'REFUND';
  amount: number;
  title: string;
  upiOrRef: string;
  payoutMethod?: 'UPI' | 'BANK';
  bankDetails?: string;
  screenshotUrl?: string;
  status: 'SUCCESS' | 'PENDING' | 'REJECTED';
  createdAt: string;
}

interface UnifiedDeposit {
  id: string;
  code?: string;
  userId: string;
  playerUid?: string;
  username: string;
  amount: number;
  coinAmount?: number;
  coins?: number;
  coinsCredited?: number;
  utr: string;
  method: string;
  screenshotUrl?: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  createdAt: string;
  processedAt?: string;
  creditedAt?: string;
  adminNote?: string;
  rejectionReason?: string;
}

interface UnifiedWithdrawal {
  id: string;
  code?: string;
  userId: string;
  playerUid?: string;
  username: string;
  amount: number;
  method?: 'UPI' | 'BANK';
  upiId?: string;
  bankAccountName?: string;
  bankAccountNumber?: string;
  bankIfsc?: string;
  destination?: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  refunded?: boolean;
  createdAt: string;
  processedAt?: string;
  adminNote?: string;
  txId?: string;
}

interface LeaderboardEntry {
  rank: number;
  username: string;
  playerUid?: string;
  gameId: string;
  matches: number;
  kills: number;
  winnings: number;
  avatarUrl?: string;
}

interface MatchStatEntry {
  id: string;
  userId: string;
  matchId?: string;
  matchInfo: string;
  dateTime: string;
  paid: number;
  won: number;
  createdAt: string;
}

interface WithdrawalTicker {
  id: string;
  username: string;
  amount: number;
  verified: boolean;
  timeAgo: string;
  createdAt?: string;
}

interface PaymentSettings {
  upiEnabled: boolean;
  upiId: string;
  merchantName: string;
  qrImageDataUrl?: string;
  pageTitle: string;
  pageSubtitle: string;
  paymentInstructions: string;
  confirmationInstructions: string;
  supportContact: string;
  minAddCoins: number;
  maxAddCoins: number;
  coinsPerRupee: number;
  showQrCode: boolean;
  showPayNowButton: boolean;
  showDownloadQrButton: boolean;
  updatedAt?: string;
}

interface AppControlSettings {
  maintenanceMode: boolean;
  maintenanceMessage?: string;
  registrationsEnabled: boolean;
  guestLoginEnabled?: boolean;
  minWithdrawal: number;
  maxWithdrawal?: number;
  minAddCoins?: number;
  maxAddCoins?: number;
  coinsPerRupee?: number;
  coinPackages?: number[];
  merchantUpiId: string;
  upiLabel: string;
  customQrUrl?: string;
  upiInstructions?: string;
  supportEmail: string;
  supportTelegram: string;
  referralFriendBonus: number;
  referralOwnerBonus: number;
  promoChallengeReward: number;
  autoVerifyDeposits?: boolean;
  aboutContent?: string;
  termsContent?: string;
  privacyPolicyContent?: string;
  termsVersion?: string;
  privacyVersion?: string;
  termsUpdatedAt?: string;
  privacyUpdatedAt?: string;
  minAgeRequirement?: number | null;
  paymentMinAge?: number | null;
}

interface TournamentCategory {
  id: string;
  slug: string;
  title: string;
  shortTag: string;
  accentGradient: string;
  artVariant: 'battle' | 'headshot' | 'yellow' | 'promo';
  badgeLabel: string;
  isPrivateContest?: boolean;
  bannerUrl?: string;
  gameRule?: string;
}

interface BannerItem {
  id: string;
  imageUrl: string;
  badgeText?: string;
  title?: string;
  subtitle?: string;
  targetMatchId?: string;
  active: boolean;
}

interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  category?: string;
  date: string;
  pinned?: boolean;
}

interface AppNotification {
  id: string;
  title: string;
  body: string;
  targetUserId?: string;
  createdAt: string;
}

interface PromoSubmission {
  id: string;
  userId: string;
  playerName?: string;
  playerUid?: string;
  videoUrl: string;
  channelName: string;
  status: 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED';
  rewardAmount?: number;
  adminNote?: string;
  creditedAt?: string;
  createdAt: string;
  processedAt?: string;
}

interface SupportTicket {
  id: string;
  userId: string;
  username: string;
  playerUid?: string;
  subject: string;
  message: string;
  status: 'Open' | 'Resolved';
  adminReply?: string;
  createdAt: string;
  updatedAt?: string;
}

interface FeedbackEntry {
  id: string;
  userId?: string;
  username: string;
  rating: number;
  comment: string;
  createdAt: string;
  avatarUrl?: string;
}

interface AuditLogEntry {
  id: string;
  adminId: string;
  adminEmail: string;
  action: string;
  targetType: string;
  targetId?: string;
  details: string;
  createdAt: string;
}

interface ConsentRecord {
  id: string;
  userId: string;
  registrationMethod: 'password' | 'google' | 'guest' | 'update';
  acceptedTerms: boolean;
  termsVersion: string;
  acceptedPrivacy: boolean;
  privacyVersion: string;
  acceptedAt: string;
  marketingConsent: boolean;
  marketingConsentAt?: string;
  optionalPermissions?: {
    marketingUpdates?: boolean;
  };
  userAgent?: string;
}

interface DatabaseSchema {
  adminAccount: StoredAdmin | null;
  adminAccounts?: StoredAdmin[];
  users: StoredUser[];
  sessions?: UserSessionRecord[];
  sessionSecret?: string;
  categories: TournamentCategory[];
  matches: UnifiedMatch[];
  transactions: WalletTransaction[];
  deposits: UnifiedDeposit[];
  withdrawals: UnifiedWithdrawal[];
  leaderboard: LeaderboardEntry[];
  matchStats: MatchStatEntry[];
  feedbacks: FeedbackEntry[];
  recentWithdrawals: WithdrawalTicker[];
  announcements: AnnouncementItem[];
  banners: BannerItem[];
  notifications: AppNotification[];
  promoSubmissions: PromoSubmission[];
  tickets: SupportTicket[];
  auditLogs: AuditLogEntry[];
  consentRecords?: ConsentRecord[];
  appSettings: AppControlSettings;
  paymentSettings: PaymentSettings;
}

interface ActiveSession {
  token: string;
  userId: string;
  uid?: string;
  name: string;
  email: string;
  role: 'admin' | 'player';
  createdAt: number;
}

const DEFAULT_ABOUT_CONTENT =
  'SkillBattle (Zonex Arena) is India’s competitive mobile esports tournament platform for Battle Royale, Clash Squad, Lone Wolf, and Private Contests with instant UPI payouts and verified FairPlay lobbies.';
const DEFAULT_TERMS_CONTENT =
  '1. FairPlay Only: Hacking, teaming, emulator bypass, or third-party tools lead to permanent ban and balance forfeiture.\n2. Wallet & Withdrawals: Only Winning Money earned from tournaments is eligible for withdrawal; deposited or bonus coins are for tournament entry.\n3. Match Timings: Room ID & Password are revealed prior to match start. Late entries are non-refundable.\n4. Admin Decisions: Tournament verification and dispute resolution by Administrators are final.';
const DEFAULT_PRIVACY_POLICY_CONTENT =
  '1. Information We Collect: ZoneX Arena collects your account details (name, email address, mobile number, date of birth, and game ID) solely to verify eligibility, manage tournaments, and process wallet transactions.\n2. Age & Eligibility Verification: Your Date of Birth is used to verify eligibility for age-restricted tournaments and payment features configured by the platform.\n3. Consent & Communications: Mandatory acceptance of our Terms of Service and Privacy Policy is required for account creation. Promotional or marketing notifications are optional and managed separately.\n4. Data Protection: Account credentials are encrypted and never sold to third parties. Contact support to request account review or deletion.';

const DEFAULT_APP_SETTINGS: AppControlSettings = {
  maintenanceMode: false,
  maintenanceMessage:
    'SkillBattle servers are upgrading for smoother tournaments. Please check back shortly!',
  registrationsEnabled: true,
  guestLoginEnabled: true,
  minWithdrawal: 20,
  maxWithdrawal: 50000,
  minAddCoins: 10,
  maxAddCoins: 10000,
  coinsPerRupee: 1,
  coinPackages: [10, 20, 50, 100, 200, 500, 1000],
  merchantUpiId: 'merchant@upi',
  upiLabel: 'SkillBattle UPI',
  customQrUrl: '',
  upiInstructions:
    'Scan or pay via any UPI app, then enter your 12-digit UTR / Transaction ID and optional screenshot for admin approval.',
  supportEmail: 'support@skillbattle.app',
  supportTelegram: 'https://t.me/skillbattle_support',
  referralFriendBonus: 15,
  referralOwnerBonus: 10,
  promoChallengeReward: 250,
  autoVerifyDeposits: false,
  aboutContent: DEFAULT_ABOUT_CONTENT,
  termsContent: DEFAULT_TERMS_CONTENT,
  privacyPolicyContent: DEFAULT_PRIVACY_POLICY_CONTENT,
  termsVersion: '1.0',
  privacyVersion: '1.0',
  minAgeRequirement: null,
  paymentMinAge: null,
};

const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
  upiEnabled: true,
  upiId: 'merchant@upi',
  merchantName: 'SkillBattle UPI',
  pageTitle: 'Add Coins via UPI',
  pageSubtitle: 'Scan QR or pay via any UPI app for fast coin verification',
  paymentInstructions:
    '1. Scan the QR code or copy the UPI ID above.\n2. Pay the exact INR amount shown using PhonePe, Google Pay, Paytm, or BHIM.\n3. Copy your 12-digit UTR / Transaction Reference ID and submit below.',
  confirmationInstructions:
    'Enter your 12-digit UTR / Transaction ID carefully. Coins are credited to your wallet after verification.',
  supportContact: 'support@skillbattle.app',
  minAddCoins: 10,
  maxAddCoins: 50000,
  coinsPerRupee: 1,
  showQrCode: true,
  showPayNowButton: true,
  showDownloadQrButton: true,
  updatedAt: new Date().toISOString(),
};

const DEFAULT_CATEGORIES: TournamentCategory[] = [
  {
    id: 'cat-battle-royale',
    slug: 'battle-royale',
    title: 'BATTLE ROYALE',
    shortTag: '48 Players · Full Map',
    accentGradient: 'from-amber-500/80 via-orange-600/60 to-zinc-950',
    artVariant: 'battle',
    badgeLabel: 'FREE FIRE INDIA',
  },
  {
    id: 'cat-ff-survival',
    slug: 'ff-survival',
    title: 'FF SURVIVAL',
    shortTag: 'Last Man Standing',
    accentGradient: 'from-cyan-500/80 via-blue-700/60 to-zinc-950',
    artVariant: 'yellow',
    badgeLabel: 'FREE FIRE INDIA',
  },
  {
    id: 'cat-loss-heal-lw',
    slug: 'loss-heal-lw',
    title: 'LOSS/HEAL LW',
    shortTag: 'Lone Wolf Special',
    accentGradient: 'from-rose-600/80 via-red-700/60 to-zinc-950',
    artVariant: 'promo',
    badgeLabel: 'FREE FIRE INDIA',
  },
  {
    id: 'cat-cs-lw-1v1',
    slug: 'cs-lw-1v1',
    title: 'CS/LW 1V1',
    shortTag: '1v1 Custom Room',
    accentGradient: 'from-zinc-600/80 via-neutral-800/60 to-black',
    artVariant: 'headshot',
    badgeLabel: 'FREE FIRE INDIA',
  },
  {
    id: 'cat-cs-lw-2v2',
    slug: 'cs-lw-2v2',
    title: 'CS/LW 2V2',
    shortTag: 'Duo Clash Squad',
    accentGradient: 'from-sky-500/80 via-indigo-800/60 to-zinc-950',
    artVariant: 'headshot',
    badgeLabel: 'FREE FIRE INDIA',
  },
  {
    id: 'cat-10-only',
    slug: '10-only',
    title: '₹10 ONLY',
    shortTag: 'Quick ₹10 Entry',
    accentGradient: 'from-emerald-500/80 via-teal-800/60 to-zinc-950',
    artVariant: 'yellow',
    badgeLabel: 'FREE FIRE INDIA',
  },
  {
    id: 'cat-only-head-1v1',
    slug: 'only-head-1v1',
    title: 'ONLY HEAD 1V1',
    shortTag: 'Headshot Only Mode',
    accentGradient: 'from-blue-600/80 via-violet-800/60 to-zinc-950',
    artVariant: 'headshot',
    badgeLabel: 'FREE FIRE INDIA',
  },
  {
    id: 'cat-only-head-2v2',
    slug: 'only-head-2v2',
    title: 'ONLY HEAD 2V2',
    shortTag: '2v2 Headshot Rules',
    accentGradient: 'from-red-600/80 via-rose-900/60 to-zinc-950',
    artVariant: 'promo',
    badgeLabel: 'FREE FIRE INDIA',
  },
  {
    id: 'cat-low-mix-2v2',
    slug: 'low-mix-2v2',
    title: 'LOW MIX 2V2',
    shortTag: '2v2 Balanced Guns',
    accentGradient: 'from-amber-400/80 via-yellow-700/60 to-zinc-950',
    artVariant: 'battle',
    badgeLabel: 'FREE FIRE INDIA',
  },
  {
    id: 'cat-gun-pro',
    slug: 'gun-pro',
    title: 'GUN PRO',
    shortTag: 'Weapon Mastery',
    accentGradient: 'from-indigo-500/80 via-blue-900/60 to-zinc-950',
    artVariant: 'headshot',
    badgeLabel: 'FREE FIRE INDIA',
  },
  {
    id: 'cat-cs-4v4',
    slug: 'cs-4v4',
    title: 'CS 4V4',
    shortTag: 'Squad 4v4 Battle',
    accentGradient: 'from-orange-500/80 via-red-800/60 to-zinc-950',
    artVariant: 'promo',
    badgeLabel: 'FREE FIRE INDIA',
  },
  {
    id: 'cat-free-match',
    slug: 'free-match',
    title: 'FREE MATCH',
    shortTag: '₹0 Entry · Win Coins',
    accentGradient: 'from-sky-400/80 via-cyan-800/60 to-zinc-950',
    artVariant: 'battle',
    badgeLabel: 'FREE FIRE INDIA',
  },
  {
    id: 'cat-giveaway-sc',
    slug: 'giveaway-x-sc',
    title: 'GIVEAWAY X SC',
    shortTag: 'Mega Prize Pool',
    accentGradient: 'from-purple-500/80 via-fuchsia-900/60 to-zinc-950',
    artVariant: 'yellow',
    badgeLabel: 'FREE FIRE INDIA',
  },
  {
    id: 'cat-pvt-contest',
    slug: 'pvt-contest',
    title: 'PVT CONTEST',
    shortTag: 'Private 1v1 / 2v2 / 4v4',
    accentGradient: 'from-emerald-600/80 via-zinc-800/60 to-black',
    artVariant: 'headshot',
    badgeLabel: 'PRIVATE ROOM',
    isPrivateContest: true,
  },
];

// Admin & legacy session store
const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const USER_SESSION_TTL_MS = 365 * 24 * 60 * 60 * 1000;

class PersistentSessionMap extends Map<string, ActiveSession> {
  constructor() {
    super();
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(SESSIONS_FILE)) return;
      const raw = fs.readFileSync(SESSIONS_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      const cutoff = Date.now() - SESSION_MAX_AGE_MS;
      for (const entry of parsed) {
        if (
          Array.isArray(entry) &&
          entry.length === 2 &&
          typeof entry[0] === 'string' &&
          entry[1] &&
          typeof entry[1] === 'object' &&
          typeof entry[1].createdAt === 'number' &&
          entry[1].createdAt >= cutoff
        ) {
          super.set(entry[0], entry[1] as ActiveSession);
        }
      }
    } catch {
      // Ignore corrupt session cache
    }
  }

  private persist(): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmpFile = `${SESSIONS_FILE}.${process.pid}.tmp`;
      fs.writeFileSync(tmpFile, JSON.stringify(Array.from(this.entries())), 'utf-8');
      fs.renameSync(tmpFile, SESSIONS_FILE);
    } catch {
      // Ignore write failure
    }
  }

  override set(key: string, value: ActiveSession): this {
    super.set(key, value);
    this.persist();
    return this;
  }

  override delete(key: string): boolean {
    const removed = super.delete(key);
    if (removed) this.persist();
    return removed;
  }
}

const sessions = new PersistentSessionMap();
const revokedTokens = new Set<string>();
const RUNTIME_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getAdminSigningSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  return configured || RUNTIME_SESSION_SECRET;
}

function createSignedAdminToken(payload: Omit<ActiveSession, 'token'>): string {
  const body = {
    ...payload,
    exp: payload.createdAt + SESSION_MAX_AGE_MS,
  };
  const encoded = Buffer.from(JSON.stringify(body), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getAdminSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `sb1.${encoded}.${sig}`;
}

function verifySignedAdminToken(token: string): ActiveSession | null {
  if (!token.startsWith('sb1.') || revokedTokens.has(token)) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, encoded, sig] = parts;
  if (!encoded || !sig) return null;

  try {
    const expectedSig = crypto
      .createHmac('sha256', getAdminSigningSecret())
      .update(encoded)
      .digest('base64url');

    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }

    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as ActiveSession & {
      exp?: number;
    };
    if (
      !parsed ||
      typeof parsed.userId !== 'string' ||
      typeof parsed.email !== 'string' ||
      (parsed.role !== 'admin' && parsed.role !== 'player') ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return null;
    }

    return {
      token,
      userId: parsed.userId,
      uid: parsed.uid,
      name: parsed.name,
      email: parsed.email,
      role: parsed.role,
      createdAt: parsed.createdAt || Date.now(),
    };
  } catch {
    return null;
  }
}

function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const usedSalt = salt || crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(password, usedSalt, 64).toString('hex');
  return { hash: derivedKey, salt: usedSalt };
}

function verifyPassword(password: string, expectedHash: string, salt: string): boolean {
  if (!expectedHash || !salt) return false;
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function verifyPlainSecret(input: string, secret: string): boolean {
  const a = Buffer.from(input);
  const b = Buffer.from(secret);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function isSafeHttpUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isSafeImageSource(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 4 * 1024 * 1024) return false;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return true;
  }
  return isSafeHttpUrl(trimmed);
}

function computeTotalBalance(user: StoredUser): number {
  return Number(
    ((user.depositedBalance || 0) + (user.winningBalance || 0) + (user.bonusBalance || 0)).toFixed(2)
  );
}

function syncUserBalances(user: StoredUser): void {
  user.depositedBalance = Math.max(0, Number(user.depositedBalance) || 0);
  user.winningBalance = Math.max(0, Number(user.winningBalance) || 0);
  user.bonusBalance = Math.max(0, Number(user.bonusBalance) || 0);
  user.balance = computeTotalBalance(user);
  user.coins = Math.round(user.balance);
}

function parseDateOfBirth(
  raw: unknown
): { ok: true; isoDate: string; age: number } | { ok: false; error: string } {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { ok: false, error: 'Date of Birth is required (YYYY-MM-DD).' };
  }
  const trimmed = raw.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) {
    return { ok: false, error: 'Please enter a valid Date of Birth in YYYY-MM-DD format.' };
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() + 1 !== month ||
    parsed.getUTCDate() !== day
  ) {
    return { ok: false, error: 'Please enter a valid calendar Date of Birth.' };
  }
  const now = new Date();
  const nowY = now.getUTCFullYear();
  const nowM = now.getUTCMonth() + 1;
  const nowD = now.getUTCDate();
  if (year > nowY || (year === nowY && (month > nowM || (month === nowM && day > nowD)))) {
    return { ok: false, error: 'Date of Birth cannot be in the future.' };
  }
  let age = nowY - year;
  if (nowM < month || (nowM === month && nowD < day)) {
    age -= 1;
  }
  if (age < 0 || age > 120) {
    return { ok: false, error: 'Please enter a valid Date of Birth.' };
  }
  return { ok: true, isoDate: trimmed, age };
}

function getConfiguredMinAge(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const n = Math.floor(Number(raw));
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.min(100, n);
}

function getTournamentRequiredAge(db: DatabaseSchema, match?: UnifiedMatch): number | null {
  const globalAge = getConfiguredMinAge(db.appSettings?.minAgeRequirement) ?? 0;
  const matchAge = getConfiguredMinAge(match?.minAge) ?? 0;
  const effective = Math.max(globalAge, matchAge);
  return effective > 0 ? effective : null;
}

function getPaymentRequiredAge(db: DatabaseSchema): number | null {
  const globalAge = getConfiguredMinAge(db.appSettings?.minAgeRequirement) ?? 0;
  const payAge = getConfiguredMinAge(db.appSettings?.paymentMinAge) ?? 0;
  const effective = Math.max(globalAge, payAge);
  return effective > 0 ? effective : null;
}

function recordUserConsent(
  db: DatabaseSchema,
  user: StoredUser,
  options: {
    registrationMethod: ConsentRecord['registrationMethod'];
    marketingConsent: boolean;
    userAgent?: string;
    nowIso?: string;
  }
): ConsentRecord {
  const nowIso = options.nowIso || new Date().toISOString();
  const termsVersion = (db.appSettings?.termsVersion || '1.0').trim() || '1.0';
  const privacyVersion = (db.appSettings?.privacyVersion || '1.0').trim() || '1.0';
  const marketing = Boolean(options.marketingConsent);

  const record: ConsentRecord = {
    id: `cons-${crypto.randomUUID().slice(0, 10)}`,
    userId: user.id,
    registrationMethod: options.registrationMethod,
    acceptedTerms: true,
    termsVersion,
    acceptedPrivacy: true,
    privacyVersion,
    acceptedAt: nowIso,
    marketingConsent: marketing,
    marketingConsentAt: marketing ? nowIso : undefined,
    optionalPermissions: {
      marketingUpdates: marketing,
    },
    userAgent: options.userAgent ? options.userAgent.slice(0, 200) : undefined,
  };

  if (!Array.isArray(db.consentRecords)) db.consentRecords = [];
  db.consentRecords.unshift(record);

  user.termsVersionAccepted = termsVersion;
  user.privacyVersionAccepted = privacyVersion;
  user.legalAcceptedAt = nowIso;
  user.marketingConsent = marketing;
  user.marketingConsentAt = marketing ? nowIso : undefined;
  user.optionalPermissions = { marketingUpdates: marketing };
  return record;
}

function createInitialSeedData(): DatabaseSchema {
  return {
    adminAccount: null,
    adminAccounts: [],
    users: [],
    sessions: [],
    sessionSecret: crypto.randomBytes(32).toString('hex'),
    categories: DEFAULT_CATEGORIES,
    matches: [],
    transactions: [],
    deposits: [],
    withdrawals: [],
    leaderboard: [],
    matchStats: [],
    feedbacks: [],
    recentWithdrawals: [],
    announcements: [],
    banners: [],
    notifications: [],
    promoSubmissions: [],
    tickets: [],
    auditLogs: [],
    consentRecords: [],
    appSettings: { ...DEFAULT_APP_SETTINGS },
    paymentSettings: { ...DEFAULT_PAYMENT_SETTINGS },
  };
}

function nextPlayerUid(users: StoredUser[]): string {
  const maxNum = users.reduce((max, u) => {
    const n = Number(String(u.playerUid || '').replace(/\D/g, '')) || 0;
    return Math.max(max, n);
  }, 104820);
  return `SB-${maxNum + 1}`;
}

function parseMatchCode(m: UnifiedMatch, index: number): string {
  if (m.code && String(m.code).trim()) return String(m.code).trim();
  const titleNum = m.title?.match(/#(\d{3,})/)?.[1];
  if (titleNum) return `#${titleNum}`;
  return `#${405 + index}`;
}

function mapUnifiedStatusToAdmin(status: UnifiedMatch['status']): MatchStatus {
  if (status === 'ONGOING') return 'active';
  if (status === 'RESULTS') return 'completed';
  if (status === 'CANCELLED') return 'cancelled';
  return 'upcoming';
}

function mapAdminStatusToUnified(status: string): UnifiedMatch['status'] {
  const low = status.toLowerCase();
  if (low === 'active' || low === 'ongoing') return 'ONGOING';
  if (low === 'completed' || low === 'results') return 'RESULTS';
  if (low === 'cancelled') return 'CANCELLED';
  return 'UPCOMING';
}

function mapTeamTypeToFormat(teamType: UnifiedMatch['teamType']): MatchFormat {
  if (teamType === 'Solo' || teamType === '1v1') return 'Solo';
  if (teamType === 'Duo' || teamType === '2v2') return 'Duo';
  return 'Squad';
}

function parseMatchIso(m: UnifiedMatch): string {
  if (m.startsAt) {
    const d = new Date(m.startsAt);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  const combined =
    m.dateLabel && m.timeLabel ? `${m.dateLabel} · ${m.timeLabel}` : m.startTime || '';
  const dmy = combined.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})\s*[·•-]?\s*(\d{1,2}):(\d{2})\s*(am|pm)$/i);
  if (dmy) {
    const [, dd, mm, yyyy, hhRaw, minStr, ampm] = dmy;
    let hh = Number(hhRaw);
    if (ampm.toLowerCase() === 'pm' && hh < 12) hh += 12;
    if (ampm.toLowerCase() === 'am' && hh === 12) hh = 0;
    const iso = `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}T${String(hh).padStart(2, '0')}:${minStr}:00+05:30`;
    const ms = new Date(iso).getTime();
    if (!Number.isNaN(ms)) return new Date(ms).toISOString();
  }
  return new Date().toISOString();
}

function formatStartTimeLabel(isoString: string): { startTime: string; dateLabel: string; timeLabel: string } {
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) {
    return { startTime: 'Open Now', dateLabel: '', timeLabel: '' };
  }
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yyyy = dt.getFullYear();
  const dateLabel = `${dd}/${mm}/${yyyy}`;
  const timeLabel = dt
    .toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
    .toLowerCase();
  return { startTime: `${dateLabel} · ${timeLabel}`, dateLabel, timeLabel };
}

function computeUserTotalKills(db: DatabaseSchema, user: StoredUser): number {
  let maxResultKills = 0;
  for (const match of db.matches) {
    const joined = (match.joinedUsers || []).find((j) => j.userId === user.id);
    if (joined && typeof joined.kills === 'number') {
      maxResultKills += joined.kills;
    } else if (Array.isArray(match.results)) {
      const aliases = new Set(
        [user.username, user.savedGameName, joined?.inGameName]
          .filter(Boolean)
          .map((s) => String(s).trim().toLowerCase())
      );
      const row = match.results.find((r) => aliases.has(r.playerName.trim().toLowerCase()));
      if (row) maxResultKills += Number(row.kills) || 0;
    }
  }
  return Math.max(Number(user.totalKilled) || 0, maxResultKills);
}

function computeUserWinRate(db: DatabaseSchema, user: StoredUser): number {
  const userStats = db.matchStats.filter((s) => s.userId === user.id);
  const wonFromStats = userStats.filter((s) => Number(s.won) > 0).length;
  let wonFromResults = 0;
  let participatedInResults = 0;
  for (const match of db.matches) {
    if (match.status !== 'RESULTS' || !Array.isArray(match.results) || match.results.length === 0) {
      continue;
    }
    const joinedEntry = (match.joinedUsers || []).find((j) => j.userId === user.id);
    if (!joinedEntry) continue;
    participatedInResults += 1;
    const aliases = new Set(
      [joinedEntry.inGameName, user.username, user.savedGameName]
        .filter(Boolean)
        .map((s) => String(s).trim().toLowerCase())
    );
    const matchedRow = match.results.find((r) => aliases.has(r.playerName.trim().toLowerCase()));
    if (matchedRow && matchedRow.winning > 0) {
      wonFromResults += 1;
    }
  }
  const totalWon = Math.max(wonFromStats, wonFromResults, Number(user.matchesWon) || 0);
  const totalPlayed = Math.max(userStats.length, user.matchesPlayed || 0, participatedInResults);
  if (totalPlayed <= 0) return 0;
  return Math.min(100, Math.round((totalWon / totalPlayed) * 100));
}

function syncLeaderboardWithUsers(db: DatabaseSchema, forceUpdate = false): void {
  if (!Array.isArray(db.leaderboard)) db.leaderboard = [];
  for (const u of db.users) {
    if (u.role === 'admin' || u.status === 'Banned') continue;
    const hasPlayed = (u.matchesPlayed || 0) > 0 || (u.amountWon || 0) > 0 || (u.totalKilled || 0) > 0;
    if (!hasPlayed && !forceUpdate) continue;
    if (!hasPlayed) continue;

    const totalKills = computeUserTotalKills(db, u);
    const winnings = Math.round(u.amountWon || 0);

    const existing = db.leaderboard.find(
      (e) =>
        e.username.toLowerCase() === u.username.toLowerCase() ||
        (e.playerUid && u.playerUid && e.playerUid === u.playerUid)
    );
    if (existing) {
      existing.matches = Math.max(existing.matches, u.matchesPlayed || 0);
      existing.kills = Math.max(existing.kills, totalKills);
      existing.winnings = Math.max(existing.winnings, winnings);
      existing.playerUid = u.playerUid;
      existing.gameId = u.savedGameName || existing.gameId || u.username;
      existing.avatarUrl = u.avatarUrl || existing.avatarUrl;
    } else {
      db.leaderboard.push({
        rank: db.leaderboard.length + 1,
        username: u.username,
        playerUid: u.playerUid,
        gameId: u.savedGameName || u.username,
        matches: u.matchesPlayed || 0,
        kills: totalKills,
        winnings,
        avatarUrl: u.avatarUrl,
      });
    }
  }
  db.leaderboard.sort(
    (a, b) => b.winnings - a.winnings || b.kills - a.kills || b.matches - a.matches
  );
  db.leaderboard = db.leaderboard.map((entry, idx) => ({ ...entry, rank: idx + 1 }));
}

function mergeLegacyDatabase(db: DatabaseSchema): boolean {
  let modified = false;
  if (!fs.existsSync(LEGACY_DB_FILE)) return false;

  try {
    const raw = fs.readFileSync(LEGACY_DB_FILE, 'utf-8');
    const legacy = JSON.parse(raw) as Partial<{
      adminAccount: StoredAdmin | null;
      adminAccounts: StoredAdmin[];
      players: Array<{
        id: string;
        uid: string;
        name: string;
        email: string;
        gameId: string;
        gameName?: string;
        gameUid?: string;
        passwordHash: string;
        salt: string;
        walletBalance: number;
        winningBalance?: number;
        totalWinnings: number;
        matchesPlayed: number;
        matchesWon: number;
        totalKills: number;
        status: 'active' | 'blocked';
        createdAt: string;
        lastActiveAt: string;
      }>;
      matches: Array<{
        id: string;
        code: string;
        title: string;
        game: string;
        map: string;
        format: MatchFormat;
        entryFee: number;
        prizePool: number;
        perKillPrize: number;
        maxPlayers: number;
        scheduledAt: string;
        status: MatchStatus;
        roomId: string;
        roomPassword: string;
        winnerUid?: string;
        winnerName?: string;
        refunded?: boolean;
        publishedToUserPanel?: boolean;
        publishedAt?: string;
        categoryId?: string;
        rank1Prize?: number;
        rank2Prize?: number;
        rank3Prize?: number;
        bannerUrl?: string;
        participants: Array<{
          playerId: string;
          uid: string;
          playerName: string;
          gameId: string;
          joinedAt: string;
          kills: number;
          rank: number | null;
          prizeWon: number;
          resultUpdated?: boolean;
        }>;
      }>;
      deposits: Array<{
        id: string;
        code: string;
        playerId: string;
        playerUid: string;
        playerName: string;
        amount: number;
        coinAmount?: number;
        coinsCredited?: number;
        method: string;
        utrRef: string;
        screenshotDataUrl?: string;
        status: DepositStatus;
        requestedAt: string;
        processedAt?: string;
        creditedAt?: string;
        adminNote?: string;
        rejectionReason?: string;
      }>;
      withdrawals: Array<{
        id: string;
        code: string;
        playerId: string;
        playerUid: string;
        playerName: string;
        playerEmail: string;
        amount: number;
        method: 'UPI' | 'Bank Transfer';
        destination: string;
        status: WithdrawalStatus;
        requestedAt: string;
        processedAt?: string;
        adminNote?: string;
      }>;
      paymentSettings: PaymentSettings;
      appSettings: AppControlSettings;
      banners: BannerItem[];
      announcements: AnnouncementItem[];
      notifications: AppNotification[];
      promoSubmissions: PromoSubmission[];
      tickets: SupportTicket[];
      feedbacks: FeedbackEntry[];
    }>;

    // 1. Merge admin accounts
    const legacyAdmins = Array.isArray(legacy.adminAccounts)
      ? legacy.adminAccounts
      : legacy.adminAccount
      ? [legacy.adminAccount]
      : [];
    if (!Array.isArray(db.adminAccounts)) db.adminAccounts = [];
    for (const adm of legacyAdmins) {
      if (
        adm &&
        adm.email &&
        !db.adminAccounts.some((a) => a.id === adm.id || a.email.toLowerCase() === adm.email.toLowerCase())
      ) {
        db.adminAccounts.push(adm);
        modified = true;
      }
    }
    if (!db.adminAccount && db.adminAccounts.length > 0) {
      db.adminAccount = db.adminAccounts[0];
      modified = true;
    }

    // 2. Merge paymentSettings if missing
    if (!db.paymentSettings && legacy.paymentSettings) {
      db.paymentSettings = {
        ...DEFAULT_PAYMENT_SETTINGS,
        ...legacy.paymentSettings,
        upiId: db.appSettings?.merchantUpiId || legacy.paymentSettings.upiId,
        merchantName: db.appSettings?.upiLabel || legacy.paymentSettings.merchantName,
        minAddCoins: db.appSettings?.minAddCoins ?? legacy.paymentSettings.minAddCoins ?? 10,
        maxAddCoins: db.appSettings?.maxAddCoins ?? legacy.paymentSettings.maxAddCoins ?? 10000,
        coinsPerRupee: db.appSettings?.coinsPerRupee ?? legacy.paymentSettings.coinsPerRupee ?? 1,
      };
      modified = true;
    }

    // 3. Merge any legacy players into db.users
    if (Array.isArray(legacy.players)) {
      for (const lp of legacy.players) {
        const exists = db.users.some(
          (u) =>
            u.id === lp.id ||
            (lp.email && u.email && u.email.toLowerCase() === lp.email.toLowerCase()) ||
            (lp.uid && u.playerUid === lp.uid)
        );
        if (!exists) {
          const parts = (lp.name || 'Player').trim().split(/\s+/);
          const depBal = Math.max(0, Number(lp.walletBalance) || 0);
          const winBal = Math.max(0, Number(lp.winningBalance) || 0);
          const user: StoredUser = {
            id: lp.id,
            playerUid: lp.uid || nextPlayerUid(db.users),
            role: 'player',
            status: lp.status === 'blocked' ? 'Banned' : 'Active',
            firstName: parts[0] || 'Player',
            lastName: parts.slice(1).join(' '),
            username: lp.gameId || lp.email.split('@')[0],
            countryCode: '+91',
            mobile: '',
            email: lp.email,
            referralCode: '',
            myReferralCode: `SC${(lp.gameId || 'USR').slice(0, 3).toUpperCase()}${Math.floor(100 + Math.random() * 899)}`,
            rankTitle: 'Contender',
            level: 1,
            balance: depBal + winBal,
            depositedBalance: depBal,
            winningBalance: winBal,
            bonusBalance: 0,
            coins: Math.round(depBal + winBal),
            payoutsCount: 0,
            totalWithdrawals: 0,
            matchesPlayed: lp.matchesPlayed || 0,
            matchesWon: lp.matchesWon || 0,
            totalKilled: lp.totalKills || 0,
            amountWon: lp.totalWinnings || 0,
            winRate: 0,
            darkMode: false,
            language: 'en',
            savedGameName: lp.gameName || lp.gameId,
            savedGameUid: lp.gameUid,
            referredCount: 0,
            referralEarnings: 0,
            passwordHash: lp.passwordHash,
            passwordSalt: lp.salt,
            createdAt: lp.createdAt,
            lastActiveAt: lp.lastActiveAt,
          };
          db.users.push(user);
          modified = true;
        }
      }
    }

    // 4. Merge any legacy matches
    if (Array.isArray(legacy.matches)) {
      for (const lm of legacy.matches) {
        if (!db.matches.some((m) => m.id === lm.id)) {
          const labels = formatStartTimeLabel(lm.scheduledAt);
          db.matches.push({
            id: lm.id,
            code: lm.code,
            categoryId: lm.categoryId || 'cat-battle-royale',
            title: lm.title,
            mode: lm.game || 'Har Players Ki Choice',
            game: lm.game,
            map: lm.map || 'Bermuda',
            teamType: lm.format || 'Squad',
            entryFee: lm.entryFee || 0,
            prizePool: lm.prizePool || 0,
            perKill: lm.perKillPrize || 0,
            maxSlots: lm.maxPlayers || 48,
            filledSlots: lm.participants.length,
            startTime: labels.startTime,
            dateLabel: labels.dateLabel,
            timeLabel: labels.timeLabel,
            startsAt: lm.scheduledAt,
            status: mapAdminStatusToUnified(lm.status),
            roomId: lm.roomId,
            roomPassword: lm.roomPassword,
            winnerUsername: lm.winnerName,
            winnerUid: lm.winnerUid,
            refunded: lm.refunded,
            publishedToUserPanel: lm.publishedToUserPanel,
            publishedAt: lm.publishedAt,
            rank1Prize: lm.rank1Prize,
            rank2Prize: lm.rank2Prize,
            rank3Prize: lm.rank3Prize,
            bannerUrl: lm.bannerUrl,
            joinedUsers: (lm.participants || []).map((pt) => ({
              userId: pt.playerId,
              username: pt.playerName,
              inGameName: pt.gameId,
              uid: pt.uid,
              joinedAt: pt.joinedAt,
              kills: pt.kills,
              rank: pt.rank,
              prizeWon: pt.prizeWon,
              resultUpdated: pt.resultUpdated,
            })),
          });
          modified = true;
        }
      }
    }

    // 5. Merge deposits, withdrawals, tickets, promos, banners, announcements, notifications, feedbacks
    if (Array.isArray(legacy.deposits)) {
      for (const ld of legacy.deposits) {
        if (!db.deposits.some((d) => d.id === ld.id)) {
          db.deposits.push({
            id: ld.id,
            code: ld.code,
            userId: ld.playerId,
            playerUid: ld.playerUid,
            username: ld.playerName,
            amount: ld.amount,
            coinAmount: ld.coinAmount,
            coins: ld.coinAmount || ld.amount,
            coinsCredited: ld.coinsCredited,
            utr: ld.utrRef,
            method: ld.method,
            screenshotUrl: ld.screenshotDataUrl,
            status: ld.status === 'SUCCESS' ? 'Approved' : ld.status === 'REJECTED' ? 'Rejected' : 'Pending',
            createdAt: ld.requestedAt,
            processedAt: ld.processedAt,
            creditedAt: ld.creditedAt,
            adminNote: ld.adminNote,
            rejectionReason: ld.rejectionReason,
          });
          modified = true;
        }
      }
    }
    if (Array.isArray(legacy.withdrawals)) {
      for (const lw of legacy.withdrawals) {
        if (!db.withdrawals.some((w) => w.id === lw.id)) {
          db.withdrawals.push({
            id: lw.id,
            code: lw.code,
            userId: lw.playerId,
            playerUid: lw.playerUid,
            username: lw.playerName,
            amount: lw.amount,
            method: lw.method === 'Bank Transfer' ? 'BANK' : 'UPI',
            upiId: lw.method === 'UPI' ? lw.destination : undefined,
            destination: lw.destination,
            status: lw.status === 'approved' ? 'Approved' : lw.status === 'rejected' ? 'Rejected' : 'Pending',
            refunded: lw.status === 'rejected',
            createdAt: lw.requestedAt,
            processedAt: lw.processedAt,
            adminNote: lw.adminNote,
          });
          modified = true;
        }
      }
    }
    for (const [key, list] of [
      ['banners', legacy.banners],
      ['announcements', legacy.announcements],
      ['notifications', legacy.notifications],
      ['promoSubmissions', legacy.promoSubmissions],
      ['tickets', legacy.tickets],
      ['feedbacks', legacy.feedbacks],
    ] as const) {
      if (Array.isArray(list)) {
        const target = db[key] as Array<{ id: string }>;
        for (const item of list) {
          if (item && !target.some((t) => t.id === item.id)) {
            target.push(item as never);
            modified = true;
          }
        }
      }
    }
  } catch {
    // Do not fail load if legacy DB is missing or unreadable
  }
  return modified;
}

function loadDb(): DatabaseSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const seed = createInitialSeedData();
  if (!fs.existsSync(DB_FILE)) {
    mergeLegacyDatabase(seed);
    saveDb(seed);
    return seed;
  }

  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const db = JSON.parse(raw) as DatabaseSchema;
    let dirty = false;

    if (!Array.isArray(db.users)) {
      db.users = [];
      dirty = true;
    }
    if (!Array.isArray(db.adminAccounts)) {
      db.adminAccounts = db.adminAccount ? [db.adminAccount] : [];
      dirty = true;
    }
    if (!db.adminAccount && db.adminAccounts.length > 0) {
      db.adminAccount = db.adminAccounts[0];
      dirty = true;
    }
    if (!Array.isArray(db.sessions)) {
      db.sessions = [];
      dirty = true;
    }
    if (!db.sessionSecret) {
      db.sessionSecret = crypto.randomBytes(32).toString('hex');
      dirty = true;
    }
    if (!Array.isArray(db.categories)) {
      db.categories = DEFAULT_CATEGORIES;
      dirty = true;
    }
    if (!Array.isArray(db.matches)) {
      db.matches = [];
      dirty = true;
    }
    if (!Array.isArray(db.transactions)) db.transactions = [];
    if (!Array.isArray(db.deposits)) db.deposits = [];
    if (!Array.isArray(db.withdrawals)) db.withdrawals = [];
    if (!Array.isArray(db.leaderboard)) {
      db.leaderboard = [];
    } else {
      for (const entry of db.leaderboard as Array<LeaderboardEntry & { tier?: unknown }>) {
        if ('tier' in entry) {
          delete entry.tier;
          dirty = true;
        }
      }
    }
    if (!Array.isArray(db.matchStats)) db.matchStats = [];
    if (!Array.isArray(db.feedbacks)) db.feedbacks = [];
    if (!Array.isArray(db.recentWithdrawals)) db.recentWithdrawals = [];
    if (!Array.isArray(db.announcements)) db.announcements = [];
    if (!Array.isArray(db.banners)) db.banners = [];
    if (!Array.isArray(db.notifications)) db.notifications = [];
    if (!Array.isArray(db.promoSubmissions)) db.promoSubmissions = [];
    if (!Array.isArray(db.tickets)) db.tickets = [];
    if (!Array.isArray(db.auditLogs)) {
      db.auditLogs = [];
      dirty = true;
    }
    if (!Array.isArray(db.consentRecords)) {
      db.consentRecords = [];
      dirty = true;
    }

    db.appSettings = {
      ...DEFAULT_APP_SETTINGS,
      ...(db.appSettings || {}),
    };
    if (!db.paymentSettings) {
      db.paymentSettings = {
        ...DEFAULT_PAYMENT_SETTINGS,
        upiId: db.appSettings.merchantUpiId || DEFAULT_PAYMENT_SETTINGS.upiId,
        merchantName: db.appSettings.upiLabel || DEFAULT_PAYMENT_SETTINGS.merchantName,
        qrImageDataUrl: db.appSettings.customQrUrl || undefined,
        paymentInstructions: db.appSettings.upiInstructions || DEFAULT_PAYMENT_SETTINGS.paymentInstructions,
        supportContact: db.appSettings.supportEmail || DEFAULT_PAYMENT_SETTINGS.supportContact,
        minAddCoins: db.appSettings.minAddCoins ?? 10,
        maxAddCoins: db.appSettings.maxAddCoins ?? 10000,
        coinsPerRupee: db.appSettings.coinsPerRupee ?? 1,
      };
      dirty = true;
    }

    if (mergeLegacyDatabase(db)) {
      dirty = true;
    }

    // Ensure every user has playerUid, consistent balances, and guest marker
    for (const u of db.users) {
      if (!u.playerUid) {
        u.playerUid = nextPlayerUid(db.users);
        dirty = true;
      }
      if (u.isGuest === undefined && u.id.startsWith('user-temp-')) {
        u.isGuest = true;
        dirty = true;
      }
      syncUserBalances(u);
    }

    if (dirty) {
      saveDb(db);
    }
    return db;
  } catch {
    mergeLegacyDatabase(seed);
    saveDb(seed);
    return seed;
  }
}

function saveDb(db: DatabaseSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

// ============================================================================
// DTO CONVERTERS (Admin Panel <-> User Panel Parity)
// ============================================================================

function toAdminPlayer(db: DatabaseSchema, u: StoredUser) {
  const fullName = `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.username;
  return {
    id: u.id,
    uid: u.playerUid || u.id,
    name: fullName,
    firstName: u.firstName,
    lastName: u.lastName,
    username: u.username,
    email: u.email || '',
    mobile: u.mobile || '',
    countryCode: u.countryCode || '+91',
    gameId: u.savedGameName || u.username,
    gameName: u.savedGameName || u.username,
    gameUid: u.savedGameUid || u.playerUid || u.id,
    role: 'player' as const,
    walletBalance: Number(((u.depositedBalance || 0) + (u.bonusBalance || 0)).toFixed(2)),
    depositedBalance: Number((u.depositedBalance || 0).toFixed(2)),
    winningBalance: Number((u.winningBalance || 0).toFixed(2)),
    bonusBalance: Number((u.bonusBalance || 0).toFixed(2)),
    totalWinnings: Number((u.amountWon || 0).toFixed(2)),
    matchesPlayed: u.matchesPlayed || 0,
    matchesWon: u.matchesWon || 0,
    totalKills: computeUserTotalKills(db, u),
    winRate: computeUserWinRate(db, u),
    status: (u.status === 'Banned' ? 'blocked' : 'active') as PlayerStatus,
    isGuest: Boolean(u.isGuest || u.id.startsWith('user-temp-')),
    restricted: Boolean(u.restricted),
    restrictionReason: u.restrictionReason || '',
    referralCode: u.referralCode || '',
    myReferralCode: u.myReferralCode || '',
    referredCount: u.referredCount || 0,
    referralEarnings: u.referralEarnings || 0,
    rankTitle: u.rankTitle || 'Contender',
    level: u.level || 1,
    dateOfBirth: u.dateOfBirth || '',
    termsVersionAccepted: u.termsVersionAccepted || '',
    privacyVersionAccepted: u.privacyVersionAccepted || '',
    legalAcceptedAt: u.legalAcceptedAt || '',
    marketingConsent: Boolean(u.marketingConsent),
    createdAt: u.createdAt || new Date().toISOString(),
    lastActiveAt: u.lastActiveAt || u.createdAt || new Date().toISOString(),
  };
}

function sanitizeUserForUserPanel(db: DatabaseSchema, user: StoredUser) {
  const userStatCount = db.matchStats.filter((s) => s.userId === user.id).length;
  if (userStatCount > (user.matchesPlayed || 0)) {
    user.matchesPlayed = userStatCount;
  }
  user.totalKilled = computeUserTotalKills(db, user);
  user.winRate = computeUserWinRate(db, user);
  syncUserBalances(user);
  const {
    passwordHash: _ph,
    passwordSalt: _ps,
    isDemoAccount: _demo,
    ...safe
  } = user;
  return safe;
}

function toAdminMatch(db: DatabaseSchema, m: UnifiedMatch, index = 0) {
  const participants = (m.joinedUsers || []).map((ju) => {
    const u = db.users.find((usr) => usr.id === ju.userId);
    const resultRow =
      Array.isArray(m.results) && ju.rank === undefined
        ? m.results.find(
            (r) =>
              r.playerName.trim().toLowerCase() === (ju.inGameName || '').trim().toLowerCase() ||
              r.playerName.trim().toLowerCase() === (ju.username || '').trim().toLowerCase()
          )
        : undefined;
    return {
      playerId: ju.userId,
      uid: u?.playerUid || ju.uid || ju.userId,
      playerName: u ? `${u.firstName} ${u.lastName}`.trim() || u.username : ju.username,
      gameId: ju.inGameName || ju.username,
      position: ju.position,
      joinedAt: ju.joinedAt,
      kills: ju.kills ?? resultRow?.kills ?? 0,
      rank: ju.rank !== undefined ? ju.rank : resultRow ? resultRow.rank : null,
      prizeWon: ju.prizeWon ?? resultRow?.winning ?? 0,
      resultUpdated: Boolean(ju.resultUpdated || resultRow),
    };
  });

  const winnerUser = m.winnerUsername
    ? db.users.find(
        (u) =>
          u.username.toLowerCase() === m.winnerUsername!.toLowerCase() ||
          (u.savedGameName && u.savedGameName.toLowerCase() === m.winnerUsername!.toLowerCase())
      )
    : undefined;

  const cat = (db.categories || []).find((c) => c.id === m.categoryId);
  const customRule = (m.gameRule || '').trim();
  const categoryRule = (cat?.gameRule || '').trim();
  const resolvedRule = customRule || categoryRule || '';

  return {
    id: m.id,
    code: parseMatchCode(m, index),
    title: m.title,
    game: m.game || m.mode || 'Free Fire MAX',
    mode: m.mode,
    map: m.map,
    format: mapTeamTypeToFormat(m.teamType),
    entryFee: m.entryFee,
    prizePool: m.prizePool,
    perKillPrize: m.perKill,
    maxPlayers: m.maxSlots,
    filledSlots: Math.max(m.filledSlots || 0, participants.length),
    scheduledAt: parseMatchIso(m),
    startTime: m.startTime,
    status: mapUnifiedStatusToAdmin(m.status),
    roomId: m.roomId || '',
    roomPassword: m.roomPassword || '',
    winnerUid: m.winnerUid || winnerUser?.playerUid || (m.winnerUsername ? 'VERIFIED' : undefined),
    winnerName: m.winnerUsername,
    publishedToUserPanel:
      m.publishedToUserPanel !== undefined
        ? m.publishedToUserPanel
        : m.status === 'RESULTS' && m.resultsStatus !== 'DRAFT',
    publishedAt: m.publishedAt,
    categoryId: m.categoryId,
    rank1Prize: m.rank1Prize,
    rank2Prize: m.rank2Prize,
    rank3Prize: m.rank3Prize,
    bannerUrl: m.bannerUrl,
    isPrivate: Boolean(m.isPrivate),
    inviteCode: m.inviteCode,
    hostUsername: m.hostUsername,
    hostUid: m.hostUid,
    gameRule: customRule,
    categoryGameRule: categoryRule,
    resolvedGameRule: resolvedRule,
    ruleSource: customRule ? ('match' as const) : categoryRule ? ('category' as const) : ('default' as const),
    ageRestricted: Boolean(m.ageRestricted || getConfiguredMinAge(m.minAge)),
    minAge: getConfiguredMinAge(m.minAge),
    participants,
  };
}

function toAdminWithdrawal(db: DatabaseSchema, w: UnifiedWithdrawal, idx = 0) {
  const user = db.users.find((u) => u.id === w.userId);
  const fullName = user ? `${user.firstName} ${user.lastName}`.trim() || user.username : w.username;
  const destination =
    w.destination ||
    (w.method === 'BANK'
      ? `${w.bankAccountName || ''} · ${w.bankAccountNumber || ''} (${w.bankIfsc || ''})`
      : w.upiId || '');
  return {
    id: w.id,
    code: w.code || `WD-${8800 + idx + 1}`,
    playerId: w.userId,
    playerUid: w.playerUid || user?.playerUid || w.userId,
    playerName: fullName,
    playerEmail: user?.email || '',
    amount: w.amount,
    method: w.method === 'BANK' ? ('Bank Transfer' as const) : ('UPI' as const),
    destination,
    status: (w.status.toLowerCase() as WithdrawalStatus),
    requestedAt: w.createdAt,
    processedAt: w.processedAt,
    adminNote: w.adminNote,
  };
}

function toUserWithdrawal(w: UnifiedWithdrawal) {
  return {
    id: w.id,
    userId: w.userId,
    playerUid: w.playerUid,
    username: w.username,
    amount: w.amount,
    method: w.method || 'UPI',
    upiId: w.upiId,
    bankAccountName: w.bankAccountName,
    bankAccountNumber: w.bankAccountNumber,
    bankIfsc: w.bankIfsc,
    status: w.status,
    refunded: Boolean(w.refunded),
    createdAt: w.createdAt,
  };
}

function toAdminDeposit(db: DatabaseSchema, d: UnifiedDeposit, idx = 0) {
  const user = db.users.find((u) => u.id === d.userId);
  const fullName = user ? `${user.firstName} ${user.lastName}`.trim() || user.username : d.username;
  const status: DepositStatus =
    d.status === 'Approved' ? 'SUCCESS' : d.status === 'Rejected' ? 'REJECTED' : 'PENDING';
  return {
    id: d.id,
    code: d.code || `DEP-${5500 + idx + 1}`,
    playerId: d.userId,
    playerUid: d.playerUid || user?.playerUid || d.userId,
    playerName: fullName,
    amount: d.amount,
    coinAmount: d.coinAmount ?? d.coins ?? d.amount,
    coinsCredited: d.coinsCredited,
    method: d.method,
    utrRef: d.utr,
    screenshotDataUrl: d.screenshotUrl,
    status,
    requestedAt: d.createdAt,
    processedAt: d.processedAt,
    creditedAt: d.creditedAt,
    adminNote: d.adminNote,
    rejectionReason: d.rejectionReason,
  };
}

function toUserDeposit(d: UnifiedDeposit) {
  return {
    id: d.id,
    userId: d.userId,
    playerUid: d.playerUid,
    username: d.username,
    amount: d.amount,
    coins: d.coins ?? d.coinAmount ?? d.amount,
    utr: d.utr,
    method: d.method,
    screenshotUrl: d.screenshotUrl,
    status: d.status,
    createdAt: d.createdAt,
  };
}

function sanitizeMatchesForUser(
  matches: UnifiedMatch[],
  userId?: string,
  categories?: TournamentCategory[]
) {
  return matches
    .filter((m) => {
      if (m.status === 'CANCELLED') return false;
      if (m.status === 'RESULTS' && m.publishedToUserPanel === false) return false;
      return true;
    })
    .map((m) => {
      const isJoined = Boolean(userId && (m.joinedUsers || []).some((j) => j.userId === userId));
      const { refunded: _ref, ...clean } = m;
      const cat = categories?.find((c) => c.id === m.categoryId);
      const customRule = (m.gameRule || '').trim();
      const categoryRule = (cat?.gameRule || '').trim();
      const resolvedRule = customRule || categoryRule || '';
      const ruleSource: 'match' | 'category' | 'default' = customRule
        ? 'match'
        : categoryRule
        ? 'category'
        : 'default';
      if (isJoined || m.status === 'RESULTS') {
        return {
          ...clean,
          customGameRule: customRule,
          categoryGameRule: categoryRule,
          gameRule: resolvedRule,
          ruleSource,
          ageRestricted: Boolean(m.ageRestricted || getConfiguredMinAge(m.minAge)),
          minAge: getConfiguredMinAge(m.minAge),
          roomRevealed: true,
        };
      }
      return {
        ...clean,
        customGameRule: customRule,
        categoryGameRule: categoryRule,
        gameRule: resolvedRule,
        ruleSource,
        ageRestricted: Boolean(m.ageRestricted || getConfiguredMinAge(m.minAge)),
        minAge: getConfiguredMinAge(m.minAge),
        roomId: '••••••• (Join to Reveal)',
        roomPassword: '•••••••',
        roomRevealed: false,
      };
    });
}

function recordAuditLog(
  db: DatabaseSchema,
  admin: ActiveSession,
  action: string,
  targetType: string,
  details: string,
  targetId?: string
): void {
  if (!Array.isArray(db.auditLogs)) db.auditLogs = [];
  db.auditLogs.unshift({
    id: `aud-${crypto.randomUUID().slice(0, 8)}`,
    adminId: admin.userId,
    adminEmail: admin.email,
    action,
    targetType,
    targetId,
    details,
    createdAt: new Date().toISOString(),
  });
  db.auditLogs = db.auditLogs.slice(0, 300);
}

// ============================================================================
// USER PANEL TOKEN & AUTH HELPERS
// ============================================================================

function getUserTokenSecret(db: DatabaseSchema): string {
  if (process.env.SESSION_SECRET?.trim()) return process.env.SESSION_SECRET.trim();
  if (!db.sessionSecret) {
    db.sessionSecret = crypto.randomBytes(32).toString('hex');
    saveDb(db);
  }
  return db.sessionSecret;
}

function createUserToken(db: DatabaseSchema, userId: string): string {
  const sessionId = crypto.randomUUID();
  const now = Date.now();
  const expiresAt = now + USER_SESSION_TTL_MS;
  if (!Array.isArray(db.sessions)) db.sessions = [];
  db.sessions = db.sessions.filter((s) => s.expiresAt > now);
  db.sessions.push({
    id: sessionId,
    userId,
    createdAt: new Date(now).toISOString(),
    expiresAt,
  });
  saveDb(db);
  const payload = Buffer.from(
    JSON.stringify({ sub: userId, jti: sessionId, iat: now, exp: expiresAt })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getUserTokenSecret(db)).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyUserToken(db: DatabaseSchema, token: string): { userId: string; sessionId: string } | null {
  if (!token || revokedTokens.has(token)) return null;
  if (token.startsWith('sb1.')) {
    const sess = sessions.get(token) || verifySignedAdminToken(token);
    if (sess && sess.role === 'player') {
      return { userId: sess.userId, sessionId: 'sb1' };
    }
    return null;
  }
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getUserTokenSecret(db))
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      jti?: string;
      exp?: number;
    };
    if (!decoded.sub || !decoded.jti || !decoded.exp || decoded.exp < Date.now()) {
      return null;
    }
    const active = (db.sessions || []).find(
      (s) => s.id === decoded.jti && s.userId === decoded.sub && s.expiresAt > Date.now()
    );
    if (!active) return null;
    return { userId: decoded.sub, sessionId: decoded.jti };
  } catch {
    return null;
  }
}

function revokeAllUserSessions(db: DatabaseSchema, userId: string): void {
  if (Array.isArray(db.sessions)) {
    db.sessions = db.sessions.filter((s) => s.userId !== userId);
  }
  for (const [token, sess] of sessions.entries()) {
    if (sess.userId === userId) {
      revokedTokens.add(token);
      sessions.delete(token);
    }
  }
}

function getAdminSessionFromHeader(req: Request): ActiveSession | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token || revokedTokens.has(token)) return null;
  const stored = sessions.get(token);
  if (stored) {
    if (Date.now() - stored.createdAt > SESSION_MAX_AGE_MS) {
      sessions.delete(token);
      return null;
    }
    return stored;
  }
  return verifySignedAdminToken(token);
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const session = getAdminSessionFromHeader(req);
  if (!session) {
    res.status(401).json({ error: 'Authentication required. Please log in as an administrator.' });
    return;
  }
  if (session.role !== 'admin') {
    res.status(403).json({
      error: 'Access denied. Normal player accounts are strictly prohibited from accessing Admin functions.',
    });
    return;
  }

  const db = loadDb();
  const envConfigured = Boolean(process.env.ADMIN_EMAIL?.trim() && process.env.ADMIN_PASSWORD?.trim());
  if (session.userId === 'adm-env') {
    if (!envConfigured) {
      sessions.delete(session.token);
      res.status(401).json({ error: 'Admin session expired. Please sign up or log in again.' });
      return;
    }
  } else {
    const admins = db.adminAccounts || (db.adminAccount ? [db.adminAccount] : []);
    if (!admins.some((a) => a.id === session.userId)) {
      sessions.delete(session.token);
      res.status(401).json({ error: 'Admin account not found. Please create a fresh admin account.' });
      return;
    }
  }

  (req as Request & { adminSession: ActiveSession }).adminSession = session;
  next();
}

function requireUserAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = header.slice(7).trim();
  const db = loadDb();
  const verified = verifyUserToken(db, token);
  if (!verified) {
    res.status(401).json({ error: 'Invalid or expired session' });
    return;
  }
  const found = db.users.find((u) => u.id === verified.userId);
  if (!found) {
    res.status(401).json({ error: 'Account not found' });
    return;
  }
  if (found.status === 'Banned' && found.role !== 'admin') {
    revokeAllUserSessions(db, found.id);
    saveDb(db);
    res.status(403).json({ error: 'Your account has been blocked by Admin. Please contact Customer Support.' });
    return;
  }
  (req as Request & { authedUser: StoredUser; authedDb: DatabaseSchema }).authedUser = found;
  (req as Request & { authedUser: StoredUser; authedDb: DatabaseSchema }).authedDb = db;
  next();
}

function findUserByIdentifier(db: DatabaseSchema, identifier: string): StoredUser | undefined {
  const trimmed = identifier.trim();
  const lower = trimmed.toLowerCase();
  const digits = trimmed.replace(/\D/g, '');
  const digitsNoZero = digits.replace(/^0+/, '');
  return db.users.find((u) => {
    if (u.username.trim().toLowerCase() === lower) return true;
    if (u.email && u.email.trim().toLowerCase() === lower) return true;
    if (u.playerUid && u.playerUid.trim().toLowerCase() === lower) return true;
    if (digits.length >= 7 && u.mobile) {
      const userDigits = u.mobile.replace(/\D/g, '');
      const userDigitsNoZero = userDigits.replace(/^0+/, '');
      const fullUserDigits = `${(u.countryCode || '').replace(/\D/g, '')}${userDigitsNoZero}`;
      if (
        userDigits === digits ||
        (digitsNoZero.length >= 7 && userDigitsNoZero === digitsNoZero) ||
        fullUserDigits === digits
      ) {
        return true;
      }
    }
    return false;
  });
}

function verifyDepositAutomatically(
  db: DatabaseSchema,
  deposit: UnifiedDeposit
): { approved: boolean; reason: string } {
  const normalizedUtr = String(deposit.utr || '').replace(/\s+/g, '');
  const nowIso = new Date().toISOString();

  if (!/^\d{12}$/.test(normalizedUtr)) {
    deposit.status = 'Rejected';
    deposit.processedAt = nowIso;
    deposit.rejectionReason = 'Auto-rejected: Invalid UTR format (expected 12-digit numeric RRN)';
    deposit.adminNote = deposit.rejectionReason;
    syncDepositTxStatus(db, deposit, 'REJECTED');
    return { approved: false, reason: deposit.adminNote };
  }

  const duplicateUtr = (db.deposits || []).some(
    (other) =>
      other.id !== deposit.id &&
      other.status === 'Approved' &&
      String(other.utr || '').replace(/\s+/g, '') === normalizedUtr
  );
  if (duplicateUtr) {
    deposit.status = 'Rejected';
    deposit.processedAt = nowIso;
    deposit.rejectionReason = 'Auto-rejected: Duplicate UTR reference already credited';
    deposit.adminNote = deposit.rejectionReason;
    syncDepositTxStatus(db, deposit, 'REJECTED');
    return { approved: false, reason: deposit.adminNote };
  }

  if (!Number.isFinite(deposit.amount) || deposit.amount < 1 || deposit.amount > 50000) {
    deposit.status = 'Rejected';
    deposit.processedAt = nowIso;
    deposit.rejectionReason = 'Auto-rejected: Deposit amount out of allowed range (₹1–₹50,000)';
    deposit.adminNote = deposit.rejectionReason;
    syncDepositTxStatus(db, deposit, 'REJECTED');
    return { approved: false, reason: deposit.adminNote };
  }

  const user = db.users.find((u) => u.id === deposit.userId);
  if (!user || user.status === 'Banned') {
    deposit.status = 'Rejected';
    deposit.processedAt = nowIso;
    deposit.rejectionReason = 'Auto-rejected: Player account not found or blocked';
    deposit.adminNote = deposit.rejectionReason;
    syncDepositTxStatus(db, deposit, 'REJECTED');
    return { approved: false, reason: deposit.adminNote };
  }

  if (deposit.status !== 'Pending' || deposit.creditedAt) {
    return { approved: false, reason: 'Already processed' };
  }

  const coinsToCredit = deposit.coinAmount ?? deposit.coins ?? deposit.amount;
  deposit.status = 'Approved';
  deposit.processedAt = nowIso;
  deposit.creditedAt = nowIso;
  deposit.coinsCredited = coinsToCredit;
  deposit.adminNote = 'Auto-verified: Valid unique 12-digit UTR; wallet credited automatically';
  user.depositedBalance = Number(((user.depositedBalance || 0) + coinsToCredit).toFixed(2));
  syncUserBalances(user);
  syncDepositTxStatus(db, deposit, 'SUCCESS');
  return { approved: true, reason: deposit.adminNote };
}

function syncDepositTxStatus(
  db: DatabaseSchema,
  deposit: UnifiedDeposit,
  nextTxStatus: 'SUCCESS' | 'REJECTED'
) {
  const tx = db.transactions.find(
    (t) =>
      t.userId === deposit.userId &&
      t.type === 'ADD_COINS' &&
      t.upiOrRef === deposit.utr &&
      t.status === 'PENDING'
  );
  if (tx) {
    tx.status = nextTxStatus;
  } else if (nextTxStatus === 'SUCCESS') {
    const coinsToCredit = deposit.coinsCredited ?? deposit.coinAmount ?? deposit.coins ?? deposit.amount;
    db.transactions.unshift({
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      userId: deposit.userId,
      type: 'ADD_COINS',
      amount: coinsToCredit,
      title: `Added Coins via ${deposit.method}`,
      upiOrRef: deposit.utr,
      status: 'SUCCESS',
      createdAt: deposit.creditedAt || new Date().toISOString(),
    });
  }
}

function runAutoVerifyPendingDeposits(db: DatabaseSchema): {
  processed: number;
  approvedCount: number;
  rejectedCount: number;
} {
  const pendingChronological = (db.deposits || [])
    .filter((d) => d.status === 'Pending')
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  let approvedCount = 0;
  let rejectedCount = 0;
  for (const deposit of pendingChronological) {
    const result = verifyDepositAutomatically(db, deposit);
    if (result.approved) approvedCount += 1;
    else rejectedCount += 1;
  }
  const processed = approvedCount + rejectedCount;
  if (processed > 0) saveDb(db);
  return { processed, approvedCount, rejectedCount };
}

let broadcastLiveEvent: (payload: Record<string, unknown>) => void = () => {};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    } else {
      res.setHeader('Access-Control-Allow-Origin', '*');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  loadDb();

  // ============================================================================
  // ADMIN AUTHENTICATION & BOOTSTRAP ROUTES
  // ============================================================================

  app.get('/api/admin/status', (_req: Request, res: Response) => {
    const db = loadDb();
    const envCredentialsConfigured = Boolean(
      process.env.ADMIN_EMAIL?.trim() && process.env.ADMIN_PASSWORD?.trim()
    );
    const admins = db.adminAccounts || (db.adminAccount ? [db.adminAccount] : []);
    res.json({
      isConfigured: admins.length > 0,
      envOverride: envCredentialsConfigured,
    });
  });

  const handleAdminRegister = (req: Request, res: Response) => {
    const db = loadDb();
    const existingAdmins = db.adminAccounts || (db.adminAccount ? [db.adminAccount] : []);
    if (existingAdmins.length > 0) {
      res.status(403).json({
        error: 'Administrator account already exists. Please sign in with your admin credentials.',
      });
      return;
    }

    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const name = String(req.body?.name || 'SkillBattle Admin').trim();

    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Please provide a valid administrator email address.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Administrator password must be at least 6 characters.' });
      return;
    }

    const existingPlayer = db.users.find((u) => (u.email || '').toLowerCase() === email);
    if (existingPlayer) {
      res.status(403).json({
        error: 'This email belongs to a registered Player account. Normal players cannot register as Admin.',
      });
      return;
    }

    const { hash, salt } = hashPassword(password);
    const adminAccount: StoredAdmin = {
      id: `adm-${Date.now()}`,
      name: name || 'SkillBattle Admin',
      email,
      passwordHash: hash,
      salt,
      role: 'admin',
      claimedAt: new Date().toISOString(),
    };

    db.adminAccounts = [adminAccount];
    db.adminAccount = adminAccount;
    saveDb(db);

    const sessionPayload: Omit<ActiveSession, 'token'> = {
      userId: adminAccount.id,
      name: adminAccount.name,
      email: adminAccount.email,
      role: 'admin',
      createdAt: Date.now(),
    };
    const token = createSignedAdminToken(sessionPayload);
    sessions.set(token, { token, ...sessionPayload });

    res.status(201).json({
      token,
      user: {
        id: adminAccount.id,
        name: adminAccount.name,
        email: adminAccount.email,
        role: 'admin',
      },
    });
  };

  app.post('/api/admin/claim', handleAdminRegister);
  app.post('/api/admin/register', handleAdminRegister);

  app.post('/api/admin/login', (req: Request, res: Response) => {
    const db = loadDb();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const matchingPlayer = db.users.find(
      (u) => (u.email || '').toLowerCase() === email && u.role !== 'admin'
    );
    if (matchingPlayer) {
      res.status(403).json({
        error: 'Access Denied: Normal player accounts do not have permission to access the Admin Panel.',
      });
      return;
    }

    const envPassword = process.env.ADMIN_PASSWORD?.trim();
    const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    if (envEmail && envPassword && email === envEmail && verifyPlainSecret(password, envPassword)) {
      const sessionPayload: Omit<ActiveSession, 'token'> = {
        userId: 'adm-env',
        name: 'SkillBattle Admin',
        email: envEmail,
        role: 'admin',
        createdAt: Date.now(),
      };
      const token = createSignedAdminToken(sessionPayload);
      sessions.set(token, { token, ...sessionPayload });
      res.json({
        token,
        user: { id: 'adm-env', name: 'SkillBattle Admin', email: envEmail, role: 'admin' },
      });
      return;
    }

    const admins = db.adminAccounts || (db.adminAccount ? [db.adminAccount] : []);
    if (admins.length === 0) {
      res.status(400).json({
        error: 'No admin account exists yet. Please switch to the "Admin Sign Up" tab above to create your admin account first.',
      });
      return;
    }

    const matchingAdmin = admins.find((a) => a.email.toLowerCase() === email);
    if (!matchingAdmin) {
      res.status(401).json({ error: 'Invalid administrator email or password.' });
      return;
    }

    if (!verifyPassword(password, matchingAdmin.passwordHash, matchingAdmin.salt)) {
      res.status(401).json({ error: 'Incorrect password for this administrator account.' });
      return;
    }

    const sessionPayload: Omit<ActiveSession, 'token'> = {
      userId: matchingAdmin.id,
      name: matchingAdmin.name,
      email: matchingAdmin.email,
      role: 'admin',
      createdAt: Date.now(),
    };
    const token = createSignedAdminToken(sessionPayload);
    sessions.set(token, { token, ...sessionPayload });

    res.json({
      token,
      user: {
        id: matchingAdmin.id,
        name: matchingAdmin.name,
        email: matchingAdmin.email,
        role: 'admin',
      },
    });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      revokedTokens.add(token);
      sessions.delete(token);
      const db = loadDb();
      const verified = verifyUserToken(db, token);
      if (verified && verified.sessionId !== 'sb1' && Array.isArray(db.sessions)) {
        db.sessions = db.sessions.filter((s) => s.id !== verified.sessionId);
        saveDb(db);
      }
    }
    res.json({ ok: true, success: true });
  });

  app.get('/api/admin/me', requireAdmin, (req: Request, res: Response) => {
    const session = (req as Request & { adminSession: ActiveSession }).adminSession;
    res.json({
      user: {
        id: session.userId,
        name: session.name,
        email: session.email,
        role: session.role,
      },
    });
  });

  // ============================================================================
  // ADMIN DASHBOARD, AUDIT LOGS & MANAGEMENT ROUTES
  // ============================================================================

  app.get('/api/admin/dashboard', requireAdmin, (_req: Request, res: Response) => {
    const db = loadDb();
    if (db.appSettings?.autoVerifyDeposits === true) {
      runAutoVerifyPendingDeposits(db);
    }

    const playerUsers = db.users.filter((u) => u.role !== 'admin');
    const totalPlayers = playerUsers.length;
    const activePlayers = playerUsers.filter((u) => u.status !== 'Banned').length;
    const blockedPlayers = playerUsers.filter((u) => u.status === 'Banned').length;
    const restrictedPlayers = playerUsers.filter((u) => Boolean(u.restricted)).length;
    const guestPlayers = playerUsers.filter((u) => Boolean(u.isGuest || u.id.startsWith('user-temp-'))).length;

    const mappedMatches = db.matches.map((m, idx) => toAdminMatch(db, m, idx));
    const totalMatches = mappedMatches.length;
    const activeMatches = mappedMatches.filter((m) => m.status === 'active').length;
    const upcomingMatches = mappedMatches.filter((m) => m.status === 'upcoming').length;
    const completedMatches = mappedMatches.filter((m) => m.status === 'completed').length;
    const privateMatchesCount = mappedMatches.filter((m) => Boolean(m.isPrivate)).length;

    const totalWalletBalance = playerUsers.reduce(
      (sum, u) => sum + (Number(u.depositedBalance) || 0) + (Number(u.winningBalance) || 0) + (Number(u.bonusBalance) || 0),
      0
    );

    const pendingWithdrawalsList = db.withdrawals
      .filter((w) => w.status === 'Pending')
      .map((w, i) => toAdminWithdrawal(db, w, i));

    const pendingWithdrawalsCount = pendingWithdrawalsList.length;
    const pendingWithdrawalsAmount = pendingWithdrawalsList.reduce((sum, w) => sum + w.amount, 0);
    const pendingDepositsCount = (db.deposits || []).filter((d) => d.status === 'Pending').length;
    const pendingPromosCount = (db.promoSubmissions || []).filter((p) => p.status === 'UNDER_REVIEW').length;
    const openTicketsCount = (db.tickets || []).filter((t) => t.status === 'Open').length;
    const feedbacksCount = (db.feedbacks || []).length;

    const activeAndUpcomingMatches = mappedMatches
      .filter((m) => m.status === 'active' || m.status === 'upcoming')
      .sort((a, b) => (a.status === 'active' ? -1 : b.status === 'active' ? 1 : 0))
      .slice(0, 4);

    res.json({
      stats: {
        totalPlayers,
        activePlayers,
        blockedPlayers,
        restrictedPlayers,
        guestPlayers,
        totalMatches,
        activeMatches,
        upcomingMatches,
        completedMatches,
        privateMatchesCount,
        totalWalletBalance: Number(totalWalletBalance.toFixed(2)),
        pendingWithdrawalsCount,
        pendingWithdrawalsAmount,
        pendingDepositsCount,
        pendingPromosCount,
        openTicketsCount,
        feedbacksCount,
        maintenanceMode: Boolean(db.appSettings?.maintenanceMode),
      },
      recentMatches: activeAndUpcomingMatches,
      pendingWithdrawals: pendingWithdrawalsList.slice(0, 4),
    });
  });

  app.get('/api/admin/audit-logs', requireAdmin, (_req: Request, res: Response) => {
    const db = loadDb();
    res.json({ auditLogs: db.auditLogs || [] });
  });

  // 3. PLAYER MANAGEMENT
  app.get('/api/admin/players', requireAdmin, (req: Request, res: Response) => {
    const db = loadDb();
    const search = String(req.query.search || '').trim().toLowerCase();
    const statusFilter = String(req.query.status || 'all').toLowerCase();

    let list = db.users.filter((u) => u.role !== 'admin').map((u) => toAdminPlayer(db, u));

    if (statusFilter === 'active' || statusFilter === 'blocked') {
      list = list.filter((p) => p.status === statusFilter);
    } else if (statusFilter === 'restricted') {
      list = list.filter((p) => Boolean(p.restricted));
    } else if (statusFilter === 'guest') {
      list = list.filter((p) => Boolean(p.isGuest));
    }

    if (search) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(search) ||
          (p.username && p.username.toLowerCase().includes(search)) ||
          p.uid.toLowerCase().includes(search) ||
          p.email.toLowerCase().includes(search) ||
          p.gameId.toLowerCase().includes(search) ||
          (p.gameName && p.gameName.toLowerCase().includes(search)) ||
          (p.gameUid && p.gameUid.toLowerCase().includes(search)) ||
          (p.mobile && p.mobile.toLowerCase().includes(search))
      );
    }

    res.json({ players: list });
  });

  app.get('/api/admin/players/:id', requireAdmin, (req: Request, res: Response) => {
    const db = loadDb();
    const user = db.users.find((u) => u.id === req.params.id || u.playerUid === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'Player not found.' });
      return;
    }

    const joinedMatches = db.matches
      .filter((m) => (m.joinedUsers || []).some((pt) => pt.userId === user.id))
      .map((m, idx) => {
        const pt = m.joinedUsers.find((p) => p.userId === user.id)!;
        const am = toAdminMatch(db, m, idx);
        const mappedPt = am.participants.find((p) => p.playerId === user.id);
        return {
          matchId: m.id,
          matchCode: am.code,
          title: m.title,
          game: am.game,
          scheduledAt: am.scheduledAt,
          status: am.status,
          entryFee: m.entryFee,
          kills: mappedPt?.kills ?? pt.kills ?? 0,
          rank: mappedPt?.rank ?? pt.rank ?? null,
          prizeWon: mappedPt?.prizeWon ?? pt.prizeWon ?? 0,
        };
      });

    const withdrawals = db.withdrawals
      .filter((w) => w.userId === user.id)
      .map((w, i) => toAdminWithdrawal(db, w, i));
    const deposits = (db.deposits || [])
      .filter((d) => d.userId === user.id)
      .map((d, i) => toAdminDeposit(db, d, i));
    const tickets = (db.tickets || []).filter((t) => t.userId === user.id);
    const promoSubmissions = (db.promoSubmissions || []).filter((p) => p.userId === user.id);
    const consentRecords = (db.consentRecords || []).filter((c) => c.userId === user.id);

    res.json({
      player: {
        ...toAdminPlayer(db, user),
        joinedMatches,
        withdrawals,
        deposits,
        tickets,
        promoSubmissions,
        consentRecords,
      },
    });
  });

  app.get('/api/admin/consents', requireAdmin, (req: Request, res: Response) => {
    const db = loadDb();
    const userId = typeof req.query.userId === 'string' ? req.query.userId.trim() : '';
    const all = db.consentRecords || [];
    const filtered = userId ? all.filter((c) => c.userId === userId) : all;
    res.setHeader('Cache-Control', 'no-store');
    res.json({ consentRecords: filtered.slice(0, 200) });
  });

  // Safe Player Profile & Restriction Editing (never allows overwriting wallet balances directly)
  app.patch('/api/admin/players/:id', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const user = db.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'Player not found.' });
      return;
    }

    const changes: string[] = [];
    if (typeof req.body?.firstName === 'string' && req.body.firstName.trim()) {
      user.firstName = req.body.firstName.trim().slice(0, 40);
      changes.push('firstName');
    }
    if (typeof req.body?.lastName === 'string') {
      user.lastName = req.body.lastName.trim().slice(0, 40);
      changes.push('lastName');
    }
    if (typeof req.body?.name === 'string' && req.body.name.trim() && req.body?.firstName === undefined) {
      const parts = req.body.name.trim().split(/\s+/);
      user.firstName = parts[0].slice(0, 40);
      user.lastName = parts.slice(1).join(' ').slice(0, 40);
      changes.push('name');
    }
    if (typeof req.body?.email === 'string') {
      const nextEmail = req.body.email.trim().toLowerCase();
      if (nextEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
        res.status(400).json({ error: 'Please provide a valid email address.' });
        return;
      }
      if (
        nextEmail &&
        db.users.some((u) => u.id !== user.id && (u.email || '').toLowerCase() === nextEmail)
      ) {
        res.status(409).json({ error: 'Email address is already linked to another player.' });
        return;
      }
      user.email = nextEmail;
      changes.push('email');
    }
    if (typeof req.body?.mobile === 'string') {
      const cleanMobile = req.body.mobile.replace(/\D/g, '').slice(0, 15);
      if (
        cleanMobile &&
        db.users.some((u) => u.id !== user.id && u.mobile && u.mobile.replace(/\D/g, '') === cleanMobile)
      ) {
        res.status(409).json({ error: 'Mobile number is already linked to another player.' });
        return;
      }
      user.mobile = cleanMobile;
      changes.push('mobile');
    }
    if (typeof req.body?.gameName === 'string' || typeof req.body?.gameId === 'string') {
      const nextGameName = String(req.body?.gameName ?? req.body?.gameId ?? '').trim().slice(0, 30);
      if (nextGameName.length >= 2) {
        user.savedGameName = nextGameName;
        changes.push('gameName');
      } else if (nextGameName.length > 0) {
        res.status(400).json({ error: 'In-Game Name must be at least 2 characters.' });
        return;
      }
    }
    if (typeof req.body?.gameUid === 'string') {
      const nextGameUid = req.body.gameUid.trim();
      if (nextGameUid && !/^[A-Za-z0-9-]{4,20}$/.test(nextGameUid)) {
        res.status(400).json({ error: 'Game UID must be 4–20 alphanumeric characters.' });
        return;
      }
      user.savedGameUid = nextGameUid || undefined;
      changes.push('gameUid');
    }
    if (typeof req.body?.restricted === 'boolean') {
      user.restricted = req.body.restricted;
      user.restrictionReason = req.body.restricted
        ? String(req.body?.restrictionReason || 'Restricted by Administrator').trim().slice(0, 160)
        : '';
      changes.push(`restricted=${user.restricted}`);
    } else if (typeof req.body?.restrictionReason === 'string') {
      user.restrictionReason = req.body.restrictionReason.trim().slice(0, 160);
      changes.push('restrictionReason');
    }
    if (typeof req.body?.isGuest === 'boolean') {
      user.isGuest = req.body.isGuest;
      changes.push(`isGuest=${user.isGuest}`);
    }

    recordAuditLog(
      db,
      adminSession,
      'UPDATE_PLAYER_PROFILE',
      'player',
      `Updated player ${user.username} (${user.playerUid}): ${changes.join(', ') || 'no-op'}`,
      user.id
    );
    syncLeaderboardWithUsers(db);
    saveDb(db);
    broadcastLiveEvent({ type: 'leaderboard:updated', leaderboard: db.leaderboard });

    res.json({ player: toAdminPlayer(db, user) });
  });

  app.patch('/api/admin/players/:id/status', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const user = db.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'Player not found.' });
      return;
    }

    const rawStatus = String(req.body?.status || '').toLowerCase();
    if (rawStatus !== 'active' && rawStatus !== 'blocked' && rawStatus !== 'banned') {
      res.status(400).json({ error: 'Invalid status. Expected "active" or "blocked".' });
      return;
    }

    const isBlocked = rawStatus === 'blocked' || rawStatus === 'banned';
    user.status = isBlocked ? 'Banned' : 'Active';

    if (isBlocked) {
      revokeAllUserSessions(db, user.id);
    }

    recordAuditLog(
      db,
      adminSession,
      isBlocked ? 'BLOCK_PLAYER' : 'UNBLOCK_PLAYER',
      'player',
      `${isBlocked ? 'Blocked' : 'Unblocked'} player ${user.username} (${user.playerUid})`,
      user.id
    );
    saveDb(db);

    res.json({ player: toAdminPlayer(db, user) });
  });

  app.post('/api/admin/players/:id/wallet', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const user = db.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'Player not found.' });
      return;
    }

    const action = req.body?.action === 'debit' ? 'debit' : 'credit';
    const bucket = req.body?.bucket === 'winning' ? 'winning' : 'wallet';
    const amount = Math.round(Number(req.body?.amount) || 0);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 100000) {
      res.status(400).json({ error: 'Enter a valid amount between ₹1 and ₹1,00,000.' });
      return;
    }

    if (bucket === 'winning') {
      const currentWin = Math.max(0, Number(user.winningBalance) || 0);
      if (action === 'debit' && currentWin < amount) {
        res.status(400).json({ error: 'Insufficient player winning balance for debit.' });
        return;
      }
      user.winningBalance = action === 'credit' ? currentWin + amount : currentWin - amount;
    } else {
      const currentDep = Math.max(0, Number(user.depositedBalance) || 0);
      if (action === 'debit' && currentDep < amount) {
        res.status(400).json({ error: 'Insufficient player wallet balance for debit.' });
        return;
      }
      user.depositedBalance = action === 'credit' ? currentDep + amount : currentDep - amount;
    }

    syncUserBalances(user);
    db.transactions.unshift({
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      type: action === 'credit' ? 'BONUS' : 'WITHDRAW',
      amount,
      title: `Admin ${action === 'credit' ? 'Credit' : 'Debit'} (${bucket === 'winning' ? 'Winning' : 'Wallet'})`,
      upiOrRef: `ADM-${Date.now().toString().slice(-6)}`,
      status: 'SUCCESS',
      createdAt: new Date().toISOString(),
    });
    recordAuditLog(
      db,
      adminSession,
      action === 'credit' ? 'WALLET_CREDIT' : 'WALLET_DEBIT',
      'player',
      `${action === 'credit' ? 'Credited' : 'Deducted'} ₹${amount} (${bucket}) for ${user.username} (${user.playerUid})`,
      user.id
    );
    saveDb(db);

    res.json({ player: toAdminPlayer(db, user) });
  });

  app.post('/api/admin/players', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const gameId = String(req.body?.gameId || '').trim();
    const gameUid = String(req.body?.gameUid || '').trim();
    const password = String(req.body?.password || '');
    const walletBalance = Math.max(0, Math.round(Number(req.body?.walletBalance) || 0));

    if (!name || !email || !email.includes('@') || !gameId) {
      res.status(400).json({ error: 'Name, valid email, and In-Game Name are required.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Player password must be at least 6 characters.' });
      return;
    }

    const admins = db.adminAccounts || (db.adminAccount ? [db.adminAccount] : []);
    if (
      db.users.some((u) => (u.email || '').toLowerCase() === email) ||
      admins.some((a) => a.email.toLowerCase() === email)
    ) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const { hash, salt } = hashPassword(password);
    const uid = nextPlayerUid(db.users);
    const nameParts = name.split(/\s+/);
    const baseUsername =
      gameId.replace(/[^a-zA-Z0-9._]/g, '').toLowerCase() || email.split('@')[0];
    let username = baseUsername;
    while (db.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
      username = `${baseUsername}${Math.floor(10 + Math.random() * 89)}`;
    }
    const nowIso = new Date().toISOString();

    const newUser: StoredUser = {
      id: `user-${crypto.randomUUID().slice(0, 10)}`,
      playerUid: uid,
      role: 'player',
      status: 'Active',
      restricted: false,
      isGuest: false,
      firstName: nameParts[0] || 'Player',
      lastName: nameParts.slice(1).join(' '),
      username,
      countryCode: '+91',
      mobile: '',
      email,
      referralCode: '',
      myReferralCode: `SC${username.slice(0, 3).toUpperCase().padEnd(3, 'X')}${Math.floor(100 + Math.random() * 899)}`,
      rankTitle: 'Contender',
      level: 1,
      balance: walletBalance,
      depositedBalance: walletBalance,
      winningBalance: 0,
      bonusBalance: 0,
      coins: walletBalance,
      payoutsCount: 0,
      totalWithdrawals: 0,
      matchesPlayed: 0,
      matchesWon: 0,
      totalKilled: 0,
      amountWon: 0,
      winRate: 0,
      darkMode: false,
      language: 'en',
      savedGameName: gameId,
      savedGameUid: gameUid || uid,
      referredCount: 0,
      referralEarnings: 0,
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: nowIso,
      lastActiveAt: nowIso,
    };

    db.users.unshift(newUser);
    recordAuditLog(
      db,
      adminSession,
      'CREATE_PLAYER',
      'player',
      `Created player ${newUser.username} (${uid}) with ₹${walletBalance} wallet`,
      newUser.id
    );
    saveDb(db);
    res.status(201).json({ player: toAdminPlayer(db, newUser) });
  });

  // 4. MATCH MANAGEMENT
  app.get('/api/admin/matches', requireAdmin, (_req: Request, res: Response) => {
    const db = loadDb();
    res.setHeader('Cache-Control', 'no-store');
    res.json({ matches: db.matches.map((m, idx) => toAdminMatch(db, m, idx)) });
  });

  app.post('/api/admin/matches', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const title = String(req.body?.title || '').trim();
    const game = String(req.body?.game || 'Free Fire MAX').trim();
    const map = String(req.body?.map || 'Bermuda').trim();
    const format = (['Solo', 'Duo', 'Squad'].includes(req.body?.format) ? req.body.format : 'Squad') as MatchFormat;
    const entryFee = Math.max(0, Number(req.body?.entryFee) || 0);
    const prizePool = Math.max(0, Number(req.body?.prizePool) || 0);
    const perKillPrize = Math.max(0, Number(req.body?.perKillPrize) || 0);
    const maxPlayers = Math.max(2, Math.min(48, Number(req.body?.maxPlayers) || 48));
    const scheduledRaw = req.body?.scheduledAt;
    let scheduledAt = new Date(Date.now() + 3600 * 1000).toISOString();
    if (scheduledRaw !== undefined && String(scheduledRaw).trim() !== '') {
      const parsedDate = new Date(String(scheduledRaw));
      if (Number.isNaN(parsedDate.getTime())) {
        res.status(400).json({ error: 'Invalid scheduled match date/time.' });
        return;
      }
      scheduledAt = parsedDate.toISOString();
    }
    const status = (['upcoming', 'active'].includes(req.body?.status) ? req.body.status : 'upcoming') as MatchStatus;
    const roomId = String(req.body?.roomId || '').trim();
    const roomPassword = String(req.body?.roomPassword || '').trim();
    const categoryId =
      typeof req.body?.categoryId === 'string' && req.body.categoryId.trim()
        ? req.body.categoryId.trim()
        : 'cat-battle-royale';
    const rank1Prize =
      req.body?.rank1Prize !== undefined && req.body.rank1Prize !== ''
        ? Math.max(0, Number(req.body.rank1Prize) || 0)
        : undefined;
    const rank2Prize =
      req.body?.rank2Prize !== undefined && req.body.rank2Prize !== ''
        ? Math.max(0, Number(req.body.rank2Prize) || 0)
        : undefined;
    const rank3Prize =
      req.body?.rank3Prize !== undefined && req.body.rank3Prize !== ''
        ? Math.max(0, Number(req.body.rank3Prize) || 0)
        : undefined;
    const rawBannerUrl = String(req.body?.bannerUrl || '').trim();
    if (rawBannerUrl && !isSafeHttpUrl(rawBannerUrl)) {
      res.status(400).json({ error: 'Match banner URL must start with https:// or http://.' });
      return;
    }

    if (!title) {
      res.status(400).json({ error: 'Match title is required.' });
      return;
    }

    const isPrivate = Boolean(req.body?.isPrivate) || categoryId === 'cat-pvt-contest';
    const inviteCode = isPrivate
      ? String(req.body?.inviteCode || '').trim().toUpperCase() ||
        `SC-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
      : undefined;

    const maxCodeNum = db.matches.reduce(
      (max, m, i) => Math.max(max, Number(String(parseMatchCode(m, i)).replace(/\D/g, '')) || 0),
      404
    );
    const nextNum = Math.max(maxCodeNum + 1, 405 + db.matches.length);
    const labels = formatStartTimeLabel(scheduledAt);

    if (req.body?.gameRule !== undefined && typeof req.body.gameRule !== 'string') {
      res.status(400).json({ error: 'gameRule must be a string.' });
      return;
    }
    const rawGameRule = typeof req.body?.gameRule === 'string' ? req.body.gameRule.trim().slice(0, 8000) : '';
    const matchMinAge = getConfiguredMinAge(req.body?.minAge);
    const matchAgeRestricted = Boolean(req.body?.ageRestricted) || Boolean(matchMinAge);

    const newMatch: UnifiedMatch = {
      id: `mtc-${Date.now()}`,
      code: `#${nextNum}`,
      categoryId,
      title,
      mode: game === 'None' ? 'Har Players Ki Choice – Fast Withdrawal' : game,
      game,
      map,
      teamType: format,
      entryFee,
      prizePool,
      perKill: perKillPrize,
      maxSlots: maxPlayers,
      filledSlots: 0,
      takenPositions: [],
      startTime: labels.startTime,
      dateLabel: labels.dateLabel,
      timeLabel: labels.timeLabel,
      startsAt: scheduledAt,
      status: mapAdminStatusToUnified(status),
      roomId,
      roomPassword,
      isPrivate,
      inviteCode,
      publishedToUserPanel: false,
      rank1Prize,
      rank2Prize,
      rank3Prize,
      bannerUrl: rawBannerUrl || undefined,
      gameRule: rawGameRule || undefined,
      ageRestricted: matchAgeRestricted || undefined,
      minAge: matchMinAge,
      resultsStatus: 'NONE',
      joinedUsers: [],
    };

    db.matches.unshift(newMatch);
    recordAuditLog(db, adminSession, 'CREATE_MATCH', 'match', `Created match ${newMatch.code}: ${title}`, newMatch.id);
    saveDb(db);
    broadcastLiveEvent({ type: 'matches:updated' });

    res.status(201).json({ match: toAdminMatch(db, newMatch, 0) });
  });

  app.put('/api/admin/matches/:id', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const matchIdx = db.matches.findIndex((m) => m.id === req.params.id);
    if (matchIdx === -1) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }
    const match = db.matches[matchIdx];

    if (req.body?.title !== undefined) {
      const t = String(req.body.title).trim();
      if (!t) {
        res.status(400).json({ error: 'Match title cannot be empty.' });
        return;
      }
      match.title = t;
    }
    if (req.body?.game !== undefined) {
      const g = String(req.body.game).trim();
      match.game = g;
      if (g && g !== 'None') match.mode = g;
    }
    if (req.body?.map !== undefined) match.map = String(req.body.map).trim();
    if (req.body?.format !== undefined && ['Solo', 'Duo', 'Squad'].includes(req.body.format)) {
      match.teamType = req.body.format as MatchFormat;
    }
    if (req.body?.entryFee !== undefined) match.entryFee = Math.max(0, Number(req.body.entryFee) || 0);
    if (req.body?.prizePool !== undefined) match.prizePool = Math.max(0, Number(req.body.prizePool) || 0);
    if (req.body?.perKillPrize !== undefined) match.perKill = Math.max(0, Number(req.body.perKillPrize) || 0);
    if (req.body?.maxPlayers !== undefined) {
      const nextMaxPlayers = Math.max(2, Math.min(48, Number(req.body.maxPlayers) || 48));
      if (nextMaxPlayers < (match.joinedUsers || []).length) {
        res.status(400).json({
          error: `Max players cannot be lower than already joined participants (${match.joinedUsers.length}).`,
        });
        return;
      }
      match.maxSlots = nextMaxPlayers;
    }
    if (req.body?.scheduledAt !== undefined && String(req.body.scheduledAt).trim() !== '') {
      const parsedDate = new Date(String(req.body.scheduledAt));
      if (Number.isNaN(parsedDate.getTime())) {
        res.status(400).json({ error: 'Invalid scheduled match date/time.' });
        return;
      }
      const iso = parsedDate.toISOString();
      const labels = formatStartTimeLabel(iso);
      match.startsAt = iso;
      match.startTime = labels.startTime;
      match.dateLabel = labels.dateLabel;
      match.timeLabel = labels.timeLabel;
    }
    if (req.body?.roomId !== undefined) match.roomId = String(req.body.roomId).trim();
    if (req.body?.roomPassword !== undefined) match.roomPassword = String(req.body.roomPassword).trim();
    if (req.body?.categoryId !== undefined) {
      match.categoryId =
        typeof req.body.categoryId === 'string' && req.body.categoryId.trim()
          ? req.body.categoryId.trim()
          : match.categoryId;
    }
    if (req.body?.rank1Prize !== undefined) {
      match.rank1Prize =
        req.body.rank1Prize === '' || req.body.rank1Prize === null
          ? undefined
          : Math.max(0, Number(req.body.rank1Prize) || 0);
    }
    if (req.body?.rank2Prize !== undefined) {
      match.rank2Prize =
        req.body.rank2Prize === '' || req.body.rank2Prize === null
          ? undefined
          : Math.max(0, Number(req.body.rank2Prize) || 0);
    }
    if (req.body?.rank3Prize !== undefined) {
      match.rank3Prize =
        req.body.rank3Prize === '' || req.body.rank3Prize === null
          ? undefined
          : Math.max(0, Number(req.body.rank3Prize) || 0);
    }
    if (req.body?.isPrivate !== undefined) {
      match.isPrivate = Boolean(req.body.isPrivate);
      if (match.isPrivate && !match.inviteCode) {
        match.inviteCode = `SC-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      }
    }
    if (req.body?.bannerUrl !== undefined) {
      const rawBannerUrl = String(req.body.bannerUrl || '').trim();
      if (!rawBannerUrl) {
        delete match.bannerUrl;
      } else if (!isSafeHttpUrl(rawBannerUrl)) {
        res.status(400).json({ error: 'Match banner URL must start with https:// or http://.' });
        return;
      } else {
        match.bannerUrl = rawBannerUrl;
      }
    }
    if (req.body?.gameRule !== undefined) {
      if (typeof req.body.gameRule !== 'string') {
        res.status(400).json({ error: 'gameRule must be a string.' });
        return;
      }
      const rawGameRule = req.body.gameRule.trim().slice(0, 8000);
      if (!rawGameRule) {
        delete match.gameRule;
      } else {
        match.gameRule = rawGameRule;
      }
    }
    if (req.body?.minAge !== undefined) {
      const parsedMinAge = getConfiguredMinAge(req.body.minAge);
      if (parsedMinAge) {
        match.minAge = parsedMinAge;
        match.ageRestricted = true;
      } else {
        delete match.minAge;
        if (req.body?.ageRestricted === undefined) {
          delete match.ageRestricted;
        }
      }
    }
    if (typeof req.body?.ageRestricted === 'boolean') {
      if (req.body.ageRestricted || getConfiguredMinAge(match.minAge)) {
        match.ageRestricted = true;
      } else {
        delete match.ageRestricted;
      }
    }

    if (
      req.body?.status !== undefined &&
      ['upcoming', 'active', 'completed', 'cancelled'].includes(req.body.status)
    ) {
      const prevStatus = mapUnifiedStatusToAdmin(match.status);
      const nextStatus = req.body.status as MatchStatus;
      match.status = mapAdminStatusToUnified(nextStatus);

      if (nextStatus !== 'completed') {
        match.publishedToUserPanel = false;
        delete match.publishedAt;
      }

      if (nextStatus === 'cancelled' && prevStatus !== 'completed' && !match.refunded) {
        match.refunded = true;
        if (match.entryFee > 0) {
          for (const pt of match.joinedUsers || []) {
            const plr = db.users.find((u) => u.id === pt.userId);
            if (plr) {
              plr.depositedBalance = Number(((plr.depositedBalance || 0) + match.entryFee).toFixed(2));
              syncUserBalances(plr);
              db.transactions.unshift({
                id: `tx-${crypto.randomUUID().slice(0, 8)}`,
                userId: plr.id,
                type: 'REFUND',
                amount: match.entryFee,
                title: `Refund: Match Cancelled (${match.title})`,
                upiOrRef: `REF-${match.id}`,
                status: 'SUCCESS',
                createdAt: new Date().toISOString(),
              });
            }
          }
        }
      }
    }

    if (req.body?.publishedToUserPanel !== undefined) {
      if (match.status === 'RESULTS' && Boolean(req.body.publishedToUserPanel)) {
        match.publishedToUserPanel = true;
        match.resultsStatus = 'PUBLISHED';
        match.publishedAt = match.publishedAt || new Date().toISOString();
      } else {
        match.publishedToUserPanel = false;
        if (match.status === 'RESULTS') match.resultsStatus = 'DRAFT';
        delete match.publishedAt;
      }
    }

    recordAuditLog(db, adminSession, 'UPDATE_MATCH', 'match', `Updated match ${parseMatchCode(match, matchIdx)} (${match.title})`, match.id);
    saveDb(db);
    broadcastLiveEvent({ type: 'matches:updated' });
    res.json({ match: toAdminMatch(db, match, matchIdx) });
  });

  // Remove a participant from a match & atomically refund entry fee
  app.delete('/api/admin/matches/:id/participants/:playerId', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const matchIdx = db.matches.findIndex((m) => m.id === req.params.id);
    if (matchIdx === -1) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }
    const match = db.matches[matchIdx];
    if (match.status === 'RESULTS' || match.status === 'CANCELLED') {
      res.status(400).json({ error: 'Cannot remove participants from a completed or cancelled match.' });
      return;
    }

    const ptIndex = (match.joinedUsers || []).findIndex((j) => j.userId === req.params.playerId);
    if (ptIndex === -1) {
      res.status(404).json({ error: 'Participant not found in this match.' });
      return;
    }

    const removed = match.joinedUsers[ptIndex];
    match.joinedUsers.splice(ptIndex, 1);
    match.filledSlots = Math.max(0, (match.filledSlots || 1) - 1);
    if (Array.isArray(match.takenPositions) && removed.position !== undefined) {
      match.takenPositions = match.takenPositions.filter((pos) => pos !== removed.position);
    }

    const user = db.users.find((u) => u.id === removed.userId);
    let refundedAmount = 0;
    if (user) {
      user.matchesPlayed = Math.max(0, (user.matchesPlayed || 1) - 1);
      if (match.entryFee > 0) {
        refundedAmount = match.entryFee;
        user.depositedBalance = Number(((user.depositedBalance || 0) + refundedAmount).toFixed(2));
        syncUserBalances(user);
        db.transactions.unshift({
          id: `tx-${crypto.randomUUID().slice(0, 8)}`,
          userId: user.id,
          type: 'REFUND',
          amount: refundedAmount,
          title: `Entry Fee Refund (${match.title})`,
          upiOrRef: `KICK-${match.id}`,
          status: 'SUCCESS',
          createdAt: new Date().toISOString(),
        });
      }
      // Remove matchStat entry if present
      const statIdx = db.matchStats.findIndex(
        (s) => s.userId === user.id && (s.matchId === match.id || s.matchInfo.includes(match.title))
      );
      if (statIdx !== -1) {
        db.matchStats.splice(statIdx, 1);
      }
    }

    recordAuditLog(
      db,
      adminSession,
      'REMOVE_PARTICIPANT',
      'match',
      `Removed ${removed.inGameName} (${removed.userId}) from ${parseMatchCode(match, matchIdx)} with ₹${refundedAmount} refund`,
      match.id
    );
    syncLeaderboardWithUsers(db);
    saveDb(db);
    broadcastLiveEvent({ type: 'matches:updated', leaderboard: db.leaderboard });

    res.json({
      match: toAdminMatch(db, match, matchIdx),
      refundedAmount,
    });
  });

  app.delete('/api/admin/matches/:id', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const index = db.matches.findIndex((m) => m.id === req.params.id);
    if (index === -1) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }

    const match = db.matches[index];
    if ((match.status === 'UPCOMING' || match.status === 'ONGOING') && !match.refunded && match.entryFee > 0) {
      match.refunded = true;
      for (const pt of match.joinedUsers || []) {
        const plr = db.users.find((u) => u.id === pt.userId);
        if (plr) {
          plr.depositedBalance = Number(((plr.depositedBalance || 0) + match.entryFee).toFixed(2));
          syncUserBalances(plr);
          db.transactions.unshift({
            id: `tx-${crypto.randomUUID().slice(0, 8)}`,
            userId: plr.id,
            type: 'REFUND',
            amount: match.entryFee,
            title: `Refund: Match Deleted (${match.title})`,
            upiOrRef: `DEL-${match.id}`,
            status: 'SUCCESS',
            createdAt: new Date().toISOString(),
          });
        }
      }
    }

    db.matches.splice(index, 1);
    recordAuditLog(db, adminSession, 'DELETE_MATCH', 'match', `Deleted match ${parseMatchCode(match, index)} (${match.title})`, match.id);
    saveDb(db);
    broadcastLiveEvent({ type: 'matches:updated' });
    res.json({ deletedId: req.params.id });
  });

  app.post('/api/admin/matches/:id/results', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const matchIdx = db.matches.findIndex((m) => m.id === req.params.id);
    if (matchIdx === -1) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }
    const match = db.matches[matchIdx];

    const results: { playerId: string; kills: number; rank: number | null; prizeWon: number }[] = Array.isArray(
      req.body?.results
    )
      ? req.body.results
      : [];
    const markCompleted = req.body?.markCompleted !== false;

    for (const item of results) {
      const participant = (match.joinedUsers || []).find((p) => p.userId === item.playerId);
      if (!participant) continue;

      const prevKills = participant.kills || 0;
      const prevPrize = participant.prizeWon || 0;
      const wasRank1 = participant.rank === 1 && participant.resultUpdated;

      const newKills = Math.max(0, Number(item.kills) || 0);
      const newRank =
        item.rank !== null && item.rank !== undefined && Number(item.rank) > 0 ? Number(item.rank) : null;
      const newPrize = Math.max(0, Number(item.prizeWon) || 0);

      participant.kills = newKills;
      participant.rank = newRank;
      participant.prizeWon = newPrize;
      participant.resultUpdated = true;

      const user = db.users.find((u) => u.id === participant.userId);
      if (user) {
        const prizeDelta = newPrize - prevPrize;
        const killsDelta = newKills - prevKills;

        user.winningBalance = Math.max(0, Number(((user.winningBalance || 0) + prizeDelta).toFixed(2)));
        user.amountWon = Math.max(0, Number(((user.amountWon || 0) + prizeDelta).toFixed(2)));
        user.totalKilled = Math.max(0, (user.totalKilled || 0) + killsDelta);
        syncUserBalances(user);

        const isNowRank1 = newRank === 1;
        if (!wasRank1 && isNowRank1) {
          user.matchesWon = (user.matchesWon || 0) + 1;
        } else if (wasRank1 && !isNowRank1) {
          user.matchesWon = Math.max(0, (user.matchesWon || 1) - 1);
        }

        if (prizeDelta > 0) {
          db.transactions.unshift({
            id: `tx-${crypto.randomUUID().slice(0, 8)}`,
            userId: user.id,
            type: 'WINNING',
            amount: prizeDelta,
            title: `Match Winnings: ${match.title}`,
            upiOrRef: `WIN-${match.id}`,
            status: 'SUCCESS',
            createdAt: new Date().toISOString(),
          });
        }

        const stat = db.matchStats.find(
          (s) => s.userId === user.id && (s.matchId === match.id || s.matchInfo.includes(match.title))
        );
        if (stat) {
          stat.won = newPrize;
        }
      }
    }

    const sorted = [...(match.joinedUsers || [])].sort((a, b) => {
      if (a.rank === 1) return -1;
      if (b.rank === 1) return 1;
      return (b.prizeWon || 0) - (a.prizeWon || 0);
    });

    match.results = sorted.map((p, idx) => ({
      rank: p.rank || idx + 1,
      playerName: p.inGameName || p.username,
      kills: p.kills || 0,
      winning: p.prizeWon || 0,
    }));

    if (sorted.length > 0 && (sorted[0].rank === 1 || (sorted[0].prizeWon || 0) > 0)) {
      const winnerUser = db.users.find((u) => u.id === sorted[0].userId);
      match.winnerUsername = sorted[0].inGameName || sorted[0].username;
      match.winnerUid = winnerUser?.playerUid || sorted[0].uid;
    }

    if (markCompleted) {
      match.status = 'RESULTS';
      if (req.body?.publishToUserPanel === true) {
        match.publishedToUserPanel = true;
        match.resultsStatus = 'PUBLISHED';
        match.publishedAt = new Date().toISOString();
      } else if (req.body?.publishToUserPanel === false) {
        match.publishedToUserPanel = false;
        match.resultsStatus = 'DRAFT';
        delete match.publishedAt;
      }
    }

    syncLeaderboardWithUsers(db);
    recordAuditLog(db, adminSession, 'DECLARE_MATCH_RESULTS', 'match', `Declared results for ${parseMatchCode(match, matchIdx)} (${match.title})`, match.id);
    saveDb(db);
    broadcastLiveEvent({ type: 'leaderboard:updated', leaderboard: db.leaderboard });
    res.json({ match: toAdminMatch(db, match, matchIdx) });
  });

  app.patch('/api/admin/matches/:id/publish', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const matchIdx = db.matches.findIndex((m) => m.id === req.params.id);
    if (matchIdx === -1) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }
    const match = db.matches[matchIdx];

    const shouldPublish =
      req.body?.published !== undefined ? Boolean(req.body.published) : !match.publishedToUserPanel;
    if (shouldPublish && match.status !== 'RESULTS') {
      res.status(400).json({ error: 'Only completed matches can be published to the User Panel.' });
      return;
    }

    match.publishedToUserPanel = shouldPublish;
    match.resultsStatus = shouldPublish ? 'PUBLISHED' : 'DRAFT';
    if (shouldPublish) {
      match.publishedAt = new Date().toISOString();
    } else {
      delete match.publishedAt;
    }

    recordAuditLog(
      db,
      adminSession,
      shouldPublish ? 'PUBLISH_MATCH' : 'UNPUBLISH_MATCH',
      'match',
      `${shouldPublish ? 'Published' : 'Unpublished'} match ${parseMatchCode(match, matchIdx)}`,
      match.id
    );
    saveDb(db);
    broadcastLiveEvent({ type: 'matches:updated' });
    res.json({ match: toAdminMatch(db, match, matchIdx) });
  });

  // 5. WITHDRAWAL MANAGEMENT
  app.get('/api/admin/withdrawals', requireAdmin, (req: Request, res: Response) => {
    const db = loadDb();
    const statusFilter = String(req.query.status || 'all').toLowerCase();
    let list = db.withdrawals.map((w, i) => toAdminWithdrawal(db, w, i));
    if (['pending', 'approved', 'rejected'].includes(statusFilter)) {
      list = list.filter((w) => w.status === statusFilter);
    }
    res.json({ withdrawals: list });
  });

  app.patch('/api/admin/withdrawals/:id', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const wIdx = db.withdrawals.findIndex((w) => w.id === req.params.id);
    if (wIdx === -1) {
      res.status(404).json({ error: 'Withdrawal request not found.' });
      return;
    }
    const withdrawal = db.withdrawals[wIdx];

    if (withdrawal.status !== 'Pending') {
      res.status(400).json({ error: `This withdrawal request has already been ${withdrawal.status}.` });
      return;
    }

    const nextRaw = String(req.body?.status || '').toLowerCase();
    if (nextRaw !== 'approved' && nextRaw !== 'rejected') {
      res.status(400).json({ error: 'Invalid status. Expected "approved" or "rejected".' });
      return;
    }

    const adminNote = String(req.body?.adminNote || '').trim();
    const nowIso = new Date().toISOString();
    withdrawal.status = nextRaw === 'approved' ? 'Approved' : 'Rejected';
    withdrawal.processedAt = nowIso;
    withdrawal.adminNote =
      adminNote ||
      (nextRaw === 'approved'
        ? 'Approved and payout dispatched by Admin'
        : 'Rejected by Admin; funds returned to player winning balance');

    // Sync matching WalletTransaction
    const matchingTx = db.transactions.find(
      (t) =>
        (withdrawal.txId && t.id === withdrawal.txId) ||
        (t.userId === withdrawal.userId &&
          t.type === 'WITHDRAW' &&
          t.status === 'PENDING' &&
          t.amount === withdrawal.amount)
    );
    if (matchingTx) {
      matchingTx.status = nextRaw === 'approved' ? 'SUCCESS' : 'REJECTED';
    }

    if (nextRaw === 'rejected' && !withdrawal.refunded) {
      withdrawal.refunded = true;
      const user = db.users.find((u) => u.id === withdrawal.userId);
      if (user) {
        user.winningBalance = Number(((user.winningBalance || 0) + withdrawal.amount).toFixed(2));
        syncUserBalances(user);
        db.transactions.unshift({
          id: `tx-${crypto.randomUUID().slice(0, 8)}`,
          userId: user.id,
          type: 'REFUND',
          amount: withdrawal.amount,
          title: `Withdrawal Rejected Refund (${withdrawal.adminNote})`,
          upiOrRef: `WDR-REF-${withdrawal.id}`,
          status: 'SUCCESS',
          createdAt: nowIso,
        });
      }
    } else if (nextRaw === 'approved') {
      if (!Array.isArray(db.recentWithdrawals)) db.recentWithdrawals = [];
      db.recentWithdrawals.unshift({
        id: `wd-tick-${withdrawal.id}`,
        username: withdrawal.username,
        amount: withdrawal.amount,
        verified: true,
        timeAgo: 'Just now',
        createdAt: nowIso,
      });
      db.recentWithdrawals = db.recentWithdrawals.slice(0, 20);
      broadcastLiveEvent({ type: 'withdrawals:updated', recentWithdrawals: db.recentWithdrawals });
    }

    recordAuditLog(
      db,
      adminSession,
      nextRaw === 'approved' ? 'APPROVE_WITHDRAWAL' : 'REJECT_WITHDRAWAL',
      'withdrawal',
      `${withdrawal.status} ₹${withdrawal.amount} for ${withdrawal.username} — ${withdrawal.adminNote}`,
      withdrawal.id
    );
    saveDb(db);
    res.json({ withdrawal: toAdminWithdrawal(db, withdrawal, wIdx) });
  });

  // 6. DEPOSIT UTR VERIFICATION & PAYMENT REQUESTS
  app.get('/api/admin/deposits', requireAdmin, (req: Request, res: Response) => {
    const db = loadDb();
    const autoVerifyDeposits = db.appSettings?.autoVerifyDeposits === true;
    let autoVerifySummary = { processed: 0, approvedCount: 0, rejectedCount: 0 };
    if (autoVerifyDeposits) {
      autoVerifySummary = runAutoVerifyPendingDeposits(db);
    }

    const allMapped = (db.deposits || []).map((d, i) => toAdminDeposit(db, d, i));
    const statusFilter = String(req.query.status || 'all').toUpperCase();
    const search = String(req.query.search || '').trim().toLowerCase();

    let list = allMapped;
    if (['PENDING', 'SUCCESS', 'REJECTED'].includes(statusFilter)) {
      list = list.filter((d) => d.status === statusFilter);
    }
    if (search) {
      list = list.filter(
        (d) =>
          d.playerName.toLowerCase().includes(search) ||
          d.playerUid.toLowerCase().includes(search) ||
          d.utrRef.toLowerCase().includes(search) ||
          d.code.toLowerCase().includes(search)
      );
    }

    res.json({
      deposits: list,
      autoVerifyDeposits,
      autoVerifySummary,
      stats: {
        totalRequests: allMapped.length,
        pendingCount: allMapped.filter((d) => d.status === 'PENDING').length,
        approvedCount: allMapped.filter((d) => d.status === 'SUCCESS').length,
        rejectedCount: allMapped.filter((d) => d.status === 'REJECTED').length,
        totalCoinsCredited: allMapped
          .filter((d) => d.status === 'SUCCESS')
          .reduce((sum, d) => sum + (Number(d.coinsCredited ?? d.coinAmount ?? d.amount) || 0), 0),
      },
    });
  });

  app.post('/api/admin/deposits/auto-verify', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const summary = runAutoVerifyPendingDeposits(db);
    if (summary.processed > 0) {
      recordAuditLog(
        db,
        adminSession,
        'AUTO_VERIFY_DEPOSITS',
        'deposit',
        `Auto-verified ${summary.processed} deposits (${summary.approvedCount} approved, ${summary.rejectedCount} rejected)`
      );
      saveDb(db);
    }
    res.json({
      ...summary,
      deposits: (db.deposits || []).map((d, i) => toAdminDeposit(db, d, i)),
      autoVerifyDeposits: db.appSettings?.autoVerifyDeposits === true,
    });
  });

  app.patch('/api/admin/deposits/auto-verify-config', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const enabled = Boolean(req.body?.enabled);
    db.appSettings.autoVerifyDeposits = enabled;
    let summary = { processed: 0, approvedCount: 0, rejectedCount: 0 };
    if (enabled) {
      summary = runAutoVerifyPendingDeposits(db);
    }
    recordAuditLog(db, adminSession, 'TOGGLE_AUTO_VERIFY', 'settings', `Auto-verify deposits set to ${enabled}`);
    saveDb(db);
    res.json({
      autoVerifyDeposits: enabled,
      summary,
      deposits: (db.deposits || []).map((d, i) => toAdminDeposit(db, d, i)),
    });
  });

  app.post('/api/admin/deposits/test-request', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const targetUser =
      db.users.find(
        (u) => u.role !== 'admin' && (u.id === req.body?.playerId || u.playerUid === req.body?.playerUid)
      ) || db.users.find((u) => u.role !== 'admin' && u.status === 'Active');

    if (!targetUser) {
      res.status(404).json({ error: 'No active player found for test payment request.' });
      return;
    }

    const coinAmount = Math.max(1, Math.floor(Number(req.body?.coinAmount) || 100));
    const amount = Math.max(1, Number(req.body?.amount) || 10);
    const utrRef = String(req.body?.utrRef || '').replace(/\s+/g, '');
    const method = String(req.body?.method || 'UPI QR').trim() || 'UPI QR';
    const screenshotDataUrl = req.body?.screenshotDataUrl;

    if (!utrRef || utrRef.length < 6) {
      res.status(400).json({ error: 'Valid UTR / Transaction ID (min 6 characters) is required.' });
      return;
    }

    const duplicate = (db.deposits || []).some(
      (d) =>
        (d.status === 'Pending' || d.status === 'Approved') &&
        String(d.utr || '').replace(/\s+/g, '') === utrRef
    );
    if (duplicate) {
      res.status(409).json({ error: 'This UTR / Transaction ID has already been submitted or credited.' });
      return;
    }

    if (screenshotDataUrl && !isSafeImageSource(screenshotDataUrl)) {
      res.status(400).json({ error: 'Invalid screenshot format. Please upload JPG, PNG, or WEBP.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const newDeposit: UnifiedDeposit = {
      id: `dep-${Date.now()}`,
      code: `DEP-${5500 + db.deposits.length + 1}`,
      userId: targetUser.id,
      playerUid: targetUser.playerUid,
      username: targetUser.username,
      amount,
      coinAmount,
      coins: coinAmount,
      method,
      utr: utrRef,
      screenshotUrl: screenshotDataUrl ? String(screenshotDataUrl).trim() : undefined,
      status: 'Pending',
      createdAt: nowIso,
    };

    db.deposits.unshift(newDeposit);
    db.transactions.unshift({
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      userId: targetUser.id,
      type: 'ADD_COINS',
      amount: coinAmount,
      title: `Add Coins via ${method}`,
      upiOrRef: utrRef,
      screenshotUrl: newDeposit.screenshotUrl,
      status: 'PENDING',
      createdAt: nowIso,
    });
    recordAuditLog(
      db,
      adminSession,
      'CREATE_TEST_DEPOSIT',
      'deposit',
      `Created test deposit ${newDeposit.code} (${coinAmount} coins / ₹${amount}) for ${targetUser.username}`,
      newDeposit.id
    );
    saveDb(db);
    res.status(201).json({ deposit: toAdminDeposit(db, newDeposit, 0) });
  });

  app.patch('/api/admin/deposits/:id', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const dIdx = db.deposits.findIndex((d) => d.id === req.params.id);
    if (dIdx === -1) {
      res.status(404).json({ error: 'Deposit request not found.' });
      return;
    }
    const deposit = db.deposits[dIdx];
    if (deposit.status !== 'Pending' || deposit.creditedAt) {
      res.status(400).json({ error: `This deposit request has already been ${deposit.status}.` });
      return;
    }

    const nextStatus =
      req.body?.status === 'SUCCESS' ? 'SUCCESS' : req.body?.status === 'REJECTED' ? 'REJECTED' : null;
    if (!nextStatus) {
      res.status(400).json({ error: 'Invalid status. Expected "SUCCESS" or "REJECTED".' });
      return;
    }

    const normalizedUtr = String(deposit.utr || '').replace(/\s+/g, '');
    if (nextStatus === 'SUCCESS') {
      const duplicateApproved = db.deposits.some(
        (other) =>
          other.id !== deposit.id &&
          other.status === 'Approved' &&
          String(other.utr || '').replace(/\s+/g, '') === normalizedUtr
      );
      if (duplicateApproved) {
        res.status(409).json({
          error: `Duplicate UTR blocked: UTR ${deposit.utr} has already been approved and credited.`,
        });
        return;
      }
    }

    const nowIso = new Date().toISOString();
    const rejectionReason = String(req.body?.rejectionReason || '').trim();
    const note = String(req.body?.adminNote || '').trim();

    if (nextStatus === 'SUCCESS') {
      const coinsToCredit = deposit.coinAmount ?? deposit.coins ?? deposit.amount;
      const user = db.users.find((u) => u.id === deposit.userId);
      if (!user) {
        res.status(404).json({ error: 'Associated player account not found.' });
        return;
      }
      deposit.status = 'Approved';
      deposit.processedAt = nowIso;
      deposit.creditedAt = nowIso;
      deposit.coinsCredited = coinsToCredit;
      deposit.adminNote = note || `UTR verified and ${coinsToCredit} coins credited by Admin`;
      user.depositedBalance = Number(((user.depositedBalance || 0) + coinsToCredit).toFixed(2));
      syncUserBalances(user);
      syncDepositTxStatus(db, deposit, 'SUCCESS');
    } else {
      deposit.status = 'Rejected';
      deposit.processedAt = nowIso;
      deposit.rejectionReason = rejectionReason || note || 'UTR mismatch or payment not received';
      deposit.adminNote = deposit.rejectionReason;
      syncDepositTxStatus(db, deposit, 'REJECTED');
    }

    recordAuditLog(
      db,
      adminSession,
      nextStatus === 'SUCCESS' ? 'APPROVE_DEPOSIT' : 'REJECT_DEPOSIT',
      'deposit',
      `${deposit.status} deposit ${deposit.code || deposit.id} (UTR ${deposit.utr})`,
      deposit.id
    );
    saveDb(db);
    res.json({ deposit: toAdminDeposit(db, deposit, dIdx) });
  });

  // 6B. PAYMENT SETTINGS
  app.get('/api/admin/payment-settings', requireAdmin, (_req: Request, res: Response) => {
    const db = loadDb();
    res.json({ paymentSettings: db.paymentSettings });
  });

  app.put('/api/admin/payment-settings', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const current = db.paymentSettings || { ...DEFAULT_PAYMENT_SETTINGS };

    let nextQr = current.qrImageDataUrl;
    if (req.body?.qrImageDataUrl !== undefined) {
      const rawQr = String(req.body.qrImageDataUrl || '').trim();
      if (!rawQr) {
        nextQr = undefined;
      } else if (!isSafeImageSource(rawQr)) {
        res.status(400).json({ error: 'QR image must be a valid JPG, PNG, WEBP image or https:// URL.' });
        return;
      } else {
        nextQr = rawQr;
      }
    }

    const minAddCoins = Math.max(1, Math.floor(Number(req.body?.minAddCoins ?? current.minAddCoins) || 1));
    const maxAddCoins = Math.max(
      minAddCoins,
      Math.floor(Number(req.body?.maxAddCoins ?? current.maxAddCoins) || minAddCoins)
    );
    const coinsPerRupee = Math.max(1, Number(req.body?.coinsPerRupee ?? current.coinsPerRupee) || 1);
    const upiId = String(req.body?.upiId ?? current.upiId).trim() || current.upiId;
    const merchantName = String(req.body?.merchantName ?? current.merchantName).trim() || current.merchantName;

    const next: PaymentSettings = {
      upiEnabled: typeof req.body?.upiEnabled === 'boolean' ? req.body.upiEnabled : current.upiEnabled,
      upiId,
      merchantName,
      qrImageDataUrl: nextQr,
      pageTitle: String(req.body?.pageTitle ?? current.pageTitle).trim() || current.pageTitle,
      pageSubtitle: String(req.body?.pageSubtitle ?? current.pageSubtitle).trim() || current.pageSubtitle,
      paymentInstructions:
        String(req.body?.paymentInstructions ?? current.paymentInstructions).trim() || current.paymentInstructions,
      confirmationInstructions:
        String(req.body?.confirmationInstructions ?? current.confirmationInstructions).trim() ||
        current.confirmationInstructions,
      supportContact:
        String(req.body?.supportContact ?? current.supportContact).trim() || current.supportContact,
      minAddCoins,
      maxAddCoins,
      coinsPerRupee,
      showQrCode: typeof req.body?.showQrCode === 'boolean' ? req.body.showQrCode : current.showQrCode,
      showPayNowButton:
        typeof req.body?.showPayNowButton === 'boolean' ? req.body.showPayNowButton : current.showPayNowButton,
      showDownloadQrButton:
        typeof req.body?.showDownloadQrButton === 'boolean'
          ? req.body.showDownloadQrButton
          : current.showDownloadQrButton,
      updatedAt: new Date().toISOString(),
    };

    db.paymentSettings = next;
    db.appSettings.merchantUpiId = next.upiId;
    db.appSettings.upiLabel = next.merchantName;
    db.appSettings.minAddCoins = next.minAddCoins;
    db.appSettings.maxAddCoins = next.maxAddCoins;
    db.appSettings.coinsPerRupee = next.coinsPerRupee;
    db.appSettings.customQrUrl = next.qrImageDataUrl || '';
    db.appSettings.upiInstructions = next.paymentInstructions;

    recordAuditLog(db, adminSession, 'UPDATE_PAYMENT_SETTINGS', 'settings', `Updated UPI payment settings (${next.upiId})`);
    saveDb(db);
    broadcastLiveEvent({ type: 'settings:updated', appSettings: db.appSettings });
    res.json({ paymentSettings: next });
  });

  app.get('/api/payment-settings', (_req: Request, res: Response) => {
    const db = loadDb();
    res.json({ paymentSettings: db.paymentSettings });
  });

  // 7. USER PANEL APP CONTROL SETTINGS
  app.get('/api/admin/settings', requireAdmin, (_req: Request, res: Response) => {
    const db = loadDb();
    res.json({ settings: db.appSettings });
  });

  app.put('/api/admin/settings', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const current = db.appSettings;
    const nextTelegram = String(req.body?.supportTelegram ?? current.supportTelegram).trim();
    if (nextTelegram && !isSafeHttpUrl(nextTelegram)) {
      res.status(400).json({ error: 'Support Telegram link must start with https:// or http://' });
      return;
    }

    const nextMinWd =
      req.body?.minWithdrawal !== undefined
        ? Math.max(1, Number(req.body.minWithdrawal) || 1)
        : current.minWithdrawal || 20;
    const nextMaxWd = Math.max(
      nextMinWd,
      req.body?.maxWithdrawal !== undefined
        ? Number(req.body.maxWithdrawal) || nextMinWd
        : current.maxWithdrawal ?? 50000
    );

    const nextMinAdd =
      req.body?.minAddCoins !== undefined
        ? Math.max(1, Number(req.body.minAddCoins) || 1)
        : current.minAddCoins ?? db.paymentSettings.minAddCoins ?? 10;
    const nextMaxAdd = Math.max(
      nextMinAdd,
      req.body?.maxAddCoins !== undefined
        ? Number(req.body.maxAddCoins) || nextMinAdd
        : current.maxAddCoins ?? db.paymentSettings.maxAddCoins ?? 10000
    );

    const nextMinAge =
      req.body?.minAgeRequirement !== undefined
        ? getConfiguredMinAge(req.body.minAgeRequirement)
        : current.minAgeRequirement ?? null;
    if (
      req.body?.minAgeRequirement !== undefined &&
      req.body.minAgeRequirement !== null &&
      req.body.minAgeRequirement !== '' &&
      nextMinAge === null
    ) {
      res.status(400).json({ error: 'Minimum age requirement must be a positive whole number or left blank.' });
      return;
    }

    const nextPaymentMinAge =
      req.body?.paymentMinAge !== undefined
        ? getConfiguredMinAge(req.body.paymentMinAge)
        : current.paymentMinAge ?? null;
    if (
      req.body?.paymentMinAge !== undefined &&
      req.body.paymentMinAge !== null &&
      req.body.paymentMinAge !== '' &&
      nextPaymentMinAge === null
    ) {
      res.status(400).json({ error: 'Payment minimum age requirement must be a positive whole number or left blank.' });
      return;
    }

    const nextTermsContent =
      req.body?.termsContent !== undefined
        ? String(req.body.termsContent).trim().slice(0, 6000) || DEFAULT_TERMS_CONTENT
        : current.termsContent || DEFAULT_TERMS_CONTENT;
    const nextPrivacyContent =
      req.body?.privacyPolicyContent !== undefined
        ? String(req.body.privacyPolicyContent).trim().slice(0, 10000) || DEFAULT_PRIVACY_POLICY_CONTENT
        : current.privacyPolicyContent || DEFAULT_PRIVACY_POLICY_CONTENT;
    const nextTermsVersion =
      req.body?.termsVersion !== undefined
        ? String(req.body.termsVersion).trim().slice(0, 32) || current.termsVersion || '1.0'
        : current.termsVersion || '1.0';
    const nextPrivacyVersion =
      req.body?.privacyVersion !== undefined
        ? String(req.body.privacyVersion).trim().slice(0, 32) || current.privacyVersion || '1.0'
        : current.privacyVersion || '1.0';
    const nowIso = new Date().toISOString();

    const next: AppControlSettings = {
      ...current,
      maintenanceMode:
        typeof req.body?.maintenanceMode === 'boolean' ? req.body.maintenanceMode : current.maintenanceMode,
      maintenanceMessage:
        req.body?.maintenanceMessage !== undefined
          ? String(req.body.maintenanceMessage).trim().slice(0, 300) || DEFAULT_APP_SETTINGS.maintenanceMessage
          : current.maintenanceMessage,
      registrationsEnabled:
        typeof req.body?.registrationsEnabled === 'boolean'
          ? req.body.registrationsEnabled
          : current.registrationsEnabled,
      guestLoginEnabled:
        typeof req.body?.guestLoginEnabled === 'boolean'
          ? req.body.guestLoginEnabled
          : current.guestLoginEnabled ?? true,
      minWithdrawal: nextMinWd,
      maxWithdrawal: nextMaxWd,
      minAddCoins: nextMinAdd,
      maxAddCoins: nextMaxAdd,
      coinsPerRupee:
        req.body?.coinsPerRupee !== undefined
          ? Math.max(1, Number(req.body.coinsPerRupee) || 1)
          : current.coinsPerRupee ?? 1,
      merchantUpiId: String(req.body?.merchantUpiId ?? current.merchantUpiId).trim() || current.merchantUpiId,
      upiLabel: String(req.body?.upiLabel ?? current.upiLabel).trim() || current.upiLabel,
      supportEmail: String(req.body?.supportEmail ?? current.supportEmail).trim() || current.supportEmail,
      supportTelegram: nextTelegram || current.supportTelegram,
      referralFriendBonus: Math.max(0, Number(req.body?.referralFriendBonus ?? current.referralFriendBonus) || 0),
      referralOwnerBonus: Math.max(0, Number(req.body?.referralOwnerBonus ?? current.referralOwnerBonus) || 0),
      promoChallengeReward: Math.max(0, Number(req.body?.promoChallengeReward ?? current.promoChallengeReward) || 0),
      autoVerifyDeposits:
        typeof req.body?.autoVerifyDeposits === 'boolean'
          ? req.body.autoVerifyDeposits
          : current.autoVerifyDeposits ?? false,
      aboutContent:
        req.body?.aboutContent !== undefined
          ? String(req.body.aboutContent).trim().slice(0, 4000) || DEFAULT_ABOUT_CONTENT
          : current.aboutContent || DEFAULT_ABOUT_CONTENT,
      termsContent: nextTermsContent,
      privacyPolicyContent: nextPrivacyContent,
      termsVersion: nextTermsVersion,
      privacyVersion: nextPrivacyVersion,
      termsUpdatedAt:
        nextTermsContent !== current.termsContent || nextTermsVersion !== current.termsVersion
          ? nowIso
          : current.termsUpdatedAt,
      privacyUpdatedAt:
        nextPrivacyContent !== current.privacyPolicyContent || nextPrivacyVersion !== current.privacyVersion
          ? nowIso
          : current.privacyUpdatedAt,
      minAgeRequirement: nextMinAge,
      paymentMinAge: nextPaymentMinAge,
    };

    db.appSettings = next;
    db.paymentSettings.upiId = next.merchantUpiId;
    db.paymentSettings.merchantName = next.upiLabel;
    db.paymentSettings.minAddCoins = next.minAddCoins ?? db.paymentSettings.minAddCoins;
    db.paymentSettings.maxAddCoins = next.maxAddCoins ?? db.paymentSettings.maxAddCoins;
    db.paymentSettings.coinsPerRupee = next.coinsPerRupee ?? db.paymentSettings.coinsPerRupee;
    db.paymentSettings.updatedAt = nowIso;

    recordAuditLog(db, adminSession, 'UPDATE_APP_SETTINGS', 'settings', 'Updated User App Control settings');
    saveDb(db);
    broadcastLiveEvent({ type: 'settings:updated', appSettings: db.appSettings });
    res.json({ settings: next });
  });

  app.get('/api/legal', (_req: Request, res: Response) => {
    const db = loadDb();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      aboutContent: db.appSettings?.aboutContent || DEFAULT_ABOUT_CONTENT,
      termsContent: db.appSettings?.termsContent || DEFAULT_TERMS_CONTENT,
      termsVersion: db.appSettings?.termsVersion || '1.0',
      termsUpdatedAt: db.appSettings?.termsUpdatedAt || null,
      privacyPolicyContent: db.appSettings?.privacyPolicyContent || DEFAULT_PRIVACY_POLICY_CONTENT,
      privacyVersion: db.appSettings?.privacyVersion || '1.0',
      privacyUpdatedAt: db.appSettings?.privacyUpdatedAt || null,
      minAgeRequirement: getConfiguredMinAge(db.appSettings?.minAgeRequirement),
      paymentMinAge: getConfiguredMinAge(db.appSettings?.paymentMinAge),
    });
  });

  // 8. HERO BANNERS MANAGEMENT
  app.get('/api/admin/banners', requireAdmin, (_req: Request, res: Response) => {
    const db = loadDb();
    res.json({ banners: db.banners || [] });
  });

  app.post('/api/admin/banners', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const imageUrl = String(req.body?.imageUrl || '').trim();
    if (!isSafeHttpUrl(imageUrl)) {
      res.status(400).json({ error: 'Valid banner image https:// URL is required.' });
      return;
    }
    const item: BannerItem = {
      id: `bnr-${Date.now()}`,
      imageUrl,
      badgeText: String(req.body?.badgeText || '').trim() || undefined,
      title: String(req.body?.title || '').trim() || undefined,
      subtitle: String(req.body?.subtitle || '').trim() || undefined,
      targetMatchId: String(req.body?.targetMatchId || '').trim() || undefined,
      active: req.body?.active !== false,
    };
    db.banners = [item, ...(db.banners || [])];
    recordAuditLog(db, adminSession, 'CREATE_BANNER', 'banner', `Added banner: ${item.title || item.id}`, item.id);
    saveDb(db);
    res.status(201).json({ banner: item });
  });

  app.patch('/api/admin/banners/:id', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const banner = (db.banners || []).find((b) => b.id === req.params.id);
    if (!banner) {
      res.status(404).json({ error: 'Banner not found.' });
      return;
    }
    if (req.body?.imageUrl !== undefined) {
      if (!isSafeHttpUrl(req.body.imageUrl)) {
        res.status(400).json({ error: 'Banner image URL must be a valid https:// or http:// URL.' });
        return;
      }
      banner.imageUrl = String(req.body.imageUrl).trim();
    }
    if (req.body?.badgeText !== undefined) banner.badgeText = String(req.body.badgeText).trim() || undefined;
    if (req.body?.title !== undefined) banner.title = String(req.body.title).trim() || undefined;
    if (req.body?.subtitle !== undefined) banner.subtitle = String(req.body.subtitle).trim() || undefined;
    if (req.body?.targetMatchId !== undefined) banner.targetMatchId = String(req.body.targetMatchId).trim() || undefined;
    if (typeof req.body?.active === 'boolean') banner.active = req.body.active;

    recordAuditLog(db, adminSession, 'UPDATE_BANNER', 'banner', `Updated banner: ${banner.title || banner.id}`, banner.id);
    saveDb(db);
    res.json({ banner });
  });

  app.delete('/api/admin/banners/:id', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    db.banners = (db.banners || []).filter((b) => b.id !== req.params.id);
    recordAuditLog(db, adminSession, 'DELETE_BANNER', 'banner', `Deleted banner ${req.params.id}`, req.params.id);
    saveDb(db);
    res.json({ deletedId: req.params.id });
  });

  // 9. TOURNAMENT CATEGORIES MANAGEMENT
  app.get('/api/admin/categories', requireAdmin, (_req: Request, res: Response) => {
    const db = loadDb();
    res.setHeader('Cache-Control', 'no-store');
    res.json({ categories: db.categories || [] });
  });

  app.post('/api/admin/categories', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const title = String(req.body?.title || '').trim();
    if (!title) {
      res.status(400).json({ error: 'Category title is required.' });
      return;
    }
    const slug =
      String(req.body?.slug || '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '') ||
      title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    const artVariant = (['battle', 'headshot', 'yellow', 'promo'].includes(req.body?.artVariant)
      ? req.body.artVariant
      : 'battle') as TournamentCategory['artVariant'];

    const rawBannerUrl = String(req.body?.bannerUrl || '').trim();
    if (rawBannerUrl && !isSafeHttpUrl(rawBannerUrl)) {
      res.status(400).json({ error: 'Category banner URL must start with https:// or http://' });
      return;
    }
    if (req.body?.gameRule !== undefined && typeof req.body.gameRule !== 'string') {
      res.status(400).json({ error: 'gameRule must be a string.' });
      return;
    }
    const rawGameRule = typeof req.body?.gameRule === 'string' ? req.body.gameRule.trim().slice(0, 8000) : '';

    const item: TournamentCategory = {
      id: `cat-${Date.now()}`,
      slug,
      title: title.toUpperCase(),
      shortTag: String(req.body?.shortTag || 'Custom Room').trim(),
      accentGradient:
        String(req.body?.accentGradient || '').trim() || 'from-amber-500/80 via-orange-600/60 to-zinc-950',
      artVariant,
      badgeLabel: String(req.body?.badgeLabel || 'FREE FIRE INDIA').trim().toUpperCase(),
      isPrivateContest: Boolean(req.body?.isPrivateContest),
      bannerUrl: rawBannerUrl || undefined,
      gameRule: rawGameRule || undefined,
    };
    db.categories = [...(db.categories || []), item];
    recordAuditLog(db, adminSession, 'CREATE_CATEGORY', 'category', `Created category ${item.title} (${item.slug})`, item.id);
    saveDb(db);
    broadcastLiveEvent({ type: 'categories:updated', categories: db.categories });
    res.status(201).json({ category: item });
  });

  app.put('/api/admin/categories/:id', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const cat = (db.categories || []).find((c) => c.id === req.params.id);
    if (!cat) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    if (req.body?.title !== undefined) {
      const t = String(req.body.title).trim();
      if (!t) {
        res.status(400).json({ error: 'Category title cannot be empty.' });
        return;
      }
      cat.title = t.toUpperCase();
    }
    if (req.body?.slug !== undefined) {
      const cleanSlug = String(req.body.slug)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '');
      if (cleanSlug) cat.slug = cleanSlug;
    }
    if (req.body?.shortTag !== undefined) cat.shortTag = String(req.body.shortTag).trim();
    if (req.body?.badgeLabel !== undefined) cat.badgeLabel = String(req.body.badgeLabel).trim().toUpperCase();
    if (req.body?.accentGradient !== undefined) {
      const g = String(req.body.accentGradient).trim();
      if (g) cat.accentGradient = g;
    }
    if (['battle', 'headshot', 'yellow', 'promo'].includes(req.body?.artVariant)) {
      cat.artVariant = req.body.artVariant;
    }
    if (typeof req.body?.isPrivateContest === 'boolean') cat.isPrivateContest = req.body.isPrivateContest;
    if (req.body?.bannerUrl !== undefined) {
      const rawBannerUrl = String(req.body.bannerUrl || '').trim();
      if (!rawBannerUrl) {
        delete cat.bannerUrl;
      } else if (!isSafeHttpUrl(rawBannerUrl)) {
        res.status(400).json({ error: 'Category banner URL must start with https:// or http://' });
        return;
      } else {
        cat.bannerUrl = rawBannerUrl;
      }
    }
    if (req.body?.gameRule !== undefined) {
      if (typeof req.body.gameRule !== 'string') {
        res.status(400).json({ error: 'gameRule must be a string.' });
        return;
      }
      const rawGameRule = req.body.gameRule.trim().slice(0, 8000);
      if (!rawGameRule) {
        delete cat.gameRule;
      } else {
        cat.gameRule = rawGameRule;
      }
    }
    recordAuditLog(db, adminSession, 'UPDATE_CATEGORY', 'category', `Updated category ${cat.title} (${cat.slug})`, cat.id);
    saveDb(db);
    broadcastLiveEvent({ type: 'categories:updated', categories: db.categories });
    if (req.body?.gameRule !== undefined) {
      broadcastLiveEvent({ type: 'matches:updated' });
    }
    res.json({ category: cat });
  });

  app.delete('/api/admin/categories/:id', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    db.categories = (db.categories || []).filter((c) => c.id !== req.params.id);
    recordAuditLog(db, adminSession, 'DELETE_CATEGORY', 'category', `Deleted category ${req.params.id}`, req.params.id);
    saveDb(db);
    broadcastLiveEvent({ type: 'categories:updated', categories: db.categories });
    res.json({ deletedId: req.params.id });
  });

  // 10. ANNOUNCEMENTS
  app.get('/api/admin/announcements', requireAdmin, (_req: Request, res: Response) => {
    const db = loadDb();
    res.json({ announcements: db.announcements || [] });
  });

  app.post('/api/admin/announcements', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const title = String(req.body?.title || '').trim();
    const body = String(req.body?.body || '').trim();
    if (!title || !body) {
      res.status(400).json({ error: 'Announcement title and message are required.' });
      return;
    }
    const item: AnnouncementItem = {
      id: `ann-${Date.now()}`,
      title,
      body,
      category: String(req.body?.category || 'General').trim(),
      date: new Date().toISOString().slice(0, 10),
      pinned: Boolean(req.body?.pinned),
    };
    db.announcements = [item, ...(db.announcements || [])];
    recordAuditLog(db, adminSession, 'CREATE_ANNOUNCEMENT', 'announcement', `Published notice: ${title}`, item.id);
    saveDb(db);
    res.status(201).json({ announcement: item });
  });

  app.patch('/api/admin/announcements/:id', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const item = (db.announcements || []).find((a) => a.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Announcement not found.' });
      return;
    }
    if (req.body?.title !== undefined) item.title = String(req.body.title).trim() || item.title;
    if (req.body?.body !== undefined) item.body = String(req.body.body).trim() || item.body;
    if (req.body?.category !== undefined) item.category = String(req.body.category).trim();
    if (typeof req.body?.pinned === 'boolean') item.pinned = req.body.pinned;
    recordAuditLog(db, adminSession, 'UPDATE_ANNOUNCEMENT', 'announcement', `Updated notice: ${item.title}`, item.id);
    saveDb(db);
    res.json({ announcement: item });
  });

  app.delete('/api/admin/announcements/:id', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    db.announcements = (db.announcements || []).filter((a) => a.id !== req.params.id);
    recordAuditLog(db, adminSession, 'DELETE_ANNOUNCEMENT', 'announcement', `Deleted announcement ${req.params.id}`, req.params.id);
    saveDb(db);
    res.json({ deletedId: req.params.id });
  });

  // 11. PUSH NOTIFICATIONS
  app.get('/api/admin/notifications', requireAdmin, (_req: Request, res: Response) => {
    const db = loadDb();
    res.json({ notifications: db.notifications || [] });
  });

  app.post('/api/admin/notifications', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const title = String(req.body?.title || '').trim();
    const body = String(req.body?.body || '').trim();
    const targetUserId = String(req.body?.targetUserId || '').trim() || undefined;
    if (!title || !body) {
      res.status(400).json({ error: 'Notification title and message are required.' });
      return;
    }
    const item: AppNotification = {
      id: `notif-${Date.now()}`,
      title,
      body,
      targetUserId,
      createdAt: new Date().toISOString(),
    };
    db.notifications = [item, ...(db.notifications || [])];
    recordAuditLog(db, adminSession, 'SEND_NOTIFICATION', 'notification', `Sent push alert "${title}"`, item.id);
    saveDb(db);
    res.status(201).json({ notification: item });
  });

  app.delete('/api/admin/notifications/:id', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    db.notifications = (db.notifications || []).filter((n) => n.id !== req.params.id);
    recordAuditLog(db, adminSession, 'DELETE_NOTIFICATION', 'notification', `Deleted notification ${req.params.id}`, req.params.id);
    saveDb(db);
    res.json({ deletedId: req.params.id });
  });

  // 12. YT SHORTS PROMO SUBMISSIONS
  app.get('/api/admin/promos', requireAdmin, (_req: Request, res: Response) => {
    const db = loadDb();
    const promos = (db.promoSubmissions || []).map((p) => {
      const user = db.users.find((u) => u.id === p.userId || u.playerUid === p.userId);
      return {
        ...p,
        playerName: p.playerName || (user ? `${user.firstName} ${user.lastName}`.trim() || user.username : p.userId),
        playerUid: p.playerUid || user?.playerUid,
      };
    });
    res.json({ promos });
  });

  app.patch('/api/admin/promos/:id', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const promo = (db.promoSubmissions || []).find((p) => p.id === req.params.id);
    if (!promo) {
      res.status(404).json({ error: 'Promo submission not found.' });
      return;
    }
    const nextStatus =
      req.body?.status === 'APPROVED' ? 'APPROVED' : req.body?.status === 'REJECTED' ? 'REJECTED' : null;
    if (!nextStatus) {
      res.status(400).json({ error: 'Invalid status. Expected "APPROVED" or "REJECTED".' });
      return;
    }
    if (promo.status === 'APPROVED' || promo.creditedAt) {
      res.status(400).json({ error: 'Promo submission has already been approved and credited.' });
      return;
    }

    const rewardAmount =
      nextStatus === 'APPROVED'
        ? Math.max(0, Math.round(Number(req.body?.rewardAmount ?? db.appSettings?.promoChallengeReward ?? 250) || 0))
        : 0;

    const nowIso = new Date().toISOString();
    promo.status = nextStatus;
    promo.rewardAmount = rewardAmount;
    promo.adminNote = String(req.body?.adminNote || '').trim() || undefined;
    promo.processedAt = nowIso;

    if (nextStatus === 'APPROVED' && rewardAmount > 0 && !promo.creditedAt) {
      const user = db.users.find((u) => u.id === promo.userId || u.playerUid === promo.userId);
      if (user) {
        promo.creditedAt = nowIso;
        user.depositedBalance = Number(((user.depositedBalance || 0) + rewardAmount).toFixed(2));
        syncUserBalances(user);
        db.transactions.unshift({
          id: `tx-${crypto.randomUUID().slice(0, 8)}`,
          userId: user.id,
          type: 'BONUS',
          amount: rewardAmount,
          title: `YT Shorts Promo Reward (${promo.channelName})`,
          upiOrRef: `PROMO-${promo.id}`,
          status: 'SUCCESS',
          createdAt: nowIso,
        });
      }
    }

    recordAuditLog(
      db,
      adminSession,
      nextStatus === 'APPROVED' ? 'APPROVE_PROMO' : 'REJECT_PROMO',
      'promo',
      `${nextStatus} promo ${promo.id} (${promo.channelName}) — reward ₹${rewardAmount}`,
      promo.id
    );
    saveDb(db);
    res.json({ promo });
  });

  // 13. CUSTOMER SUPPORT TICKETS
  app.get('/api/admin/tickets', requireAdmin, (_req: Request, res: Response) => {
    const db = loadDb();
    const tickets = (db.tickets || []).map((t) => {
      const user = db.users.find((u) => u.id === t.userId);
      return {
        ...t,
        playerUid: t.playerUid || user?.playerUid,
      };
    });
    res.json({ tickets });
  });

  app.patch('/api/admin/tickets/:id', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const ticket = (db.tickets || []).find((t) => t.id === req.params.id);
    if (!ticket) {
      res.status(404).json({ error: 'Support ticket not found.' });
      return;
    }
    if (req.body?.adminReply !== undefined) {
      ticket.adminReply = String(req.body.adminReply).trim().slice(0, 2000);
    }
    if (req.body?.status === 'Open' || req.body?.status === 'Resolved') {
      ticket.status = req.body.status;
    }
    ticket.updatedAt = new Date().toISOString();

    recordAuditLog(
      db,
      adminSession,
      'UPDATE_TICKET',
      'ticket',
      `Updated ticket ${ticket.id} (${ticket.subject}) -> ${ticket.status}`,
      ticket.id
    );
    saveDb(db);
    res.json({ ticket });
  });

  // 14. PLAYER FEEDBACK MODERATION
  app.get('/api/admin/feedbacks', requireAdmin, (_req: Request, res: Response) => {
    const db = loadDb();
    res.json({ feedbacks: db.feedbacks || [] });
  });

  app.delete('/api/admin/feedbacks/:id', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    db.feedbacks = (db.feedbacks || []).filter((f) => f.id !== req.params.id);
    recordAuditLog(db, adminSession, 'DELETE_FEEDBACK', 'feedback', `Removed feedback ${req.params.id}`, req.params.id);
    saveDb(db);
    broadcastLiveEvent({ type: 'feedback:created', feedbacks: db.feedbacks });
    res.json({ deletedId: req.params.id });
  });

  // 15. LEADERBOARD MANAGEMENT
  app.get('/api/admin/leaderboard', requireAdmin, (_req: Request, res: Response) => {
    const db = loadDb();
    res.json({ leaderboard: db.leaderboard || [] });
  });

  app.post('/api/admin/leaderboard/sync', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    syncLeaderboardWithUsers(db, true);
    recordAuditLog(db, adminSession, 'SYNC_LEADERBOARD', 'leaderboard', 'Synced leaderboard with active players');
    saveDb(db);
    broadcastLiveEvent({ type: 'leaderboard:updated', leaderboard: db.leaderboard });
    res.json({ leaderboard: db.leaderboard });
  });

  app.post('/api/admin/leaderboard', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const username = String(req.body?.username || '').trim().slice(0, 40);
    const gameId = String(req.body?.gameId || username).trim().slice(0, 40);
    if (!username) {
      res.status(400).json({ error: 'Username is required.' });
      return;
    }
    const matches = Math.max(0, Math.floor(Number(req.body?.matches) || 0));
    const kills = Math.max(0, Math.floor(Number(req.body?.kills) || 0));
    const winnings = Math.max(0, Math.round(Number(req.body?.winnings) || 0));

    const existing = db.leaderboard.find((e) => e.username.toLowerCase() === username.toLowerCase());
    if (existing) {
      existing.gameId = gameId;
      existing.matches = matches;
      existing.kills = kills;
      existing.winnings = winnings;
    } else {
      db.leaderboard.push({
        rank: db.leaderboard.length + 1,
        username,
        playerUid: req.body?.playerUid ? String(req.body.playerUid).trim() : undefined,
        gameId,
        matches,
        kills,
        winnings,
      });
    }
    db.leaderboard.sort((a, b) => b.winnings - a.winnings || b.kills - a.kills || b.matches - a.matches);
    db.leaderboard = db.leaderboard.map((e, i) => ({ ...e, rank: i + 1 }));

    recordAuditLog(db, adminSession, 'UPSERT_LEADERBOARD', 'leaderboard', `Updated leaderboard entry ${username} (₹${winnings})`);
    saveDb(db);
    broadcastLiveEvent({ type: 'leaderboard:updated', leaderboard: db.leaderboard });
    res.json({ leaderboard: db.leaderboard });
  });

  app.patch('/api/admin/leaderboard/:username', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const target = decodeURIComponent(req.params.username).toLowerCase();
    const entry = db.leaderboard.find((e) => e.username.toLowerCase() === target);
    if (!entry) {
      res.status(404).json({ error: 'Leaderboard entry not found.' });
      return;
    }
    if (req.body?.gameId !== undefined) entry.gameId = String(req.body.gameId).trim().slice(0, 40) || entry.gameId;
    if (req.body?.matches !== undefined) entry.matches = Math.max(0, Math.floor(Number(req.body.matches) || 0));
    if (req.body?.kills !== undefined) entry.kills = Math.max(0, Math.floor(Number(req.body.kills) || 0));
    if (req.body?.winnings !== undefined) entry.winnings = Math.max(0, Math.round(Number(req.body.winnings) || 0));

    db.leaderboard.sort((a, b) => b.winnings - a.winnings || b.kills - a.kills || b.matches - a.matches);
    db.leaderboard = db.leaderboard.map((e, i) => ({ ...e, rank: i + 1 }));

    recordAuditLog(db, adminSession, 'EDIT_LEADERBOARD', 'leaderboard', `Edited leaderboard entry ${entry.username}`);
    saveDb(db);
    broadcastLiveEvent({ type: 'leaderboard:updated', leaderboard: db.leaderboard });
    res.json({ leaderboard: db.leaderboard });
  });

  app.delete('/api/admin/leaderboard/:username', requireAdmin, (req: Request, res: Response) => {
    const adminSession = (req as Request & { adminSession: ActiveSession }).adminSession;
    const db = loadDb();
    const target = decodeURIComponent(req.params.username).toLowerCase();
    const beforeLen = db.leaderboard.length;
    db.leaderboard = db.leaderboard.filter((e) => e.username.toLowerCase() !== target);
    if (db.leaderboard.length === beforeLen) {
      res.status(404).json({ error: 'Leaderboard entry not found.' });
      return;
    }
    db.leaderboard = db.leaderboard.map((e, i) => ({ ...e, rank: i + 1 }));
    recordAuditLog(db, adminSession, 'REMOVE_LEADERBOARD', 'leaderboard', `Removed ${target} from leaderboard`);
    saveDb(db);
    broadcastLiveEvent({ type: 'leaderboard:updated', leaderboard: db.leaderboard });
    res.json({ leaderboard: db.leaderboard });
  });

  // ============================================================================
  // UNIFIED USER PANEL & PLAYER ROUTES
  // ============================================================================

  app.post('/api/auth/register', (req: Request, res: Response) => {
    const db = loadDb();
    if (db.appSettings?.maintenanceMode) {
      res.status(503).json({ error: db.appSettings.maintenanceMessage || 'App is currently under maintenance.' });
      return;
    }
    if (db.appSettings && db.appSettings.registrationsEnabled === false) {
      res.status(403).json({ error: 'New player registrations are temporarily paused by Admin.' });
      return;
    }

    const {
      fullName,
      firstName,
      lastName,
      username,
      countryCode,
      mobile,
      email,
      referralCode,
      password,
      dateOfBirth,
      acceptedTerms,
      acceptedPrivacy,
      acceptedTermsAndPrivacy,
      termsAccepted,
      privacyAccepted,
      marketingConsent,
      inGameName,
      gameUid,
    } = req.body ?? {};

    const cleanFullName = typeof fullName === 'string' ? fullName.trim() : '';
    let cleanFirstName = typeof firstName === 'string' ? firstName.trim() : '';
    let cleanLastName = typeof lastName === 'string' ? lastName.trim() : '';
    if (!cleanFirstName && cleanFullName) {
      const parts = cleanFullName.split(/\s+/);
      cleanFirstName = parts[0] || '';
      cleanLastName = parts.slice(1).join(' ');
    }

    const cleanCountryCode = typeof countryCode === 'string' && countryCode.trim() ? countryCode.trim() : '+91';
    const cleanMobile = typeof mobile === 'string' ? mobile.replace(/\D/g, '').slice(0, 15) : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

    let cleanUsername = typeof username === 'string' ? username.trim().replace(/\s+/g, '') : '';
    if (!cleanUsername && (cleanFullName || cleanFirstName || cleanEmail)) {
      const baseRaw = (cleanFullName || cleanFirstName || cleanEmail.split('@')[0] || 'player')
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, '')
        .slice(0, 14);
      const base = baseRaw.length >= 3 ? baseRaw : `player${baseRaw}`;
      let candidate = base;
      let counter = 1;
      while (db.users.some((u) => u.username.trim().toLowerCase() === candidate.toLowerCase())) {
        candidate = `${base}${counter}`;
        counter += 1;
      }
      cleanUsername = candidate;
    }
    const cleanUsernameLower = cleanUsername.toLowerCase();

    if (cleanFirstName.length < 2) {
      res.status(400).json({ error: 'Full name must be at least 2 characters' });
      return;
    }
    if (cleanUsername.length < 3) {
      res.status(400).json({ error: 'Username must be at least 3 characters' });
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address' });
      return;
    }
    if (cleanMobile.length < 7) {
      res.status(400).json({ error: 'Please enter a valid mobile number' });
      return;
    }
    if (typeof password !== 'string' || password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters' });
      return;
    }

    const dobCheck = parseDateOfBirth(dateOfBirth);
    if (!dobCheck.ok) {
      res.status(400).json({ error: dobCheck.error, code: 'INVALID_DOB' });
      return;
    }

    const configuredMinAge = getConfiguredMinAge(db.appSettings?.minAgeRequirement);
    if (configuredMinAge && dobCheck.age < configuredMinAge) {
      res.status(400).json({
        error: `You must be at least ${configuredMinAge} years old to register on ZoneX Arena.`,
        code: 'AGE_REQUIREMENT_NOT_MET',
        requiredAge: configuredMinAge,
        userAge: dobCheck.age,
      });
      return;
    }

    const hasAcceptedTerms =
      acceptedTerms === true || termsAccepted === true || acceptedTermsAndPrivacy === true;
    const hasAcceptedPrivacy =
      acceptedPrivacy === true || privacyAccepted === true || acceptedTermsAndPrivacy === true;
    if (!hasAcceptedTerms || !hasAcceptedPrivacy) {
      res.status(400).json({
        error: 'You must read and agree to the Terms of Service and Privacy Policy to create an account.',
        code: 'LEGAL_CONSENT_REQUIRED',
      });
      return;
    }

    if (db.users.some((u) => u.username.trim().toLowerCase() === cleanUsernameLower)) {
      res.status(409).json({ error: 'Username is already registered' });
      return;
    }
    const admins = db.adminAccounts || (db.adminAccount ? [db.adminAccount] : []);
    if (
      db.users.some((u) => u.email && u.email.toLowerCase() === cleanEmail) ||
      admins.some((a) => a.email.toLowerCase() === cleanEmail)
    ) {
      res.status(409).json({ error: 'Email address is already registered' });
      return;
    }
    const cleanCountryDigits = cleanCountryCode.replace(/\D/g, '');
    if (
      cleanMobile &&
      db.users.some((u) => {
        if (!u.mobile) return false;
        const uDigits = u.mobile.replace(/\D/g, '');
        const uFull = `${(u.countryCode || '').replace(/\D/g, '')}${uDigits}`;
        return uDigits === cleanMobile || uFull === `${cleanCountryDigits}${cleanMobile}`;
      })
    ) {
      res.status(409).json({ error: 'Mobile number is already registered' });
      return;
    }

    const cleanReferral = typeof referralCode === 'string' ? referralCode.trim().toUpperCase() : '';
    const referrer = cleanReferral
      ? db.users.find(
          (u) =>
            u.status === 'Active' &&
            u.username.trim().toLowerCase() !== cleanUsernameLower &&
            (u.myReferralCode.toUpperCase() === cleanReferral || u.username.trim().toUpperCase() === cleanReferral)
        )
      : undefined;

    const salt = crypto.randomBytes(16).toString('hex');
    let newUserId = `user-${crypto.randomUUID().slice(0, 12)}`;
    while (db.users.some((u) => u.id === newUserId)) {
      newUserId = `user-${crypto.randomUUID().slice(0, 12)}`;
    }
    const refPrefix = cleanUsername.replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase().padEnd(3, 'X');
    const cleanInGameName = typeof inGameName === 'string' ? inGameName.trim().slice(0, 30) : '';
    const cleanGameUid = typeof gameUid === 'string' ? gameUid.trim() : '';

    // Server-side referral bonus processing (never trusts client amounts)
    const friendBonus = referrer ? Math.max(0, Number(db.appSettings.referralFriendBonus) || 0) : 0;
    const ownerBonus = referrer ? Math.max(0, Number(db.appSettings.referralOwnerBonus) || 0) : 0;
    const nowIso = new Date().toISOString();

    const newUser: StoredUser = {
      id: newUserId,
      playerUid: nextPlayerUid(db.users),
      role: 'player',
      status: 'Active',
      restricted: false,
      isGuest: false,
      authProvider: 'password',
      firstName: cleanFirstName.slice(0, 40),
      lastName: cleanLastName.slice(0, 40),
      username: cleanUsername,
      countryCode: cleanCountryCode,
      mobile: cleanMobile,
      email: cleanEmail,
      dateOfBirth: dobCheck.isoDate,
      referralCode: cleanReferral,
      myReferralCode: `SC${refPrefix}${Math.floor(100 + Math.random() * 899)}`,
      referralProcessed: Boolean(referrer),
      rankTitle: 'Contender',
      level: 1,
      balance: friendBonus,
      depositedBalance: friendBonus,
      winningBalance: 0,
      bonusBalance: 0,
      coins: Math.round(friendBonus),
      payoutsCount: 0,
      totalWithdrawals: 0,
      matchesPlayed: 0,
      matchesWon: 0,
      totalKilled: 0,
      amountWon: 0,
      winRate: 0,
      darkMode: false,
      language: 'en',
      savedGameName: cleanInGameName.length >= 2 ? cleanInGameName : undefined,
      savedGameUid: /^\d{6,14}$/.test(cleanGameUid) ? cleanGameUid : undefined,
      referredCount: 0,
      referralEarnings: 0,
      passwordSalt: salt,
      passwordHash: hashPassword(password, salt).hash,
      createdAt: nowIso,
      lastActiveAt: nowIso,
    };

    const consentRecord = recordUserConsent(db, newUser, {
      registrationMethod: 'password',
      marketingConsent: marketingConsent === true,
      userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined,
      nowIso,
    });

    db.users.push(newUser);
    if (referrer) {
      referrer.referredCount += 1;
      if (friendBonus > 0) {
        db.transactions.unshift({
          id: `tx-${crypto.randomUUID().slice(0, 8)}`,
          userId: newUser.id,
          type: 'BONUS',
          amount: friendBonus,
          title: `Referral Welcome Bonus (${referrer.myReferralCode})`,
          upiOrRef: `REF-JOIN-${referrer.username}`,
          status: 'SUCCESS',
          createdAt: nowIso,
        });
      }
      if (ownerBonus > 0) {
        referrer.depositedBalance = Number(((referrer.depositedBalance || 0) + ownerBonus).toFixed(2));
        referrer.referralEarnings = Number(((referrer.referralEarnings || 0) + ownerBonus).toFixed(2));
        syncUserBalances(referrer);
        db.transactions.unshift({
          id: `tx-${crypto.randomUUID().slice(0, 8)}`,
          userId: referrer.id,
          type: 'BONUS',
          amount: ownerBonus,
          title: `Referral Bonus (${newUser.username} joined)`,
          upiOrRef: `REF-OWN-${newUser.username}`,
          status: 'SUCCESS',
          createdAt: nowIso,
        });
      }
    }

    saveDb(db);
    const token = createUserToken(db, newUser.id);
    res.status(201).json({
      token,
      user: sanitizeUserForUserPanel(db, newUser),
      consentRecord,
      referralApplied: Boolean(referrer),
      referralFriendBonusCredited: friendBonus,
    });
  });

  app.post('/api/auth/google', async (req: Request, res: Response) => {
    const db = loadDb();
    if (db.appSettings?.maintenanceMode) {
      res.status(503).json({ error: db.appSettings.maintenanceMessage || 'App is currently under maintenance.' });
      return;
    }

    const rawIdToken =
      typeof req.body?.idToken === 'string'
        ? req.body.idToken.trim()
        : typeof req.body?.credential === 'string'
        ? req.body.credential.trim()
        : '';
    if (!rawIdToken) {
      res.status(400).json({ error: 'Google ID token is required.' });
      return;
    }

    let tokenInfo: {
      sub?: string;
      email?: string;
      email_verified?: string | boolean;
      given_name?: string;
      family_name?: string;
      name?: string;
      picture?: string;
      aud?: string;
    };
    try {
      const verifyRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(rawIdToken)}`
      );
      if (!verifyRes.ok) {
        res.status(401).json({ error: 'Invalid or expired Google sign-in token.' });
        return;
      }
      tokenInfo = (await verifyRes.json()) as typeof tokenInfo;
    } catch {
      res.status(502).json({ error: 'Unable to verify Google Sign-In token right now.' });
      return;
    }

    const configuredAud = (process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || '').trim();
    if (configuredAud && tokenInfo.aud !== configuredAud) {
      res.status(401).json({ error: 'Google token audience mismatch.' });
      return;
    }

    const email = typeof tokenInfo.email === 'string' ? tokenInfo.email.trim().toLowerCase() : '';
    const emailVerified = tokenInfo.email_verified === true || tokenInfo.email_verified === 'true';
    const googleSub = typeof tokenInfo.sub === 'string' ? tokenInfo.sub.trim() : '';
    if (!email || !emailVerified || !googleSub) {
      res.status(401).json({ error: 'Verified Google email account is required.' });
      return;
    }

    const admins = db.adminAccounts || (db.adminAccount ? [db.adminAccount] : []);
    if (admins.some((a) => a.email.toLowerCase() === email)) {
      res.status(403).json({ error: 'Administrator emails cannot sign in as a player account.' });
      return;
    }

    const existingUser = db.users.find(
      (u) => (u.googleId && u.googleId === googleSub) || (u.email && u.email.toLowerCase() === email)
    );
    if (existingUser) {
      if (existingUser.status === 'Banned' && existingUser.role !== 'admin') {
        res.status(403).json({
          error: 'Your account has been blocked by Admin. Please contact Customer Support.',
        });
        return;
      }
      existingUser.googleId = googleSub;
      existingUser.lastActiveAt = new Date().toISOString();
      if (!existingUser.avatarUrl && typeof tokenInfo.picture === 'string' && isSafeHttpUrl(tokenInfo.picture)) {
        existingUser.avatarUrl = tokenInfo.picture;
      }
      saveDb(db);
      const token = createUserToken(db, existingUser.id);
      res.json({ token, user: sanitizeUserForUserPanel(db, existingUser) });
      return;
    }

    if (db.appSettings && db.appSettings.registrationsEnabled === false) {
      res.status(403).json({ error: 'New player registrations are temporarily paused by Admin.' });
      return;
    }

    const {
      dateOfBirth,
      mobile,
      countryCode,
      acceptedTerms,
      acceptedPrivacy,
      acceptedTermsAndPrivacy,
      termsAccepted,
      privacyAccepted,
      marketingConsent,
    } = req.body ?? {};

    const hasAcceptedTerms =
      acceptedTerms === true || termsAccepted === true || acceptedTermsAndPrivacy === true;
    const hasAcceptedPrivacy =
      acceptedPrivacy === true || privacyAccepted === true || acceptedTermsAndPrivacy === true;
    const dobCheck = parseDateOfBirth(dateOfBirth);
    const configuredMinAge = getConfiguredMinAge(db.appSettings?.minAgeRequirement);

    if (!dobCheck.ok || !hasAcceptedTerms || !hasAcceptedPrivacy) {
      res.status(200).json({
        requiresRegistrationCompletion: true,
        missingFields: [
          ...(!dobCheck.ok ? ['dateOfBirth'] : []),
          ...(!hasAcceptedTerms || !hasAcceptedPrivacy ? ['legalConsent'] : []),
        ],
        googleProfile: {
          email,
          fullName: tokenInfo.name || email.split('@')[0],
          firstName: tokenInfo.given_name || tokenInfo.name?.split(/\s+/)[0] || 'Player',
          lastName: tokenInfo.family_name || tokenInfo.name?.split(/\s+/).slice(1).join(' ') || '',
          avatarUrl: tokenInfo.picture || '',
        },
        legalConfig: {
          minAgeRequirement: configuredMinAge,
          termsVersion: db.appSettings?.termsVersion || '1.0',
          privacyVersion: db.appSettings?.privacyVersion || '1.0',
        },
      });
      return;
    }

    if (configuredMinAge && dobCheck.age < configuredMinAge) {
      res.status(400).json({
        error: `You must be at least ${configuredMinAge} years old to register on ZoneX Arena.`,
        code: 'AGE_REQUIREMENT_NOT_MET',
        requiredAge: configuredMinAge,
        userAge: dobCheck.age,
      });
      return;
    }

    const cleanCountryCode = typeof countryCode === 'string' && countryCode.trim() ? countryCode.trim() : '+91';
    const cleanMobile = typeof mobile === 'string' ? mobile.replace(/\D/g, '').slice(0, 15) : '';
    const cleanCountryDigits = cleanCountryCode.replace(/\D/g, '');
    if (
      cleanMobile &&
      db.users.some((u) => {
        if (!u.mobile) return false;
        const uDigits = u.mobile.replace(/\D/g, '');
        const uFull = `${(u.countryCode || '').replace(/\D/g, '')}${uDigits}`;
        return uDigits === cleanMobile || uFull === `${cleanCountryDigits}${cleanMobile}`;
      })
    ) {
      res.status(409).json({ error: 'Mobile number is already registered' });
      return;
    }

    const baseRaw = (tokenInfo.given_name || tokenInfo.name || email.split('@')[0] || 'player')
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '')
      .slice(0, 14);
    const base = baseRaw.length >= 3 ? baseRaw : `player${baseRaw}`;
    let cleanUsername = base;
    let counter = 1;
    while (db.users.some((u) => u.username.trim().toLowerCase() === cleanUsername.toLowerCase())) {
      cleanUsername = `${base}${counter}`;
      counter += 1;
    }

    let newUserId = `user-${crypto.randomUUID().slice(0, 12)}`;
    while (db.users.some((u) => u.id === newUserId)) {
      newUserId = `user-${crypto.randomUUID().slice(0, 12)}`;
    }
    const randomPassword = crypto.randomBytes(24).toString('base64url');
    const salt = crypto.randomBytes(16).toString('hex');
    const refPrefix = cleanUsername.replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase().padEnd(3, 'X');
    const nowIso = new Date().toISOString();

    const newUser: StoredUser = {
      id: newUserId,
      playerUid: nextPlayerUid(db.users),
      role: 'player',
      status: 'Active',
      restricted: false,
      isGuest: false,
      googleId: googleSub,
      authProvider: 'google',
      firstName: (tokenInfo.given_name || tokenInfo.name?.split(/\s+/)[0] || 'Player').slice(0, 40),
      lastName: (tokenInfo.family_name || tokenInfo.name?.split(/\s+/).slice(1).join(' ') || '').slice(0, 40),
      username: cleanUsername,
      countryCode: cleanCountryCode,
      mobile: cleanMobile,
      email,
      dateOfBirth: dobCheck.isoDate,
      avatarUrl: typeof tokenInfo.picture === 'string' && isSafeHttpUrl(tokenInfo.picture) ? tokenInfo.picture : undefined,
      referralCode: '',
      myReferralCode: `SC${refPrefix}${Math.floor(100 + Math.random() * 899)}`,
      rankTitle: 'Contender',
      level: 1,
      balance: 0,
      depositedBalance: 0,
      winningBalance: 0,
      bonusBalance: 0,
      coins: 0,
      payoutsCount: 0,
      totalWithdrawals: 0,
      matchesPlayed: 0,
      matchesWon: 0,
      totalKilled: 0,
      amountWon: 0,
      winRate: 0,
      darkMode: false,
      language: 'en',
      referredCount: 0,
      referralEarnings: 0,
      passwordSalt: salt,
      passwordHash: hashPassword(randomPassword, salt).hash,
      createdAt: nowIso,
      lastActiveAt: nowIso,
    };

    const consentRecord = recordUserConsent(db, newUser, {
      registrationMethod: 'google',
      marketingConsent: marketingConsent === true,
      userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined,
      nowIso,
    });

    db.users.push(newUser);
    saveDb(db);
    const token = createUserToken(db, newUser.id);
    res.status(201).json({
      token,
      user: sanitizeUserForUserPanel(db, newUser),
      consentRecord,
    });
  });

  app.post('/api/me/consent', requireUserAuth, (req: Request, res: Response) => {
    const { authedUser: user, authedDb: db } = req as Request & {
      authedUser: StoredUser;
      authedDb: DatabaseSchema;
    };
    const { acceptedTerms, acceptedPrivacy, acceptedTermsAndPrivacy, marketingConsent } = req.body ?? {};
    const nowIso = new Date().toISOString();

    if (
      acceptedTerms !== undefined ||
      acceptedPrivacy !== undefined ||
      acceptedTermsAndPrivacy !== undefined
    ) {
      const okTerms = acceptedTerms === true || acceptedTermsAndPrivacy === true;
      const okPrivacy = acceptedPrivacy === true || acceptedTermsAndPrivacy === true;
      if (!okTerms || !okPrivacy) {
        res.status(400).json({
          error: 'Both Terms of Service and Privacy Policy acceptance must be confirmed.',
        });
        return;
      }
      const nextMarketing =
        typeof marketingConsent === 'boolean' ? marketingConsent : Boolean(user.marketingConsent);
      const record = recordUserConsent(db, user, {
        registrationMethod: 'update',
        marketingConsent: nextMarketing,
        userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined,
        nowIso,
      });
      saveDb(db);
      res.json({
        user: sanitizeUserForUserPanel(db, user),
        consentRecord: record,
      });
      return;
    }

    if (typeof marketingConsent === 'boolean') {
      user.marketingConsent = marketingConsent;
      user.marketingConsentAt = marketingConsent ? nowIso : undefined;
      user.optionalPermissions = { ...(user.optionalPermissions || {}), marketingUpdates: marketingConsent };
      saveDb(db);
      res.json({
        user: sanitizeUserForUserPanel(db, user),
        marketingConsent: user.marketingConsent,
      });
      return;
    }

    res.status(400).json({ error: 'No consent changes supplied.' });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const db = loadDb();
    const rawIdentifier = req.body?.identifier ?? req.body?.username;
    const password = req.body?.password;
    if (typeof rawIdentifier !== 'string' || !rawIdentifier.trim() || typeof password !== 'string') {
      res.status(400).json({ error: 'Username, email, or mobile number and password are required' });
      return;
    }
    const user = findUserByIdentifier(db, rawIdentifier);
    if (!user) {
      res.status(404).json({ error: 'Account not found. Please create an account.' });
      return;
    }
    if (!verifyPassword(password, user.passwordHash, user.passwordSalt)) {
      res.status(401).json({ error: 'Incorrect password. Please try again.' });
      return;
    }
    if (user.status === 'Banned' && user.role !== 'admin') {
      res.status(403).json({
        error: 'Your account has been blocked by Admin. Please contact Customer Support.',
      });
      return;
    }
    user.lastActiveAt = new Date().toISOString();
    saveDb(db);
    const token = createUserToken(db, user.id);
    res.json({ token, user: sanitizeUserForUserPanel(db, user) });
  });

  app.post('/api/auth/guest', (_req: Request, res: Response) => {
    const db = loadDb();
    if (db.appSettings?.maintenanceMode) {
      res.status(503).json({ error: db.appSettings.maintenanceMessage || 'App is currently under maintenance.' });
      return;
    }
    if (db.appSettings?.guestLoginEnabled === false) {
      res.status(403).json({ error: 'Guest login is currently disabled by an administrator.' });
      return;
    }

    let suffix = crypto.randomBytes(3).toString('hex');
    let tempUsername = `temp_${suffix}`;
    while (db.users.some((u) => u.username.toLowerCase() === tempUsername.toLowerCase())) {
      suffix = crypto.randomBytes(3).toString('hex');
      tempUsername = `temp_${suffix}`;
    }
    let newUserId = `user-temp-${crypto.randomUUID().slice(0, 10)}`;
    while (db.users.some((u) => u.id === newUserId)) {
      newUserId = `user-temp-${crypto.randomUUID().slice(0, 10)}`;
    }
    const tempPassword = crypto.randomBytes(8).toString('base64url');
    const salt = crypto.randomBytes(16).toString('hex');
    const nowIso = new Date().toISOString();
    const tempUser: StoredUser = {
      id: newUserId,
      playerUid: nextPlayerUid(db.users),
      role: 'player',
      status: 'Active',
      restricted: false,
      isGuest: true,
      firstName: 'Guest',
      lastName: suffix.toUpperCase(),
      username: tempUsername,
      countryCode: '+91',
      mobile: '',
      email: `${tempUsername}@temp.skillbattle.local`,
      referralCode: '',
      myReferralCode: `SCTMP${suffix.slice(0, 4).toUpperCase()}`,
      rankTitle: 'Temporary Player',
      level: 1,
      balance: 0,
      depositedBalance: 0,
      winningBalance: 0,
      bonusBalance: 0,
      coins: 0,
      payoutsCount: 0,
      totalWithdrawals: 0,
      matchesPlayed: 0,
      matchesWon: 0,
      totalKilled: 0,
      amountWon: 0,
      winRate: 0,
      darkMode: false,
      language: 'en',
      referredCount: 0,
      referralEarnings: 0,
      passwordSalt: salt,
      passwordHash: hashPassword(tempPassword, salt).hash,
      createdAt: nowIso,
      lastActiveAt: nowIso,
    };
    db.users.push(tempUser);
    saveDb(db);
    const token = createUserToken(db, tempUser.id);
    res.status(201).json({
      token,
      user: sanitizeUserForUserPanel(db, tempUser),
      tempCredentials: {
        username: tempUsername,
        password: tempPassword,
      },
    });
  });

  app.get('/api/bootstrap', (req: Request, res: Response) => {
    const db = loadDb();
    const header = req.headers.authorization;
    let currentUser: StoredUser | undefined;
    if (header && header.startsWith('Bearer ')) {
      const verified = verifyUserToken(db, header.slice(7).trim());
      if (verified) {
        currentUser = db.users.find((u) => u.id === verified.userId);
      }
    }

    const sortedAnnouncements = [...(db.announcements || [])].sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return b.date.localeCompare(a.date);
    });
    const activeBanners = (db.banners || []).filter((b) => b.active);
    const userNotifications = (db.notifications || []).filter((n) => {
      if (!n.targetUserId || n.targetUserId === 'ALL') return true;
      if (!currentUser) return false;
      const target = n.targetUserId.trim().toUpperCase();
      return (
        n.targetUserId === currentUser.id ||
        (currentUser.playerUid && currentUser.playerUid.toUpperCase() === target) ||
        currentUser.username.toUpperCase() === target
      );
    });

    syncLeaderboardWithUsers(db);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      categories: db.categories || [],
      matches: sanitizeMatchesForUser(db.matches, currentUser?.id, db.categories),
      leaderboard: db.leaderboard || [],
      feedbacks: db.feedbacks || [],
      recentWithdrawals: db.recentWithdrawals || [],
      announcements: sortedAnnouncements,
      banners: activeBanners,
      notifications: userNotifications,
      appSettings: db.appSettings,
      paymentSettings: db.paymentSettings,
    });
  });

  app.get('/api/me', requireUserAuth, (req: Request, res: Response) => {
    const { authedUser: user, authedDb: db } = req as Request & {
      authedUser: StoredUser;
      authedDb: DatabaseSchema;
    };
    const transactions = db.transactions.filter((t) => t.userId === user.id);
    const deposits = (db.deposits || []).filter((d) => d.userId === user.id).map(toUserDeposit);
    const withdrawals = (db.withdrawals || []).filter((w) => w.userId === user.id).map(toUserWithdrawal);
    const matchStats = db.matchStats.filter((s) => s.userId === user.id);
    const tickets = (db.tickets || []).filter((t) => t.userId === user.id);
    const promoSubmissions = (db.promoSubmissions || []).filter((p) => p.userId === user.id);
    const joinedMatches = sanitizeMatchesForUser(
      db.matches.filter((m) => (m.joinedUsers || []).some((j) => j.userId === user.id)),
      user.id,
      db.categories
    );
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      user: sanitizeUserForUserPanel(db, user),
      transactions,
      deposits,
      withdrawals,
      matchStats,
      tickets,
      promoSubmissions,
      joinedMatches,
    });
  });

  app.patch('/api/me', requireUserAuth, (req: Request, res: Response) => {
    const { authedUser: user, authedDb: db } = req as Request & {
      authedUser: StoredUser;
      authedDb: DatabaseSchema;
    };
    const {
      firstName,
      lastName,
      countryCode,
      mobile,
      email,
      darkMode,
      language,
      dateOfBirth,
      gender,
      avatarPreset,
      avatarUrl,
      savedGameName,
      savedGameUid,
    } = req.body ?? {};

    if (typeof firstName === 'string' && firstName.trim().length >= 2) {
      user.firstName = firstName.trim().slice(0, 40);
    }
    if (typeof lastName === 'string') {
      user.lastName = lastName.trim().slice(0, 40);
    }
    if (typeof countryCode === 'string' && countryCode.trim()) {
      user.countryCode = countryCode.trim().slice(0, 8);
    }
    if (typeof mobile === 'string') {
      const nextMobile = mobile.replace(/\D/g, '').slice(0, 15);
      if (
        nextMobile &&
        db.users.some((u) => u.id !== user.id && u.mobile && u.mobile.replace(/\D/g, '') === nextMobile)
      ) {
        res.status(409).json({ error: 'Mobile number is already linked to another account' });
        return;
      }
      user.mobile = nextMobile;
    }
    if (typeof email === 'string') {
      const nextEmail = email.trim().toLowerCase().slice(0, 100);
      if (nextEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
        res.status(400).json({ error: 'Please enter a valid email address' });
        return;
      }
      if (nextEmail && db.users.some((u) => u.id !== user.id && u.email && u.email.toLowerCase() === nextEmail)) {
        res.status(409).json({ error: 'Email address is already linked to another account' });
        return;
      }
      user.email = nextEmail;
    }
    if (typeof darkMode === 'boolean') user.darkMode = darkMode;
    if (typeof language === 'string' && ['en', 'hi', 'bn', 'mr', 'ta', 'te', 'gu', 'pa'].includes(language)) {
      user.language = language;
    }
    if (typeof dateOfBirth === 'string' && dateOfBirth.trim()) {
      const dobCheck = parseDateOfBirth(dateOfBirth);
      if (!dobCheck.ok) {
        res.status(400).json({ error: dobCheck.error, code: 'INVALID_DOB' });
        return;
      }
      user.dateOfBirth = dobCheck.isoDate;
    }
    if (gender === 'Male' || gender === 'Female') user.gender = gender;
    if (typeof avatarPreset === 'string' && avatarPreset.trim()) {
      user.avatarPreset = avatarPreset.trim().slice(0, 30);
    }
    if (typeof savedGameName === 'string') {
      const cleanGameName = savedGameName.trim().slice(0, 30);
      if (cleanGameName.length >= 2) {
        user.savedGameName = cleanGameName;
      } else if (cleanGameName.length > 0) {
        res.status(400).json({ error: 'Game Name must be at least 2 characters.' });
        return;
      }
    }
    if (typeof savedGameUid === 'string') {
      const cleanGameUid = savedGameUid.trim();
      if (/^\d{6,14}$/.test(cleanGameUid)) {
        user.savedGameUid = cleanGameUid;
      } else if (cleanGameUid.length > 0) {
        res.status(400).json({ error: 'Please enter a valid numeric Game UID (6–14 digits).' });
        return;
      }
    }
    if (avatarUrl === null || avatarUrl === '') {
      user.avatarUrl = undefined;
    } else if (typeof avatarUrl === 'string') {
      const trimmedAvatar = avatarUrl.trim();
      if (!isSafeImageSource(trimmedAvatar) || trimmedAvatar.length > 320_000) {
        res.status(400).json({ error: 'Please select a valid image under 250 KB.' });
        return;
      }
      user.avatarUrl = trimmedAvatar;
    }

    syncLeaderboardWithUsers(db);
    saveDb(db);
    broadcastLiveEvent({ type: 'leaderboard:updated', leaderboard: db.leaderboard });
    res.json({ user: sanitizeUserForUserPanel(db, user) });
  });

  app.post('/api/me/change-password', requireUserAuth, (req: Request, res: Response) => {
    const { authedUser: user, authedDb: db } = req as Request & {
      authedUser: StoredUser;
      authedDb: DatabaseSchema;
    };
    const { oldPassword, newPassword } = req.body ?? {};
    if (typeof oldPassword !== 'string' || typeof newPassword !== 'string' || newPassword.length < 6) {
      res.status(400).json({ error: 'Old password and a new password (min 6 chars) are required.' });
      return;
    }
    if (!verifyPassword(oldPassword, user.passwordHash, user.passwordSalt)) {
      res.status(400).json({ error: 'Old password is incorrect.' });
      return;
    }
    const { hash, salt } = hashPassword(newPassword);
    user.passwordSalt = salt;
    user.passwordHash = hash;
    saveDb(db);
    res.json({ message: 'Password reset successfully.' });
  });

  app.post('/api/tournaments/:matchId/join', requireUserAuth, (req: Request, res: Response) => {
    const { authedUser: user, authedDb: db } = req as Request & {
      authedUser: StoredUser;
      authedDb: DatabaseSchema;
    };
    if (db.appSettings?.maintenanceMode) {
      res.status(503).json({ error: db.appSettings.maintenanceMessage || 'App is currently under maintenance.' });
      return;
    }
    if (user.restricted) {
      res.status(403).json({
        error: user.restrictionReason || 'Your account has a match restriction placed by Admin.',
      });
      return;
    }
    const { matchId } = req.params;
    const { inGameName, uid, position } = req.body ?? {};
    if (typeof inGameName !== 'string' || inGameName.trim().length < 2) {
      res.status(400).json({ error: 'Please enter a valid In-Game Username/Name' });
      return;
    }
    const cleanUid = typeof uid === 'string' && uid.trim() ? uid.trim() : user.savedGameUid || '10000001';
    if (!/^\d{6,14}$/.test(cleanUid)) {
      res.status(400).json({ error: 'Please enter a valid numeric Free Fire UID (6–14 digits)' });
      return;
    }
    const match = db.matches.find((m) => m.id === matchId);
    if (!match) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }
    const requiredAge = getTournamentRequiredAge(db, match);
    if (requiredAge) {
      const dobCheck = parseDateOfBirth(user.dateOfBirth);
      if (!dobCheck.ok || dobCheck.age < requiredAge) {
        res.status(403).json({
          error: `Age restriction: You must be at least ${requiredAge} years old to join this tournament.`,
          code: 'AGE_RESTRICTED_TOURNAMENT',
          requiredAge,
        });
        return;
      }
    }
    if (match.status !== 'UPCOMING' && match.status !== 'ONGOING') {
      res.status(400).json({ error: 'Match registration is closed' });
      return;
    }
    if ((match.joinedUsers || []).some((j) => j.userId === user.id)) {
      res.status(409).json({ error: 'You have already joined this match' });
      return;
    }
    if (match.filledSlots >= match.maxSlots) {
      res.status(409).json({ error: 'Match slots are full' });
      return;
    }
    syncUserBalances(user);
    if (user.balance < match.entryFee) {
      res.status(400).json({ error: 'Insufficient wallet balance. Add coins in My Wallet.' });
      return;
    }

    const taken = new Set<number>(
      match.takenPositions && match.takenPositions.length > 0
        ? match.takenPositions
        : Array.from({ length: match.filledSlots }, (_, i) => i + 1)
    );
    let chosenPosition: number | undefined;
    if (position !== undefined && position !== null) {
      const posNum = Number(position);
      if (!Number.isInteger(posNum) || posNum < 1 || posNum > match.maxSlots) {
        res.status(400).json({ error: `Position must be between 1 and ${match.maxSlots}` });
        return;
      }
      if (taken.has(posNum)) {
        res.status(409).json({ error: `Position #${posNum} is already taken. Pick another slot.` });
        return;
      }
      chosenPosition = posNum;
    } else {
      for (let p = 1; p <= match.maxSlots; p += 1) {
        if (!taken.has(p)) {
          chosenPosition = p;
          break;
        }
      }
    }
    if (chosenPosition !== undefined) {
      taken.add(chosenPosition);
      match.takenPositions = Array.from(taken).sort((a, b) => a - b);
    }

    let remainingFee = match.entryFee;
    const fromDeposited = Math.min(user.depositedBalance, remainingFee);
    user.depositedBalance = Number((user.depositedBalance - fromDeposited).toFixed(2));
    remainingFee = Number((remainingFee - fromDeposited).toFixed(2));
    if (remainingFee > 0) {
      const fromBonus = Math.min(user.bonusBalance || 0, remainingFee);
      user.bonusBalance = Number(((user.bonusBalance || 0) - fromBonus).toFixed(2));
      remainingFee = Number((remainingFee - fromBonus).toFixed(2));
    }
    if (remainingFee > 0) {
      user.winningBalance = Number(Math.max(0, user.winningBalance - remainingFee).toFixed(2));
    }
    syncUserBalances(user);

    const cleanInGameName = inGameName.trim().slice(0, 30);
    user.savedGameName = cleanInGameName;
    user.savedGameUid = cleanUid;
    user.matchesPlayed += 1;
    match.filledSlots += 1;
    match.joinedUsers.push({
      userId: user.id,
      username: user.username,
      inGameName: cleanInGameName,
      uid: cleanUid,
      position: chosenPosition,
      joinedAt: new Date().toISOString(),
    });

    if (match.entryFee > 0) {
      db.transactions.unshift({
        id: `tx-${crypto.randomUUID().slice(0, 8)}`,
        userId: user.id,
        type: 'ENTRY_FEE',
        amount: match.entryFee,
        title: `Joined ${match.title}`,
        upiOrRef: `MATCH-${match.id}`,
        status: 'SUCCESS',
        createdAt: new Date().toISOString(),
      });
    }

    const now = new Date();
    const formattedDate = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()} ${now
      .toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
      .toLowerCase()}`;
    db.matchStats.unshift({
      id: `stat-${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      matchId: match.id,
      matchInfo: `${match.teamType.toUpperCase()} - ${match.title}`,
      dateTime: formattedDate,
      paid: match.entryFee,
      won: 0,
      createdAt: now.toISOString(),
    });

    syncLeaderboardWithUsers(db);
    saveDb(db);
    broadcastLiveEvent({ type: 'leaderboard:updated', leaderboard: db.leaderboard });

    res.json({
      user: sanitizeUserForUserPanel(db, user),
      match: sanitizeMatchesForUser([match], user.id, db.categories)[0],
      transactions: db.transactions.filter((t) => t.userId === user.id),
      matchStats: db.matchStats.filter((s) => s.userId === user.id),
      leaderboard: db.leaderboard,
    });
  });

  app.post('/api/contests/private', requireUserAuth, (req: Request, res: Response) => {
    const { authedUser: user, authedDb: db } = req as Request & {
      authedUser: StoredUser;
      authedDb: DatabaseSchema;
    };
    if (db.appSettings?.maintenanceMode) {
      res.status(503).json({ error: db.appSettings.maintenanceMessage || 'App is currently under maintenance.' });
      return;
    }
    if (user.restricted) {
      res.status(403).json({
        error: user.restrictionReason || 'Your account has a restriction placed by Admin.',
      });
      return;
    }
    const requiredAge = getTournamentRequiredAge(db);
    if (requiredAge) {
      const dobCheck = parseDateOfBirth(user.dateOfBirth);
      if (!dobCheck.ok || dobCheck.age < requiredAge) {
        res.status(403).json({
          error: `Age restriction: Private contests require players to be at least ${requiredAge} years old.`,
          code: 'AGE_RESTRICTED_TOURNAMENT',
          requiredAge,
        });
        return;
      }
    }
    const { action, inviteCode, title, teamType, entryFee, map } = req.body ?? {};
    if (action === 'join_by_code') {
      if (typeof inviteCode !== 'string' || !inviteCode.trim()) {
        res.status(400).json({ error: 'Please enter a valid Private Room Invite Code' });
        return;
      }
      const match = db.matches.find(
        (m) => m.isPrivate && m.inviteCode?.toUpperCase() === inviteCode.trim().toUpperCase()
      );
      if (!match) {
        res.status(404).json({ error: 'No Private Contest found with that Invite Code' });
        return;
      }
      res.json({ match: sanitizeMatchesForUser([match], user.id, db.categories)[0] });
      return;
    }

    const cleanTitle = typeof title === 'string' ? title.trim().slice(0, 50) : '';
    if (cleanTitle.length < 3) {
      res.status(400).json({ error: 'Please enter a valid Room Title (at least 3 characters)' });
      return;
    }
    const parsedFee = Number(entryFee);
    if (!Number.isFinite(parsedFee) || !Number.isInteger(parsedFee) || parsedFee < 0 || parsedFee > 1000) {
      res.status(400).json({ error: 'Entry fee must be a whole number between ₹0 and ₹1000' });
      return;
    }
    const validTeams = ['1v1', '2v2', '4v4'] as const;
    if (!validTeams.includes(teamType)) {
      res.status(400).json({ error: 'Please select a valid team mode (1v1, 2v2, or 4v4)' });
      return;
    }
    const chosenTeam = teamType as '1v1' | '2v2' | '4v4';
    const maxSlots = chosenTeam === '1v1' ? 2 : chosenTeam === '2v2' ? 4 : 8;
    const code = `SC-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const newMatch: UnifiedMatch = {
      id: `match-pvt-${crypto.randomUUID().slice(0, 6)}`,
      code: `#${405 + db.matches.length}`,
      categoryId: 'cat-pvt-contest',
      title: cleanTitle,
      mode: `Private Contest · ${chosenTeam}`,
      game: 'Free Fire MAX',
      map: typeof map === 'string' && map.trim() ? map.trim().slice(0, 30) : 'Iron Cage',
      teamType: chosenTeam,
      entryFee: parsedFee,
      prizePool: Math.round(parsedFee * maxSlots * 0.9),
      perKill: 0,
      maxSlots,
      filledSlots: 0,
      takenPositions: [],
      startTime: 'Open Now',
      status: 'UPCOMING',
      roomId: String(Math.floor(10000000 + Math.random() * 89999999)),
      roomPassword: code.slice(3, 7),
      isPrivate: true,
      inviteCode: code,
      hostUsername: user.username,
      hostUid: user.playerUid,
      joinedUsers: [],
    };
    db.matches.unshift(newMatch);
    saveDb(db);
    broadcastLiveEvent({ type: 'matches:updated' });
    res.status(201).json({ match: sanitizeMatchesForUser([newMatch], user.id, db.categories)[0] });
  });

  app.post('/api/wallet/deposit', requireUserAuth, (req: Request, res: Response) => {
    const { authedUser: user, authedDb: db } = req as Request & {
      authedUser: StoredUser;
      authedDb: DatabaseSchema;
    };
    if (db.appSettings?.maintenanceMode) {
      res.status(503).json({ error: db.appSettings.maintenanceMessage || 'Deposits are paused during maintenance.' });
      return;
    }
    if (db.paymentSettings && db.paymentSettings.upiEnabled === false) {
      res.status(503).json({ error: 'UPI coin deposits are temporarily disabled by Admin.' });
      return;
    }
    if (user.restricted) {
      res.status(403).json({
        error: user.restrictionReason || 'Your account has a restriction placed by Admin.',
      });
      return;
    }
    const requiredPaymentAge = getPaymentRequiredAge(db);
    if (requiredPaymentAge) {
      const dobCheck = parseDateOfBirth(user.dateOfBirth);
      if (!dobCheck.ok || dobCheck.age < requiredPaymentAge) {
        res.status(403).json({
          error: `Age restriction: Payment features require users to be at least ${requiredPaymentAge} years old.`,
          code: 'AGE_RESTRICTED_PAYMENT',
          requiredAge: requiredPaymentAge,
        });
        return;
      }
    }

    const amount = Math.floor(Number(req.body?.amount) || 0);
    const minCoins = db.appSettings?.minAddCoins ?? db.paymentSettings?.minAddCoins ?? 10;
    const maxCoins = db.appSettings?.maxAddCoins ?? db.paymentSettings?.maxAddCoins ?? 50000;
    if (!Number.isFinite(amount) || amount < minCoins || amount > maxCoins) {
      res.status(400).json({ error: `Deposit amount must be between ₹${minCoins} and ₹${maxCoins}` });
      return;
    }

    const method = typeof req.body?.method === 'string' && req.body.method.trim() ? req.body.method.trim() : 'UPI';
    const txRef =
      typeof req.body?.utr === 'string' && req.body.utr.trim().length >= 6
        ? req.body.utr.replace(/\s+/g, '').slice(0, 40)
        : '';
    if (!txRef) {
      res.status(400).json({ error: 'Please enter a valid UTR / Transaction ID (min 6 chars).' });
      return;
    }

    const duplicate = (db.deposits || []).some(
      (d) => (d.status === 'Pending' || d.status === 'Approved') && String(d.utr || '').replace(/\s+/g, '') === txRef
    );
    if (duplicate) {
      res.status(409).json({ error: 'Duplicate transaction blocked: this UTR has already been submitted or credited.' });
      return;
    }

    const rawScreenshot = typeof req.body?.screenshotUrl === 'string' ? req.body.screenshotUrl.trim() : '';
    if (rawScreenshot && !isSafeImageSource(rawScreenshot)) {
      res.status(400).json({ error: 'Invalid payment screenshot image format' });
      return;
    }

    const rate = Math.max(1, Number(db.paymentSettings?.coinsPerRupee ?? db.appSettings?.coinsPerRupee) || 1);
    const coinAmount = Math.round(amount * rate);
    const nowIso = new Date().toISOString();
    const depositReq: UnifiedDeposit = {
      id: `dep-${crypto.randomUUID().slice(0, 8)}`,
      code: `DEP-${5500 + db.deposits.length + 1}`,
      userId: user.id,
      playerUid: user.playerUid,
      username: user.username,
      amount,
      coinAmount,
      coins: coinAmount,
      method,
      utr: txRef,
      screenshotUrl: rawScreenshot || undefined,
      status: 'Pending',
      createdAt: nowIso,
    };

    db.deposits.unshift(depositReq);
    db.transactions.unshift({
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      type: 'ADD_COINS',
      amount: coinAmount,
      title: `Add Coins via ${method} (Pending)`,
      upiOrRef: txRef,
      screenshotUrl: rawScreenshot || undefined,
      status: 'PENDING',
      createdAt: nowIso,
    });

    if (db.appSettings?.autoVerifyDeposits === true) {
      verifyDepositAutomatically(db, depositReq);
    }

    saveDb(db);
    res.status(201).json({
      user: sanitizeUserForUserPanel(db, user),
      deposit: toUserDeposit(depositReq),
      deposits: db.deposits.filter((d) => d.userId === user.id).map(toUserDeposit),
      transactions: db.transactions.filter((t) => t.userId === user.id),
    });
  });

  app.post('/api/wallet/withdraw', requireUserAuth, (req: Request, res: Response) => {
    const { authedUser: user, authedDb: db } = req as Request & {
      authedUser: StoredUser;
      authedDb: DatabaseSchema;
    };
    if (db.appSettings?.maintenanceMode) {
      res.status(503).json({ error: db.appSettings.maintenanceMessage || 'Withdrawals are paused during maintenance.' });
      return;
    }
    if (user.restricted) {
      res.status(403).json({
        error: user.restrictionReason || 'Withdrawals are currently restricted on your account.',
      });
      return;
    }
    const requiredPaymentAge = getPaymentRequiredAge(db);
    if (requiredPaymentAge) {
      const dobCheck = parseDateOfBirth(user.dateOfBirth);
      if (!dobCheck.ok || dobCheck.age < requiredPaymentAge) {
        res.status(403).json({
          error: `Age restriction: Withdrawals and payment features require users to be at least ${requiredPaymentAge} years old.`,
          code: 'AGE_RESTRICTED_PAYMENT',
          requiredAge: requiredPaymentAge,
        });
        return;
      }
    }

    const minW = Math.max(1, db.appSettings.minWithdrawal || 20);
    const maxW = Math.max(minW, db.appSettings.maxWithdrawal || 50000);
    const amount = Number(req.body?.amount);
    const payoutMethod: 'UPI' | 'BANK' = req.body?.method === 'BANK' ? 'BANK' : 'UPI';
    const upiId = typeof req.body?.upiId === 'string' ? req.body.upiId.trim() : '';
    const bankAccountName =
      typeof req.body?.bankAccountName === 'string' ? req.body.bankAccountName.trim().slice(0, 60) : '';
    const bankAccountNumber =
      typeof req.body?.bankAccountNumber === 'string'
        ? req.body.bankAccountNumber.replace(/[^a-zA-Z0-9]/g, '').slice(0, 24)
        : '';
    const bankIfsc =
      typeof req.body?.bankIfsc === 'string'
        ? req.body.bankIfsc.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 14)
        : '';

    if (!Number.isFinite(amount) || amount < minW || amount > maxW) {
      res.status(400).json({ error: `Withdrawal amount must be between ₹${minW} and ₹${maxW}` });
      return;
    }
    if (payoutMethod === 'UPI') {
      if (!/^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9.-]{2,32}$/.test(upiId)) {
        res.status(400).json({ error: 'Please enter a valid UPI ID (e.g. player@upi)' });
        return;
      }
    } else {
      if (bankAccountName.length < 2 || !/^\d{6,20}$/.test(bankAccountNumber) || !/^[A-Z0-9]{6,14}$/.test(bankIfsc)) {
        res.status(400).json({ error: 'Please enter valid Account Holder Name, numeric Account Number, and IFSC code.' });
        return;
      }
    }
    if (user.winningBalance < amount) {
      res.status(400).json({
        error: `Only winnings can be redeemed. Available winning balance: ₹${user.winningBalance.toFixed(1)}`,
      });
      return;
    }

    const rounded = Number(amount.toFixed(2));
    user.winningBalance = Number((user.winningBalance - rounded).toFixed(2));
    syncUserBalances(user);
    user.payoutsCount += 1;
    user.totalWithdrawals = Number(((user.totalWithdrawals || 0) + rounded).toFixed(2));

    const nowIso = new Date().toISOString();
    const wId = `wdr-${crypto.randomUUID().slice(0, 8)}`;
    const txId = `tx-${crypto.randomUUID().slice(0, 8)}`;
    const maskedAcc = bankAccountNumber.length > 4 ? `XXXX${bankAccountNumber.slice(-4)}` : bankAccountNumber;
    const bankSummary = payoutMethod === 'BANK' ? `${bankAccountName} · ${maskedAcc} (${bankIfsc})` : undefined;

    const withdrawalReq: UnifiedWithdrawal = {
      id: wId,
      code: `WD-${8800 + db.withdrawals.length + 1}`,
      userId: user.id,
      playerUid: user.playerUid,
      username: user.username,
      amount: rounded,
      method: payoutMethod,
      upiId: payoutMethod === 'UPI' ? upiId : undefined,
      bankAccountName: payoutMethod === 'BANK' ? bankAccountName : undefined,
      bankAccountNumber: payoutMethod === 'BANK' ? bankAccountNumber : undefined,
      bankIfsc: payoutMethod === 'BANK' ? bankIfsc : undefined,
      destination: payoutMethod === 'UPI' ? upiId : bankSummary,
      status: 'Pending',
      refunded: false,
      createdAt: nowIso,
      txId,
    };

    db.withdrawals.unshift(withdrawalReq);
    db.transactions.unshift({
      id: txId,
      userId: user.id,
      type: 'WITHDRAW',
      amount: rounded,
      title: payoutMethod === 'UPI' ? `Withdraw to UPI (${upiId})` : `Bank Transfer (${maskedAcc})`,
      upiOrRef: payoutMethod === 'UPI' ? upiId : `${maskedAcc} · ${bankIfsc}`,
      payoutMethod,
      bankDetails: bankSummary,
      status: 'PENDING',
      createdAt: nowIso,
    });
    saveDb(db);
    res.status(201).json({
      user: sanitizeUserForUserPanel(db, user),
      withdrawal: toUserWithdrawal(withdrawalReq),
      withdrawals: db.withdrawals.filter((w) => w.userId === user.id).map(toUserWithdrawal),
      transactions: db.transactions.filter((t) => t.userId === user.id),
      recentWithdrawals: db.recentWithdrawals,
    });
  });

  // Player-side Support Tickets API (also returned in /api/me)
  app.get('/api/tickets', requireUserAuth, (req: Request, res: Response) => {
    const { authedUser: user, authedDb: db } = req as Request & {
      authedUser: StoredUser;
      authedDb: DatabaseSchema;
    };
    res.json({ tickets: (db.tickets || []).filter((t) => t.userId === user.id) });
  });

  app.post('/api/tickets', requireUserAuth, (req: Request, res: Response) => {
    const { authedUser: user, authedDb: db } = req as Request & {
      authedUser: StoredUser;
      authedDb: DatabaseSchema;
    };
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim().slice(0, 100) : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 1500) : '';
    if (subject.length < 3 || message.length < 6) {
      res.status(400).json({ error: 'Please provide a subject (min 3 chars) and detailed message (min 6 chars).' });
      return;
    }
    const nowIso = new Date().toISOString();
    const ticket: SupportTicket = {
      id: `tkt-${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      username: user.username,
      playerUid: user.playerUid,
      subject,
      message,
      status: 'Open',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.tickets.unshift(ticket);
    saveDb(db);
    res.status(201).json({ ticket, tickets: db.tickets.filter((t) => t.userId === user.id) });
  });

  // Player-side Promo Submissions API
  app.get('/api/promo-submissions', requireUserAuth, (req: Request, res: Response) => {
    const { authedUser: user, authedDb: db } = req as Request & {
      authedUser: StoredUser;
      authedDb: DatabaseSchema;
    };
    res.json({ promoSubmissions: (db.promoSubmissions || []).filter((p) => p.userId === user.id) });
  });

  app.post('/api/promo-submit', requireUserAuth, (req: Request, res: Response) => {
    const { authedUser: user, authedDb: db } = req as Request & {
      authedUser: StoredUser;
      authedDb: DatabaseSchema;
    };
    if (user.restricted) {
      res.status(403).json({
        error: user.restrictionReason || 'Your account has a restriction placed by Admin.',
      });
      return;
    }
    const { videoUrl, channelName } = req.body ?? {};
    if (typeof videoUrl !== 'string' || !isSafeHttpUrl(videoUrl.trim())) {
      res.status(400).json({ error: 'Please enter a valid YouTube Shorts https:// URL' });
      return;
    }
    if (typeof channelName !== 'string' || channelName.trim().length < 2) {
      res.status(400).json({ error: 'Please enter your channel name' });
      return;
    }
    const submission: PromoSubmission = {
      id: `promo-${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      playerName: `${user.firstName} ${user.lastName}`.trim() || user.username,
      playerUid: user.playerUid,
      videoUrl: videoUrl.trim().slice(0, 200),
      channelName: channelName.trim().slice(0, 60),
      status: 'UNDER_REVIEW',
      createdAt: new Date().toISOString(),
    };
    db.promoSubmissions.unshift(submission);
    saveDb(db);
    res.status(201).json({ submission });
  });

  // Player-side Feedback API
  app.get('/api/feedback', (_req: Request, res: Response) => {
    const db = loadDb();
    res.json({ feedbacks: db.feedbacks || [] });
  });

  app.post('/api/feedback', requireUserAuth, (req: Request, res: Response) => {
    const { authedUser: user, authedDb: db } = req as Request & {
      authedUser: StoredUser;
      authedDb: DatabaseSchema;
    };
    if (user.restricted) {
      res.status(403).json({
        error: user.restrictionReason || 'Your account has a restriction placed by Admin.',
      });
      return;
    }
    const rating = Number(req.body?.rating);
    const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim() : '';
    if (!Number.isInteger(rating) || rating < 1 || rating > 5 || comment.length < 4) {
      res.status(400).json({ error: 'Please select a star rating (1–5) and enter feedback (min 4 chars)' });
      return;
    }
    const entry: FeedbackEntry = {
      id: `fb-${crypto.randomUUID().slice(0, 6)}`,
      userId: user.id,
      username: user.username,
      rating,
      comment: comment.slice(0, 240),
      createdAt: new Date().toISOString(),
      avatarUrl: user.avatarUrl,
    };
    db.feedbacks.unshift(entry);
    db.feedbacks = db.feedbacks.slice(0, 50);
    saveDb(db);
    broadcastLiveEvent({ type: 'feedback:created', entry, feedbacks: db.feedbacks });
    res.status(201).json({ feedbacks: db.feedbacks });
  });

  // Legacy /api/player/* aliases mapped onto the unified DB for backwards compatibility
  app.get('/api/player/overview', (req: Request, res: Response) => {
    const db = loadDb();
    const header = req.headers.authorization;
    let user: StoredUser | undefined;
    if (header && header.startsWith('Bearer ')) {
      const verified = verifyUserToken(db, header.slice(7).trim());
      if (verified) user = db.users.find((u) => u.id === verified.userId && u.status === 'Active');
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      player: user ? toAdminPlayer(db, user) : null,
      matches: sanitizeMatchesForUser(db.matches, user?.id, db.categories).map((m, i) => {
        const am = toAdminMatch(db, m as UnifiedMatch, i);
        return {
          ...am,
          customGameRule: m.customGameRule,
          categoryGameRule: m.categoryGameRule,
          gameRule: m.gameRule,
          resolvedGameRule: m.gameRule,
          ruleSource: m.ruleSource,
        };
      }),
      leaderboard: db.leaderboard || [],
      withdrawals: user ? db.withdrawals.filter((w) => w.userId === user.id).map((w, i) => toAdminWithdrawal(db, w, i)) : [],
      deposits: user ? db.deposits.filter((d) => d.userId === user.id).map((d, i) => toAdminDeposit(db, d, i)) : [],
      tickets: user ? db.tickets.filter((t) => t.userId === user.id) : [],
      promoSubmissions: user ? db.promoSubmissions.filter((p) => p.userId === user.id) : [],
      appSettings: db.appSettings,
      paymentSettings: db.paymentSettings,
      categories: db.categories,
      banners: (db.banners || []).filter((b) => b.active),
      announcements: db.announcements || [],
      feedbacks: db.feedbacks || [],
      notifications: (db.notifications || []).filter(
        (n) => !n.targetUserId || (user && (n.targetUserId === user.id || n.targetUserId === user.playerUid))
      ),
    });
  });

  // ============================================================================
  // HTTP SERVER, WEBSOCKET (/ws/live) & VITE MIDDLEWARE
  // ============================================================================

  const httpServer = createHttpServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws/live' });
  wss.on('error', (err) => {
    console.error('Live WebSocket server error:', err);
  });

  broadcastLiveEvent = (payload: Record<string, unknown>) => {
    const serialized = JSON.stringify(payload);
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(serialized);
      }
    }
  };

  wss.on('connection', (socket) => {
    const db = loadDb();
    syncLeaderboardWithUsers(db);
    socket.send(
      JSON.stringify({
        type: 'feed:init',
        feedbacks: db.feedbacks,
        recentWithdrawals: db.recentWithdrawals,
        leaderboard: db.leaderboard,
      })
    );
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`SkillBattle Unified Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
