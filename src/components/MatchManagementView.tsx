import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Edit3,
  Trash2,
  Users,
  Trophy,
  XCircle,
  X,
  CheckCircle2,
  Calculator,
  Globe,
  EyeOff,
  AlertCircle,
  Lock,
  UserMinus,
  Maximize2,
  Save,
} from 'lucide-react';
import { Match, MatchFormat, MatchStatus, TournamentCategory } from '../types';

function toLocalDateTimeInput(isoString: string): string {
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

type MatchFilterType = 'all' | MatchStatus | 'private';

interface MatchManagementViewProps {
  token: string;
  initialFilter?: MatchFilterType;
  navSignal?: number;
  onDataChanged: () => void;
  onSessionExpired?: () => void;
}

interface MatchFormState {
  title: string;
  game: string;
  map: string;
  format: MatchFormat;
  entryFee: string;
  prizePool: string;
  perKillPrize: string;
  rank1Prize: string;
  rank2Prize: string;
  rank3Prize: string;
  maxPlayers: string;
  scheduledAt: string;
  status: MatchStatus;
  roomId: string;
  roomPassword: string;
  categoryId: string;
  bannerUrl: string;
  isPrivate: boolean;
  inviteCode: string;
  gameRule: string;
  ageRestricted: boolean;
  minAge: string;
}

const DEFAULT_FORM: MatchFormState = {
  title: '',
  game: 'None',
  map: '',
  format: 'Squad',
  entryFee: '',
  prizePool: '',
  perKillPrize: '',
  rank1Prize: '',
  rank2Prize: '',
  rank3Prize: '',
  maxPlayers: '',
  scheduledAt: '',
  status: 'upcoming',
  roomId: '',
  roomPassword: '',
  categoryId: '',
  bannerUrl: '',
  isPrivate: false,
  inviteCode: '',
  gameRule: '',
  ageRestricted: false,
  minAge: '',
};

export const MatchManagementView: React.FC<MatchManagementViewProps> = ({
  token,
  initialFilter = 'all',
  navSignal = 0,
  onDataChanged,
  onSessionExpired,
}) => {
  const [matches, setMatches] = useState<Match[]>([]);
  const [categories, setCategories] = useState<TournamentCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<MatchFilterType>(initialFilter);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorFeedback, setErrorFeedback] = useState<string | null>(null);

  // Create / Edit Modal
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingMatch, setEditingMatch] = useState<Match | null>(null);
  const [form, setForm] = useState<MatchFormState>(DEFAULT_FORM);
  const [savingForm, setSavingForm] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isRuleFullScreen, setIsRuleFullScreen] = useState(false);

  // Joined Players & Results Modal
  const [resultsMatch, setResultsMatch] = useState<Match | null>(null);
  const [participantEdits, setParticipantEdits] = useState<
    Record<string, { kills: string; rank: string; prizeWon: string }>
  >({});
  const [markAsCompleted, setMarkAsCompleted] = useState(true);
  const [publishOnSave, setPublishOnSave] = useState(true);
  const [savingResults, setSavingResults] = useState(false);
  const [resultsError, setResultsError] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [removingPlayerId, setRemovingPlayerId] = useState<string | null>(null);

  useEffect(() => {
    if (navSignal > 0 && initialFilter) {
      setStatusFilter(initialFilter);
    }
  }, [navSignal, initialFilter]);

  const fetchMatches = useCallback(async () => {
    setLoading(true);
    try {
      const [mRes, cRes] = await Promise.all([
        fetch('/api/admin/matches', {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch('/api/admin/categories', {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);
      if (mRes.status === 401 || mRes.status === 403 || cRes.status === 401 || cRes.status === 403) {
        onSessionExpired?.();
        return;
      }
      if (mRes.ok) {
        const data = await mRes.json();
        setMatches(data.matches || []);
      } else {
        const data = await mRes.json().catch(() => ({}));
        setErrorFeedback(data?.error || 'Could not load matches.');
      }
      if (cRes.ok) {
        const cData = await cRes.json();
        setCategories(cData.categories || []);
      }
    } catch {
      setErrorFeedback('Network error while loading matches.');
    } finally {
      setLoading(false);
    }
  }, [token, onSessionExpired]);

  useEffect(() => {
    fetchMatches();
  }, [fetchMatches]);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 3500);
    return () => clearTimeout(timer);
  }, [feedback]);

  const openCreateModal = () => {
    setFormError(null);
    setEditingMatch(null);
    setIsRuleFullScreen(false);
    setForm({
      ...DEFAULT_FORM,
    });
    setIsFormOpen(true);
  };

  const openEditModal = (match: Match) => {
    setFormError(null);
    setErrorFeedback(null);
    setEditingMatch(match);
    setForm({
      title: match.title,
      game: match.game,
      map: match.map,
      format: match.format,
      entryFee: String(match.entryFee),
      prizePool: String(match.prizePool),
      perKillPrize: String(match.perKillPrize),
      rank1Prize: match.rank1Prize !== undefined ? String(match.rank1Prize) : '',
      rank2Prize: match.rank2Prize !== undefined ? String(match.rank2Prize) : '',
      rank3Prize: match.rank3Prize !== undefined ? String(match.rank3Prize) : '',
      maxPlayers: String(match.maxPlayers),
      scheduledAt: toLocalDateTimeInput(match.scheduledAt),
      status: match.status,
      roomId: match.roomId,
      roomPassword: match.roomPassword,
      categoryId: match.categoryId || '',
      bannerUrl: match.bannerUrl || '',
      isPrivate: Boolean(match.isPrivate),
      inviteCode: match.inviteCode || '',
      gameRule: match.gameRule || '',
      ageRestricted: Boolean(match.ageRestricted),
      minAge: match.minAge && match.minAge > 0 ? String(match.minAge) : '',
    });
    setIsFormOpen(true);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingForm(true);
    setFeedback(null);
    setErrorFeedback(null);
    setFormError(null);

    try {
      const parsedDate = form.scheduledAt ? new Date(form.scheduledAt) : null;
      if (parsedDate && Number.isNaN(parsedDate.getTime())) {
        setFormError('Please enter a valid scheduled date and time.');
        return;
      }

      const url = editingMatch ? `/api/admin/matches/${editingMatch.id}` : '/api/admin/matches';
      const method = editingMatch ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...form,
          entryFee: Math.max(0, Number(form.entryFee) || 0),
          prizePool: Math.max(0, Number(form.prizePool) || 0),
          perKillPrize: Math.max(0, Number(form.perKillPrize) || 0),
          rank1Prize: form.rank1Prize.trim() !== '' ? Math.max(0, Number(form.rank1Prize) || 0) : '',
          rank2Prize: form.rank2Prize.trim() !== '' ? Math.max(0, Number(form.rank2Prize) || 0) : '',
          rank3Prize: form.rank3Prize.trim() !== '' ? Math.max(0, Number(form.rank3Prize) || 0) : '',
          maxPlayers: Math.min(48, Math.max(2, Number(form.maxPlayers) || 48)),
          scheduledAt: parsedDate ? parsedDate.toISOString() : '',
          categoryId: form.categoryId || undefined,
          bannerUrl: form.bannerUrl.trim(),
          isPrivate: Boolean(form.isPrivate),
          inviteCode: form.isPrivate ? form.inviteCode.trim().toUpperCase() : undefined,
          gameRule: form.gameRule.trim(),
          ageRestricted: Boolean(form.ageRestricted),
          minAge: form.minAge.trim() ? Math.max(1, Math.min(100, Math.floor(Number(form.minAge) || 0))) : null,
        }),
      });

      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        if (editingMatch) {
          setMatches((prev) => prev.map((m) => (m.id === editingMatch.id ? data.match : m)));
          setFeedback(`Updated match ${data.match.code}: ${data.match.title}.`);
        } else {
          setMatches((prev) => [data.match, ...prev]);
          setFeedback(`Created new match ${data.match.code}: ${data.match.title}.`);
        }
        setIsFormOpen(false);
        onDataChanged();
      } else {
        setFormError(data?.error || 'Could not save match.');
      }
    } catch {
      setFormError('Network error while saving match.');
    } finally {
      setSavingForm(false);
    }
  };

  const handleCancelMatch = async (match: Match) => {
    setFeedback(null);
    setErrorFeedback(null);
    try {
      const res = await fetch(`/api/admin/matches/${match.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: 'cancelled' }),
      });

      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setMatches((prev) => prev.map((m) => (m.id === match.id ? data.match : m)));
        setFeedback(
          `Match ${match.code} cancelled. Entry fees have been automatically refunded to joined players.`
        );
        onDataChanged();
      } else {
        setErrorFeedback(data?.error || 'Could not cancel match.');
      }
    } catch {
      setErrorFeedback('Network error while cancelling match.');
    }
  };

  const handleDeleteMatch = async (match: Match) => {
    setFeedback(null);
    setErrorFeedback(null);
    try {
      const res = await fetch(`/api/admin/matches/${match.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      if (res.ok) {
        setMatches((prev) => prev.filter((m) => m.id !== match.id));
        setFeedback(`Match ${match.code} deleted.`);
        onDataChanged();
      } else {
        const data = await res.json().catch(() => ({}));
        setErrorFeedback(data?.error || 'Could not delete match.');
      }
    } catch {
      setErrorFeedback('Network error while deleting match.');
    }
  };

  const handleTogglePublish = async (match: Match) => {
    setFeedback(null);
    setErrorFeedback(null);
    const nextPublished = !match.publishedToUserPanel;
    try {
      const res = await fetch(`/api/admin/matches/${match.id}/publish`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ published: nextPublished }),
      });

      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setMatches((prev) => prev.map((m) => (m.id === match.id ? data.match : m)));
        setFeedback(
          nextPublished
            ? `Match ${match.code} published to User Panel.`
            : `Match ${match.code} removed from User Panel.`
        );
        onDataChanged();
      } else if (data?.error) {
        setErrorFeedback(data.error);
      }
    } catch {
      setErrorFeedback('Network error while updating publish status.');
    }
  };

  const openResultsModal = (match: Match) => {
    setResultsError(null);
    setConfirmRemoveId(null);
    setResultsMatch(match);
    const edits: Record<string, { kills: string; rank: string; prizeWon: string }> = {};
    match.participants.forEach((pt, idx) => {
      edits[pt.playerId] = {
        kills: pt.kills > 0 ? String(pt.kills) : '',
        rank: pt.rank ? String(pt.rank) : String(idx + 1),
        prizeWon: pt.prizeWon > 0 ? String(pt.prizeWon) : '',
      };
    });
    setParticipantEdits(edits);
    setMarkAsCompleted(true);
    setPublishOnSave(match.status === 'completed' ? Boolean(match.publishedToUserPanel) : true);
  };

  const handleRemoveParticipant = async (playerId: string) => {
    if (!resultsMatch) return;
    setRemovingPlayerId(playerId);
    setResultsError(null);
    try {
      const res = await fetch(`/api/admin/matches/${resultsMatch.id}/participants/${playerId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.match) {
        setResultsMatch(data.match);
        setMatches((prev) => prev.map((m) => (m.id === data.match.id ? data.match : m)));
        setParticipantEdits((prev) => {
          const next = { ...prev };
          delete next[playerId];
          return next;
        });
        setConfirmRemoveId(null);
        setFeedback(
          data.refundedAmount > 0
            ? `Participant removed and ₹${data.refundedAmount} entry fee refunded safely.`
            : 'Participant removed from match.'
        );
        onDataChanged();
      } else {
        setResultsError(data?.error || 'Could not remove participant.');
      }
    } catch {
      setResultsError('Network error while removing participant.');
    } finally {
      setRemovingPlayerId(null);
    }
  };

  const handleAutoCalculatePrizes = () => {
    if (!resultsMatch) return;
    const nextEdits = { ...participantEdits };
    const firstPlaceBonus =
      resultsMatch.rank1Prize !== undefined
        ? resultsMatch.rank1Prize
        : Math.round(resultsMatch.prizePool * 0.5);
    const secondPlaceBonus =
      resultsMatch.rank2Prize !== undefined
        ? resultsMatch.rank2Prize
        : Math.round(resultsMatch.prizePool * 0.25);
    const thirdPlaceBonus =
      resultsMatch.rank3Prize !== undefined
        ? resultsMatch.rank3Prize
        : Math.round(resultsMatch.prizePool * 0.1);

    resultsMatch.participants.forEach((pt, idx) => {
      const current = nextEdits[pt.playerId] || {
        kills: '',
        rank: String(idx + 1),
        prizeWon: '',
      };
      const rankNum = Number(current.rank) || 0;
      let rankBonus = 0;
      if (rankNum === 1) rankBonus = firstPlaceBonus;
      else if (rankNum === 2) rankBonus = secondPlaceBonus;
      else if (rankNum === 3) rankBonus = thirdPlaceBonus;

      const killReward = (Number(current.kills) || 0) * resultsMatch.perKillPrize;
      const total = rankBonus + killReward;
      nextEdits[pt.playerId] = {
        ...current,
        prizeWon: total > 0 ? String(total) : '',
      };
    });
    setParticipantEdits(nextEdits);
  };

  const handleSaveResults = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resultsMatch) return;
    setSavingResults(true);
    setResultsError(null);
    setFeedback(null);

    try {
      const resultsArray = resultsMatch.participants.map((pt, idx) => {
        const ed = participantEdits[pt.playerId] || {
          kills: '',
          rank: String(idx + 1),
          prizeWon: '',
        };
        return {
          playerId: pt.playerId,
          kills: Number(ed.kills) || 0,
          rank: ed.rank ? Number(ed.rank) : null,
          prizeWon: Number(ed.prizeWon) || 0,
        };
      });

      const res = await fetch(`/api/admin/matches/${resultsMatch.id}/results`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          results: resultsArray,
          markCompleted: markAsCompleted,
          publishToUserPanel: markAsCompleted ? publishOnSave : false,
        }),
      });

      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setMatches((prev) => prev.map((m) => (m.id === resultsMatch.id ? data.match : m)));
        setFeedback(
          `Match ${resultsMatch.code} results saved and prize winnings credited to players' winning balances.`
        );
        setResultsMatch(null);
        onDataChanged();
      } else {
        const data = await res.json().catch(() => ({}));
        setResultsError(data?.error || 'Could not save match results.');
      }
    } catch {
      setResultsError('Network error while saving match results.');
    } finally {
      setSavingResults(false);
    }
  };

  const filteredMatches =
    statusFilter === 'all'
      ? matches
      : statusFilter === 'private'
      ? matches.filter((m) => Boolean(m.isPrivate))
      : matches.filter((m) => m.status === statusFilter);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0f1624] border border-slate-800 rounded-xl p-3.5 sm:p-4">
        <div className="flex items-center gap-1 p-1 bg-[#090d16] border border-slate-800 rounded-xl overflow-x-auto">
          {(['all', 'active', 'upcoming', 'completed', 'cancelled', 'private'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg capitalize transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                statusFilter === st
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {st === 'all' ? 'All' : st === 'private' ? 'Private Contests' : st}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Create Match</span>
        </button>
      </div>

      {feedback && (
        <div className="px-4 py-3 rounded-xl bg-emerald-950/60 border border-emerald-800/70 flex items-center justify-between gap-2 text-xs text-emerald-200">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 text-emerald-400 hover:text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorFeedback && (
        <div className="px-4 py-3 rounded-xl bg-red-950/60 border border-red-800/70 flex items-center justify-between gap-2 text-xs text-red-200">
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{errorFeedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorFeedback(null)}
            className="p-1 text-red-400 hover:text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Mobile Match Cards (visible on smartphone / small screens) */}
      <div className="md:hidden space-y-3">
        {loading ? (
          [1, 2, 3].map((n) => (
            <div key={n} className="h-44 bg-[#0f1624] border border-slate-800 rounded-xl p-4 animate-pulse" />
          ))
        ) : filteredMatches.length === 0 ? (
          <div className="bg-[#0f1624] border border-slate-800 rounded-xl py-10 px-4 text-center text-sm text-slate-400">
            No matches found. Tap &ldquo;Create Match&rdquo; above to schedule one.
          </div>
        ) : (
          filteredMatches.map((match) => (
            <div
              key={match.id}
              className="bg-[#0f1624] border border-slate-800 rounded-xl p-4 space-y-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-white text-sm leading-snug flex items-center gap-1.5 flex-wrap">
                    <span>{match.title}</span>
                    {match.isPrivate && (
                      <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 font-semibold">
                        <Lock className="w-2.5 h-2.5" />
                        <span>{match.inviteCode || 'PRIVATE'}</span>
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400 flex items-center gap-1.5 mt-1 flex-wrap">
                    <span className="font-mono text-emerald-400">{match.code}</span>
                    <span>·</span>
                    <span>{match.game}</span>
                    <span>·</span>
                    <span>{match.map}</span>
                    <span>·</span>
                    <span>{match.format}</span>
                  </div>
                  {match.winnerName && (
                    <div className="text-xs text-amber-400 mt-1">
                      Winner: {match.winnerName} ({match.winnerUid})
                    </div>
                  )}
                </div>

                <div className="shrink-0 text-xs">
                  {match.status === 'active' && (
                    <span className="text-emerald-400 font-medium">Active</span>
                  )}
                  {match.status === 'upcoming' && (
                    <span className="text-amber-400 font-medium">Upcoming</span>
                  )}
                  {match.status === 'completed' && (
                    <div className="text-right">
                      <span className="text-slate-300 font-medium block">Completed</span>
                      <span
                        className={`text-[11px] font-medium ${
                          match.publishedToUserPanel ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                      >
                        {match.publishedToUserPanel ? 'Published' : 'Unpublished'}
                      </span>
                    </div>
                  )}
                  {match.status === 'cancelled' && (
                    <span className="text-red-400 font-medium">Cancelled</span>
                  )}
                </div>
              </div>

              {/* Match Economics & Slots Grid */}
              <div className="grid grid-cols-3 gap-2 py-2.5 px-3 bg-[#090d16] border border-slate-800/80 rounded-lg text-xs">
                <div>
                  <div className="text-slate-400 text-[11px]">Entry Fee</div>
                  <div className="font-mono tabular-nums font-semibold text-white mt-0.5">
                    ₹{match.entryFee.toLocaleString('en-IN')}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">Prize Pool</div>
                  <div className="font-mono tabular-nums font-semibold text-emerald-400 mt-0.5">
                    ₹{match.prizePool.toLocaleString('en-IN')}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">Joined / Kill</div>
                  <div className="font-mono tabular-nums text-slate-200 mt-0.5">
                    {match.participants.length}/{match.maxPlayers} · ₹{match.perKillPrize}
                  </div>
                </div>
              </div>

              {/* Room ID & Password */}
              <div className="flex items-center justify-between text-xs font-mono text-slate-300 px-1">
                <span>Room ID: {match.roomId}</span>
                <span>PW: {match.roomPassword}</span>
              </div>

              {/* Mobile Action Buttons */}
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => openResultsModal(match)}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-emerald-300 bg-emerald-950/50 hover:bg-emerald-900/60 border border-emerald-800/70 rounded-xl transition-colors cursor-pointer"
                >
                  <Users className="w-4 h-4" />
                  <span>Joined Players & Results ({match.participants.length})</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(match)}
                    className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit Match</span>
                  </button>

                  {match.status === 'completed' && (
                    <button
                      type="button"
                      onClick={() => handleTogglePublish(match)}
                      className={`flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border transition-colors cursor-pointer ${
                        match.publishedToUserPanel
                          ? 'text-slate-300 bg-slate-800 hover:bg-slate-700 border-slate-700'
                          : 'text-emerald-300 bg-emerald-950/50 hover:bg-emerald-900/60 border-emerald-800/70'
                      }`}
                    >
                      {match.publishedToUserPanel ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Unpublish</span>
                        </>
                      ) : (
                        <>
                          <Globe className="w-3.5 h-3.5" />
                          <span>Publish</span>
                        </>
                      )}
                    </button>
                  )}

                  {match.status !== 'cancelled' && match.status !== 'completed' && (
                    <button
                      type="button"
                      onClick={() => handleCancelMatch(match)}
                      className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-amber-300 bg-amber-950/40 hover:bg-amber-900/50 border border-amber-800/60 rounded-xl transition-colors cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Cancel</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDeleteMatch(match)}
                    className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-slate-400 hover:text-red-400 bg-slate-800/60 hover:bg-red-950/40 border border-slate-700/80 rounded-xl transition-colors cursor-pointer"
                    aria-label="Delete match"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Matches Table */}
      <div className="hidden md:block bg-[#0f1624] border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400">
                <th className="py-3.5 px-5 font-medium">Match Details</th>
                <th className="py-3.5 px-4 font-medium">Room Credentials</th>
                <th className="py-3.5 px-4 font-medium text-right">Entry Fee</th>
                <th className="py-3.5 px-4 font-medium text-right">Prize Pool</th>
                <th className="py-3.5 px-4 font-medium text-right">Players</th>
                <th className="py-3.5 px-4 font-medium">Status</th>
                <th className="py-3.5 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-sm">
              {loading ? (
                [1, 2, 3, 4].map((n) => (
                  <tr key={n}>
                    <td colSpan={7} className="py-4 px-5">
                      <div className="h-6 bg-slate-800/60 rounded animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : filteredMatches.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm text-slate-400">
                    No matches found in this category. Click &ldquo;Create Match&rdquo; to schedule one.
                  </td>
                </tr>
              ) : (
                filteredMatches.map((match) => (
                  <tr key={match.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3.5 px-5">
                      <div className="font-medium text-white flex items-center gap-1.5 flex-wrap">
                        <span>{match.title}</span>
                        {match.isPrivate && (
                          <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 font-semibold">
                            <Lock className="w-2.5 h-2.5" />
                            <span>{match.inviteCode || 'PRIVATE'}</span>
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                        <span className="font-mono text-emerald-400">{match.code}</span>
                        <span>·</span>
                        <span>{match.game}</span>
                        <span>·</span>
                        <span>{match.map}</span>
                        <span>·</span>
                        <span>{match.format}</span>
                      </div>
                      {match.winnerName && (
                        <div className="text-xs text-amber-400 mt-1">
                          Winner: {match.winnerName} ({match.winnerUid})
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-300">
                      <div>ID: {match.roomId}</div>
                      <div className="text-slate-400">PW: {match.roomPassword}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-white">
                      ₹{match.entryFee.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                      <div className="font-semibold text-emerald-400">
                        ₹{match.prizePool.toLocaleString('en-IN')}
                      </div>
                      <div className="text-xs text-slate-400">₹{match.perKillPrize}/kill</div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-200">
                      {match.participants.length} / {match.maxPlayers}
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      {match.status === 'active' && (
                        <span className="text-emerald-400 font-medium">Active</span>
                      )}
                      {match.status === 'upcoming' && (
                        <span className="text-amber-400 font-medium">Upcoming</span>
                      )}
                      {match.status === 'completed' && (
                        <div>
                          <span className="text-slate-300 font-medium block">Completed</span>
                          <span
                            className={`text-[11px] font-medium ${
                              match.publishedToUserPanel ? 'text-emerald-400' : 'text-slate-500'
                            }`}
                          >
                            {match.publishedToUserPanel ? 'Published to User Panel' : 'Not Published'}
                          </span>
                        </div>
                      )}
                      {match.status === 'cancelled' && (
                        <span className="text-red-400 font-medium">Cancelled</span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => openResultsModal(match)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-emerald-300 bg-emerald-950/50 hover:bg-emerald-900/60 border border-emerald-800/70 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                          title="View joined players and update match results"
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>Players & Results ({match.participants.length})</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditModal(match)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                          title="Edit match fee, prize, or details"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>

                        {match.status === 'completed' && (
                          <button
                            type="button"
                            onClick={() => handleTogglePublish(match)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                              match.publishedToUserPanel
                                ? 'text-slate-300 bg-slate-800 hover:bg-slate-700 border-slate-700'
                                : 'text-emerald-300 bg-emerald-950/50 hover:bg-emerald-900/60 border-emerald-800/70'
                            }`}
                            title={
                              match.publishedToUserPanel
                                ? 'Remove completed match from User Panel'
                                : 'Publish completed match to User Panel'
                            }
                          >
                            {match.publishedToUserPanel ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5" />
                                <span>Unpublish</span>
                              </>
                            ) : (
                              <>
                                <Globe className="w-3.5 h-3.5" />
                                <span>Publish to User Panel</span>
                              </>
                            )}
                          </button>
                        )}

                        {match.status !== 'cancelled' && match.status !== 'completed' && (
                          <button
                            type="button"
                            onClick={() => handleCancelMatch(match)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-amber-300 bg-amber-950/40 hover:bg-amber-900/50 border border-amber-800/60 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                            title="Cancel match and refund players"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Cancel</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleDeleteMatch(match)}
                          className="p-1.5 text-slate-400 hover:text-red-400 bg-slate-800/60 hover:bg-red-950/40 border border-slate-700/80 rounded-lg transition-colors cursor-pointer"
                          title="Delete match"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Match Bottom Sheet / Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4">
          <div className="w-full max-w-xl bg-[#0f1624] border-t sm:border border-slate-800 rounded-t-2xl sm:rounded-xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="sm:hidden w-10 h-1 bg-slate-700 rounded-full mx-auto mt-2.5" />

            <div className="px-5 sm:px-6 py-3.5 sm:py-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                {editingMatch ? `Edit Match (${editingMatch.code})` : 'Create Tournament Match'}
              </h3>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="p-4 sm:p-6 space-y-4 overflow-y-auto">
              {formError && (
                <div className="px-3.5 py-2.5 rounded-xl bg-red-950/60 border border-red-800/70 flex items-center justify-between gap-2 text-xs text-red-200">
                  <div className="flex items-center gap-2 min-w-0">
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                    <span>{formError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFormError(null)}
                    className="p-1 text-red-400 hover:text-white shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Match Title</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. BGMI Pro Scrims — Night Finals"
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-[#090d16] border border-slate-800 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Game</label>
                  <select
                    value={form.game}
                    onChange={(e) => setForm({ ...form, game: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2 text-sm bg-[#090d16] border border-slate-800 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="None">None</option>
                    <option value="BGMI">BGMI</option>
                    <option value="Free Fire MAX">Free Fire MAX</option>
                    <option value="Call of Duty Mobile">Call of Duty Mobile</option>
                    <option value="Valorant Mobile">Valorant Mobile</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-2 col-span-1 sm:col-span-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">Map</label>
                    <input
                      type="text"
                      required
                      value={form.map}
                      onChange={(e) => setForm({ ...form, map: e.target.value })}
                      placeholder="Enter map"
                      className="w-full min-h-[44px] px-3 py-2 text-sm bg-[#090d16] border border-slate-800 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">Format</label>
                    <select
                      value={form.format}
                      onChange={(e) => setForm({ ...form, format: e.target.value as MatchFormat })}
                      className="w-full min-h-[44px] px-3 py-2 text-sm bg-[#090d16] border border-slate-800 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                    >
                      <option value="Solo">Solo</option>
                      <option value="Duo">Duo</option>
                      <option value="Squad">Squad</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Entry Fee, Prize Pool, Per-Kill Prize */}
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Entry Fee (₹)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    placeholder="-"
                    value={form.entryFee}
                    onChange={(e) => setForm({ ...form, entryFee: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2 text-sm font-mono bg-[#090d16] border border-slate-800 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Prize Pool (₹)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    placeholder="-"
                    value={form.prizePool}
                    onChange={(e) => setForm({ ...form, prizePool: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2 text-sm font-mono bg-[#090d16] border border-slate-800 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Per-Kill (₹)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    placeholder="-"
                    value={form.perKillPrize}
                    onChange={(e) => setForm({ ...form, perKillPrize: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2 text-sm font-mono bg-[#090d16] border border-slate-800 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Rank 1, 2, 3 Explicit Prizes */}
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Rank 1 Prize (₹)</label>
                  <input
                    type="number"
                    min={0}
                    placeholder="Auto 50%"
                    value={form.rank1Prize}
                    onChange={(e) => setForm({ ...form, rank1Prize: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2 text-sm font-mono bg-[#090d16] border border-slate-800 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Rank 2 Prize (₹)</label>
                  <input
                    type="number"
                    min={0}
                    placeholder="Auto 25%"
                    value={form.rank2Prize}
                    onChange={(e) => setForm({ ...form, rank2Prize: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2 text-sm font-mono bg-[#090d16] border border-slate-800 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Rank 3 Prize (₹)</label>
                  <input
                    type="number"
                    min={0}
                    placeholder="Auto 10%"
                    value={form.rank3Prize}
                    onChange={(e) => setForm({ ...form, rank3Prize: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2 text-sm font-mono bg-[#090d16] border border-slate-800 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Max Players</label>
                  <input
                    type="number"
                    min={2}
                    max={48}
                    required
                    placeholder="-"
                    value={form.maxPlayers}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (raw === '') {
                        setForm({ ...form, maxPlayers: '' });
                        return;
                      }
                      const val = Number(raw);
                      if (!Number.isNaN(val)) {
                        setForm({
                          ...form,
                          maxPlayers: String(Math.min(48, Math.max(0, val))),
                        });
                      }
                    }}
                    className="w-full min-h-[44px] px-3 py-2 text-sm font-mono bg-[#090d16] border border-slate-800 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Room ID</label>
                  <input
                    type="text"
                    required
                    value={form.roomId}
                    onChange={(e) => setForm({ ...form, roomId: e.target.value })}
                    placeholder="Enter ID No"
                    className="w-full min-h-[44px] px-3 py-2 text-sm font-mono bg-[#090d16] border border-slate-800 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Room PW</label>
                  <input
                    type="text"
                    required
                    value={form.roomPassword}
                    onChange={(e) => setForm({ ...form, roomPassword: e.target.value })}
                    placeholder="Enter PW"
                    className="w-full min-h-[44px] px-3 py-2 text-sm font-mono bg-[#090d16] border border-slate-800 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Scheduled Date & Time</label>
                  <input
                    type="datetime-local"
                    required
                    value={form.scheduledAt}
                    onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2 text-sm bg-[#090d16] border border-slate-800 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Match Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as MatchStatus })}
                    className="w-full min-h-[44px] px-3 py-2 text-sm bg-[#090d16] border border-slate-800 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="upcoming">Upcoming</option>
                    <option value="active">Active (Live)</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled (Refund Entry Fees)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">User Category</label>
                  <select
                    value={form.categoryId}
                    onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2 text-sm bg-[#090d16] border border-slate-800 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="">General</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Match Banner URL</label>
                  <input
                    type="url"
                    value={form.bannerUrl}
                    onChange={(e) => setForm({ ...form, bannerUrl: e.target.value })}
                    placeholder="https://... (Enter match banner image URL)"
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-[#090d16] border border-slate-800 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Private Contest Options */}
              <div className="p-3 bg-[#090d16] border border-slate-800 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs text-purple-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isPrivate}
                    onChange={(e) => setForm({ ...form, isPrivate: e.target.checked })}
                    className="w-4 h-4 accent-purple-500"
                  />
                  <span>Private Contest (Invite Code Required)</span>
                </label>
                {form.isPrivate && (
                  <input
                    type="text"
                    value={form.inviteCode}
                    onChange={(e) => setForm({ ...form, inviteCode: e.target.value.toUpperCase() })}
                    placeholder="Invite Code (auto if blank)"
                    className="sm:w-48 min-h-[38px] px-3 py-1.5 text-xs font-mono bg-[#0f1624] border border-slate-700 rounded-lg text-white uppercase"
                  />
                )}
              </div>

              {/* Optional Age Restriction Override */}
              <div className="p-3 bg-[#090d16] border border-slate-800 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs text-cyan-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.ageRestricted}
                    onChange={(e) => setForm({ ...form, ageRestricted: e.target.checked })}
                    className="w-4 h-4 accent-cyan-500"
                  />
                  <span>Age-Restricted Tournament (Optional Override)</span>
                </label>
                {form.ageRestricted && (
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={form.minAge}
                    onChange={(e) => setForm({ ...form, minAge: e.target.value })}
                    placeholder="Min age (e.g. 18)"
                    className="sm:w-48 min-h-[38px] px-3 py-1.5 text-xs font-mono bg-[#0f1624] border border-slate-700 rounded-lg text-white"
                  />
                )}
              </div>

              {/* Match Game Rule */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-amber-400 uppercase tracking-wider">
                    GAME RULE (Match-Specific Override)
                  </label>
                  <div className="flex items-center gap-2">
                    {form.gameRule.trim() && (
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, gameRule: '' })}
                        className="text-[11px] font-medium text-slate-400 hover:text-red-300 cursor-pointer"
                      >
                        Clear Override
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsRuleFullScreen(true)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span>Full Screen</span>
                    </button>
                  </div>
                </div>
                <textarea
                  rows={3}
                  maxLength={8000}
                  value={form.gameRule}
                  onChange={(e) => setForm({ ...form, gameRule: e.target.value })}
                  placeholder="Leave blank to inherit from the selected Category's GAME RULE..."
                  className="w-full px-3.5 py-2 text-xs bg-[#090d16] border border-slate-800 rounded-xl text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-500"
                />
                {(() => {
                  const selectedCat = categories.find((c) => c.id === form.categoryId);
                  if (form.gameRule.trim()) {
                    return (
                      <p className="text-[11px] text-emerald-400">
                        Priority 1 active: Custom match-specific rule will be shown to players.
                      </p>
                    );
                  }
                  if (selectedCat?.gameRule?.trim()) {
                    return (
                      <p className="text-[11px] text-amber-300/90 line-clamp-2">
                        Priority 2 active: Inheriting rule from category &ldquo;{selectedCat.title}&rdquo; — {selectedCat.gameRule}
                      </p>
                    );
                  }
                  return (
                    <p className="text-[11px] text-slate-500">
                      Priority 3 active: Both match and category rules are empty; User Panel default rules will appear.
                    </p>
                  );
                })()}
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="min-h-[44px] px-4 py-2 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingForm}
                  className="min-h-[44px] px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
                >
                  {savingForm ? 'Saving...' : editingMatch ? 'Save Match Changes' : 'Create Match'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Full-Screen Match Rule Editor Overlay */}
      {isRuleFullScreen && (
        <div className="fixed inset-0 z-[60] bg-[#060911] flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
          <div className="px-4 sm:px-6 py-3.5 bg-[#0b101d] border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                MATCH GAME RULE EDITOR
              </div>
              <h3 className="text-base sm:text-lg font-bold text-white truncate">
                {form.title || 'New Match'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setIsRuleFullScreen(false)}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-white bg-slate-800/70 hover:bg-slate-800 rounded-xl cursor-pointer shrink-0"
              aria-label="Close full-screen rule editor"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 flex flex-col p-4 sm:p-6 max-w-4xl w-full mx-auto min-h-0 gap-3">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Write or paste match rules (leave blank to inherit from the selected Category):</span>
              <span className="font-mono text-slate-500 shrink-0">{form.gameRule.length} / 8000</span>
            </div>
            <textarea
              autoFocus
              maxLength={8000}
              value={form.gameRule}
              onChange={(e) => setForm({ ...form, gameRule: e.target.value })}
              placeholder="Enter Match Game Rules..."
              className="flex-1 w-full p-4 text-sm leading-relaxed bg-[#0b101d] border border-slate-700 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-500 resize-none"
            />
          </div>

          <div className="px-4 sm:px-6 py-3.5 bg-[#0b101d] border-t border-slate-800 flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setIsRuleFullScreen(false)}
              className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Done</span>
            </button>
          </div>
        </div>
      )}

      {/* Joined Players & Match Results Bottom Sheet / Modal */}
      {resultsMatch && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4">
          <div className="w-full max-w-3xl bg-[#0f1624] border-t sm:border border-slate-800 rounded-t-2xl sm:rounded-xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="sm:hidden w-10 h-1 bg-slate-700 rounded-full mx-auto mt-2.5" />

            <div className="px-5 sm:px-6 py-3.5 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-emerald-400 shrink-0" />
                  <h3 className="text-sm sm:text-base font-bold text-white truncate">
                    Players & Results — {resultsMatch.title}
                  </h3>
                </div>
                <p className="text-xs text-slate-400 mt-0.5 truncate">
                  {resultsMatch.code} · Prize: ₹{resultsMatch.prizePool.toLocaleString('en-IN')} · ₹
                  {resultsMatch.perKillPrize}/kill · {resultsMatch.participants.length}/{resultsMatch.maxPlayers} joined
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResultsMatch(null)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-white rounded-lg shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveResults} className="p-4 sm:p-6 space-y-4 overflow-y-auto">
              {resultsError && (
                <div className="px-3.5 py-2.5 rounded-xl bg-red-950/60 border border-red-800/70 flex items-center justify-between gap-2 text-xs text-red-200">
                  <div className="flex items-center gap-2 min-w-0">
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                    <span>{resultsError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setResultsError(null)}
                    className="p-1 text-red-400 hover:text-white shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              {resultsMatch.participants.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-400 bg-[#090d16] border border-slate-800 rounded-xl">
                  No players have joined this match yet.
                </div>
              ) : (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs text-slate-400">
                      Update player rank, kills, and prize payout. Winnings automatically credit each player&apos;s withdrawable winning balance.
                    </p>
                    <button
                      type="button"
                      onClick={handleAutoCalculatePrizes}
                      className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-emerald-300 bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-800 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Calculator className="w-3.5 h-3.5" />
                      <span>Auto-Calculate Prizes</span>
                    </button>
                  </div>

                  {/* Mobile Stacked Participant Cards */}
                  <div className="sm:hidden space-y-2.5">
                    {resultsMatch.participants.map((pt, idx) => {
                      const edit = participantEdits[pt.playerId] || {
                        kills: '',
                        rank: String(idx + 1),
                        prizeWon: '',
                      };
                      const canRemove =
                        resultsMatch.status !== 'completed' && resultsMatch.status !== 'cancelled';
                      return (
                        <div
                          key={pt.playerId}
                          className="p-3.5 bg-[#090d16] border border-slate-800 rounded-xl space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-sm font-medium text-white">{pt.gameId}</div>
                              <div className="text-xs font-mono text-slate-400">
                                <span className="text-emerald-400">{pt.uid}</span> · User: {pt.playerName}
                              </div>
                            </div>
                            {canRemove && (
                              <div className="shrink-0">
                                {confirmRemoveId === pt.playerId ? (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={removingPlayerId === pt.playerId}
                                      onClick={() => handleRemoveParticipant(pt.playerId)}
                                      className="px-2 py-1 text-[11px] font-semibold bg-red-600 text-white rounded cursor-pointer"
                                    >
                                      Confirm Refund
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmRemoveId(null)}
                                      className="px-2 py-1 text-[11px] bg-slate-800 text-slate-300 rounded cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmRemoveId(pt.playerId)}
                                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-red-300 bg-red-950/40 border border-red-800/50 rounded-lg cursor-pointer"
                                  >
                                    <UserMinus className="w-3 h-3" />
                                    <span>Remove</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>

                          <div className="grid grid-cols-3 gap-2.5">
                            <div>
                              <label className="block text-[11px] text-slate-400 mb-1">Rank (#)</label>
                              <input
                                type="number"
                                min={1}
                                max={100}
                                placeholder={String(idx + 1)}
                                value={edit.rank}
                                onChange={(e) =>
                                  setParticipantEdits({
                                    ...participantEdits,
                                    [pt.playerId]: { ...edit, rank: e.target.value },
                                  })
                                }
                                className="w-full min-h-[40px] px-2.5 py-1.5 bg-[#0f1624] border border-slate-700 rounded-lg text-white font-mono text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-slate-400 mb-1">Kills</label>
                              <input
                                type="number"
                                min={0}
                                placeholder="—"
                                value={edit.kills}
                                onChange={(e) =>
                                  setParticipantEdits({
                                    ...participantEdits,
                                    [pt.playerId]: { ...edit, kills: e.target.value },
                                  })
                                }
                                className="w-full min-h-[40px] px-2.5 py-1.5 bg-[#0f1624] border border-slate-700 rounded-lg text-white font-mono text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-slate-400 mb-1">Prize (₹)</label>
                              <input
                                type="number"
                                min={0}
                                placeholder="—"
                                value={edit.prizeWon}
                                onChange={(e) =>
                                  setParticipantEdits({
                                    ...participantEdits,
                                    [pt.playerId]: { ...edit, prizeWon: e.target.value },
                                  })
                                }
                                className="w-full min-h-[40px] px-2.5 py-1.5 bg-[#0f1624] border border-slate-700 rounded-lg text-emerald-400 font-semibold font-mono text-xs"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop Participant Table */}
                  <div className="hidden sm:block border border-slate-800 rounded-xl overflow-hidden">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#090d16] border-b border-slate-800 text-slate-400">
                          <th className="py-2.5 px-4 font-medium">Game Name &amp; UID</th>
                          <th className="py-2.5 px-3 font-medium">User Name</th>
                          <th className="py-2.5 px-3 font-medium w-24">Rank (#)</th>
                          <th className="py-2.5 px-3 font-medium w-24">Kills</th>
                          <th className="py-2.5 px-4 font-medium w-32">Prize Won (₹)</th>
                          <th className="py-2.5 px-3 font-medium text-right">Remove</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {resultsMatch.participants.map((pt, idx) => {
                          const edit = participantEdits[pt.playerId] || {
                            kills: '',
                            rank: String(idx + 1),
                            prizeWon: '',
                          };
                          const canRemove =
                            resultsMatch.status !== 'completed' && resultsMatch.status !== 'cancelled';
                          return (
                            <tr key={pt.playerId} className="hover:bg-slate-800/20">
                              <td className="py-2.5 px-4">
                                <div className="font-medium text-white text-sm">{pt.gameId}</div>
                                <div className="font-mono text-emerald-400">{pt.uid}</div>
                              </td>
                              <td className="py-2.5 px-3 text-slate-300">{pt.playerName}</td>
                              <td className="py-2.5 px-3">
                                <input
                                  type="number"
                                  min={1}
                                  max={100}
                                  placeholder={String(idx + 1)}
                                  value={edit.rank}
                                  onChange={(e) =>
                                    setParticipantEdits({
                                      ...participantEdits,
                                      [pt.playerId]: { ...edit, rank: e.target.value },
                                    })
                                  }
                                  className="w-20 px-2.5 py-1.5 bg-[#090d16] border border-slate-700 rounded text-white font-mono text-xs focus:outline-none focus:border-emerald-500"
                                />
                              </td>
                              <td className="py-2.5 px-3">
                                <input
                                  type="number"
                                  min={0}
                                  placeholder="—"
                                  value={edit.kills}
                                  onChange={(e) =>
                                    setParticipantEdits({
                                      ...participantEdits,
                                      [pt.playerId]: { ...edit, kills: e.target.value },
                                    })
                                  }
                                  className="w-20 px-2.5 py-1.5 bg-[#090d16] border border-slate-700 rounded text-white font-mono text-xs focus:outline-none focus:border-emerald-500"
                                />
                              </td>
                              <td className="py-2.5 px-4">
                                <input
                                  type="number"
                                  min={0}
                                  placeholder="—"
                                  value={edit.prizeWon}
                                  onChange={(e) =>
                                    setParticipantEdits({
                                      ...participantEdits,
                                      [pt.playerId]: { ...edit, prizeWon: e.target.value },
                                    })
                                  }
                                  className="w-28 px-2.5 py-1.5 bg-[#090d16] border border-slate-700 rounded text-emerald-400 font-semibold font-mono text-xs focus:outline-none focus:border-emerald-500"
                                />
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                {canRemove ? (
                                  confirmRemoveId === pt.playerId ? (
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        disabled={removingPlayerId === pt.playerId}
                                        onClick={() => handleRemoveParticipant(pt.playerId)}
                                        className="px-2 py-1 text-[11px] font-semibold bg-red-600 hover:bg-red-500 text-white rounded cursor-pointer"
                                      >
                                        Refund
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmRemoveId(null)}
                                        className="px-2 py-1 text-[11px] bg-slate-800 text-slate-300 rounded cursor-pointer"
                                      >
                                        No
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmRemoveId(pt.playerId)}
                                      className="p-1.5 text-slate-400 hover:text-red-400 bg-slate-800/70 hover:bg-red-950/40 rounded-lg cursor-pointer"
                                      title="Remove participant and refund entry fee"
                                    >
                                      <UserMinus className="w-3.5 h-3.5" />
                                    </button>
                                  )
                                ) : (
                                  <span className="text-[11px] text-slate-600">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="space-y-2 py-1">
                    <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={markAsCompleted}
                        onChange={(e) => setMarkAsCompleted(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-700 bg-[#090d16] text-emerald-500 focus:ring-0"
                      />
                      <span>Mark match status as Completed upon saving results</span>
                    </label>

                    {(markAsCompleted || resultsMatch.status === 'completed') && (
                      <label className="flex items-center gap-2.5 text-xs text-emerald-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={publishOnSave}
                          onChange={(e) => setPublishOnSave(e.target.checked)}
                          className="w-4 h-4 rounded border-slate-700 bg-[#090d16] text-emerald-500 focus:ring-0"
                        />
                        <span>Publish completed match &amp; results to User Panel</span>
                      </label>
                    )}
                  </div>
                </>
              )}

              <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setResultsMatch(null)}
                  className="min-h-[44px] px-4 py-2 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors cursor-pointer"
                >
                  Close
                </button>
                {resultsMatch.participants.length > 0 && (
                  <button
                    type="submit"
                    disabled={savingResults}
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{savingResults ? 'Updating...' : 'Save Results & Credit Wallets'}</span>
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
