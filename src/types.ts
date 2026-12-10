export type UserRole = 'admin' | 'player';

export type PlayerStatus = 'active' | 'blocked';

export interface Player {
  id: string;
  uid: string;
  name: string;
  firstName?: string;
  lastName?: string;
  username?: string;
  email: string;
  mobile?: string;
  countryCode?: string;
  gameId: string;
  gameName?: string;
  gameUid?: string;
  role: 'player';
  walletBalance: number;
  depositedBalance?: number;
  winningBalance?: number;
  bonusBalance?: number;
  totalWinnings: number;
  matchesPlayed: number;
  matchesWon: number;
  totalKills: number;
  winRate?: number;
  status: PlayerStatus;
  isGuest?: boolean;
  restricted?: boolean;
  restrictionReason?: string;
  referralCode?: string;
  myReferralCode?: string;
  referredCount?: number;
  referralEarnings?: number;
  rankTitle?: string;
  level?: number;
  dateOfBirth?: string;
  termsVersionAccepted?: string;
  privacyVersionAccepted?: string;
  legalAcceptedAt?: string;
  marketingConsent?: boolean;
  createdAt: string;
  lastActiveAt: string;
}

export interface ConsentRecord {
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
}

export interface PlayerDetails extends Player {
  joinedMatches: {
    matchId: string;
    matchCode: string;
    title: string;
    game: string;
    scheduledAt: string;
    status: MatchStatus;
    entryFee: number;
    kills: number;
    rank: number | null;
    prizeWon: number;
  }[];
  withdrawals: WithdrawalRequest[];
  deposits: DepositRequest[];
  tickets: SupportTicket[];
  promoSubmissions: PromoSubmission[];
  consentRecords?: ConsentRecord[];
}

export type MatchStatus = 'upcoming' | 'active' | 'completed' | 'cancelled';
export type MatchFormat = 'Solo' | 'Duo' | 'Squad';

export interface MatchParticipant {
  playerId: string;
  uid: string;
  playerName: string;
  gameId: string;
  position?: number;
  joinedAt: string;
  kills: number;
  rank: number | null;
  prizeWon: number;
  resultUpdated?: boolean;
}

export interface Match {
  id: string;
  code: string;
  title: string;
  game: string;
  mode?: string;
  map: string;
  format: MatchFormat;
  entryFee: number;
  prizePool: number;
  perKillPrize: number;
  maxPlayers: number;
  filledSlots?: number;
  scheduledAt: string;
  startTime?: string;
  status: MatchStatus;
  roomId: string;
  roomPassword: string;
  winnerUid?: string;
  winnerName?: string;
  publishedToUserPanel?: boolean;
  publishedAt?: string;
  categoryId?: string;
  rank1Prize?: number;
  rank2Prize?: number;
  rank3Prize?: number;
  bannerUrl?: string;
  isPrivate?: boolean;
  inviteCode?: string;
  hostUsername?: string;
  hostUid?: string;
  gameRule?: string;
  categoryGameRule?: string;
  resolvedGameRule?: string;
  ruleSource?: 'match' | 'category' | 'default';
  ageRestricted?: boolean;
  minAge?: number | null;
  participants: MatchParticipant[];
}

export type WithdrawalStatus = 'pending' | 'approved' | 'rejected';

export interface WithdrawalRequest {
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
}

export type DepositStatus = 'PENDING' | 'SUCCESS' | 'REJECTED';

export interface DepositRequest {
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
}

export interface PaymentSettings {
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

export interface AppControlSettings {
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

export type CategoryArtVariant = 'battle' | 'headshot' | 'yellow' | 'promo';

export interface TournamentCategory {
  id: string;
  slug: string;
  title: string;
  shortTag: string;
  accentGradient: string;
  artVariant: CategoryArtVariant;
  badgeLabel: string;
  isPrivateContest?: boolean;
  bannerUrl?: string;
  gameRule?: string;
}

export interface BannerItem {
  id: string;
  imageUrl: string;
  badgeText?: string;
  title?: string;
  subtitle?: string;
  targetMatchId?: string;
  active: boolean;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  category?: string;
  date: string;
  pinned?: boolean;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  targetUserId?: string;
  createdAt: string;
}

export interface PromoSubmission {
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

export interface SupportTicket {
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

export interface FeedbackEntry {
  id: string;
  userId?: string;
  username: string;
  rating: number;
  comment: string;
  createdAt: string;
  avatarUrl?: string;
}

export interface LeaderboardEntry {
  rank: number;
  username: string;
  playerUid?: string;
  gameId: string;
  matches: number;
  kills: number;
  winnings: number;
  avatarUrl?: string;
}

export interface AuditLogEntry {
  id: string;
  adminId: string;
  adminEmail: string;
  action: string;
  targetType: string;
  targetId?: string;
  details: string;
  createdAt: string;
}

export interface AdminDashboardStats {
  totalPlayers: number;
  activePlayers: number;
  blockedPlayers: number;
  restrictedPlayers?: number;
  guestPlayers?: number;
  totalMatches: number;
  activeMatches: number;
  upcomingMatches: number;
  completedMatches: number;
  privateMatchesCount?: number;
  totalWalletBalance: number;
  pendingWithdrawalsCount: number;
  pendingWithdrawalsAmount: number;
  pendingDepositsCount?: number;
  pendingPromosCount?: number;
  openTicketsCount?: number;
  feedbacksCount?: number;
  maintenanceMode?: boolean;
}

export interface AuthSession {
  token: string;
  user: {
    id: string;
    uid?: string;
    name: string;
    email: string;
    role: UserRole;
  };
}
