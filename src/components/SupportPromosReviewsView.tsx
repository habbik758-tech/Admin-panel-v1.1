import React, { useState, useEffect, useCallback } from 'react';
import {
  LifeBuoy,
  Youtube,
  MessageSquareHeart,
  RefreshCw,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Star,
  Trash2,
  Send,
  AlertCircle,
  Clock,
  ShieldAlert,
} from 'lucide-react';
import { FeedbackEntry, PromoSubmission, SupportTicket } from '../types';

interface SupportPromosReviewsViewProps {
  token: string;
  initialSubTab?: 'tickets' | 'promos' | 'feedbacks';
  navSignal?: number;
  onDataChanged: () => void;
  onSessionExpired?: () => void;
}

const isSafeExternalUrl = (value?: string): boolean => {
  if (!value) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};

export const SupportPromosReviewsView: React.FC<SupportPromosReviewsViewProps> = ({
  token,
  initialSubTab = 'tickets',
  navSignal = 0,
  onDataChanged,
  onSessionExpired,
}) => {
  const [subTab, setSubTab] = useState<'tickets' | 'promos' | 'feedbacks'>(initialSubTab);

  // Sync deep link from dashboard review queue
  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab, navSignal]);

  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [promos, setPromos] = useState<PromoSubmission[]>([]);
  const [feedbacks, setFeedbacks] = useState<FeedbackEntry[]>([]);
  const [defaultPromoReward, setDefaultPromoReward] = useState<number>(250);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Ticket states
  const [ticketFilter, setTicketFilter] = useState<'all' | 'Open' | 'Resolved'>('all');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [ticketReplyDrafts, setTicketReplyDrafts] = useState<Record<string, string>>({});
  const [savingTicketId, setSavingTicketId] = useState<string | null>(null);

  // Promo states
  const [promoFilter, setPromoFilter] = useState<'all' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED'>('all');
  const [promoRewards, setPromoRewards] = useState<Record<string, string>>({});
  const [promoNotes, setPromoNotes] = useState<Record<string, string>>({});
  const [processingPromoId, setProcessingPromoId] = useState<string | null>(null);

  // Feedback states
  const [confirmDeleteFeedbackId, setConfirmDeleteFeedbackId] = useState<string | null>(null);
  const [deletingFeedbackId, setDeletingFeedbackId] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [ticketsRes, promosRes, feedbacksRes, settingsRes] = await Promise.all([
        fetch('/api/admin/tickets', { headers }),
        fetch('/api/admin/promos', { headers }),
        fetch('/api/admin/feedbacks', { headers }),
        fetch('/api/admin/settings', { headers }),
      ]);

      if ([ticketsRes, promosRes, feedbacksRes, settingsRes].some((r) => r.status === 401 || r.status === 403)) {
        onSessionExpired?.();
        return;
      }

      if (!ticketsRes.ok || !promosRes.ok || !feedbacksRes.ok) {
        setError('Failed to load support, promo, or feedback records.');
        return;
      }

      const [tData, pData, fData, sData] = await Promise.all([
        ticketsRes.json(),
        promosRes.json(),
        feedbacksRes.json(),
        settingsRes.ok ? settingsRes.json() : Promise.resolve({}),
      ]);

      const fetchedTickets: SupportTicket[] = tData.tickets || [];
      const fetchedPromos: PromoSubmission[] = pData.promos || [];
      const fetchedFeedbacks: FeedbackEntry[] = fData.feedbacks || [];
      const rewardFromSettings = Number(sData?.settings?.promoChallengeReward ?? 250) || 250;

      setTickets(fetchedTickets);
      setPromos(fetchedPromos);
      setFeedbacks(fetchedFeedbacks);
      setDefaultPromoReward(rewardFromSettings);

      setTicketReplyDrafts((prev) => {
        const next = { ...prev };
        for (const t of fetchedTickets) {
          if (next[t.id] === undefined) {
            next[t.id] = t.adminReply || '';
          }
        }
        return next;
      });

      setPromoRewards((prev) => {
        const next = { ...prev };
        for (const p of fetchedPromos) {
          if (next[p.id] === undefined) {
            next[p.id] = String(p.rewardAmount ?? rewardFromSettings);
          }
        }
        return next;
      });

      setPromoNotes((prev) => {
        const next = { ...prev };
        for (const p of fetchedPromos) {
          if (next[p.id] === undefined) {
            next[p.id] = p.adminNote || '';
          }
        }
        return next;
      });

      setSelectedTicketId((prev) => {
        if (prev && fetchedTickets.some((t) => t.id === prev)) return prev;
        return fetchedTickets[0]?.id || null;
      });
    } catch {
      setError('Network error while loading support & review queues.');
    } finally {
      setLoading(false);
    }
  }, [token, onSessionExpired]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const showNotice = (type: 'success' | 'error', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => setNotice(null), 4000);
  };

  const handleUpdateTicket = async (
    ticket: SupportTicket,
    nextStatus?: 'Open' | 'Resolved'
  ) => {
    setSavingTicketId(ticket.id);
    try {
      const replyText = (ticketReplyDrafts[ticket.id] ?? ticket.adminReply ?? '').trim();
      const res = await fetch(`/api/admin/tickets/${ticket.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          adminReply: replyText,
          status: nextStatus ?? ticket.status,
        }),
      });

      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showNotice('error', data?.error || 'Failed to update support ticket.');
        return;
      }

      if (data.ticket) {
        setTickets((prev) => prev.map((t) => (t.id === ticket.id ? data.ticket : t)));
      }
      showNotice(
        'success',
        nextStatus
          ? `Ticket marked ${nextStatus} and synced to user.`
          : 'Admin reply saved and synced to user.'
      );
      onDataChanged();
    } catch {
      showNotice('error', 'Network error while updating ticket.');
    } finally {
      setSavingTicketId(null);
    }
  };

  const handlePromoAction = async (
    promo: PromoSubmission,
    status: 'APPROVED' | 'REJECTED'
  ) => {
    if (promo.status === 'APPROVED' || promo.creditedAt) {
      showNotice('error', 'Promo reward has already been credited.');
      return;
    }

    const parsedReward = Number(promoRewards[promo.id] ?? defaultPromoReward);
    if (status === 'APPROVED' && (!Number.isFinite(parsedReward) || parsedReward <= 0)) {
      showNotice('error', 'Enter a valid positive reward amount before approving.');
      return;
    }

    setProcessingPromoId(promo.id);
    try {
      const res = await fetch(`/api/admin/promos/${promo.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status,
          rewardAmount: status === 'APPROVED' ? Math.round(parsedReward) : 0,
          adminNote: (promoNotes[promo.id] || '').trim(),
        }),
      });

      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showNotice('error', data?.error || 'Failed to process promo submission.');
        return;
      }

      if (data.promo) {
        setPromos((prev) => prev.map((p) => (p.id === promo.id ? data.promo : p)));
      }
      showNotice(
        'success',
        status === 'APPROVED'
          ? `Promo approved and ₹${Math.round(parsedReward)} credited to ${promo.playerName || promo.userId}.`
          : 'Promo submission rejected.'
      );
      onDataChanged();
    } catch {
      showNotice('error', 'Network error while processing promo submission.');
    } finally {
      setProcessingPromoId(null);
    }
  };

  const handleDeleteFeedback = async (id: string) => {
    setDeletingFeedbackId(id);
    try {
      const res = await fetch(`/api/admin/feedbacks/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showNotice('error', data?.error || 'Failed to delete feedback.');
        return;
      }

      setFeedbacks((prev) => prev.filter((f) => f.id !== id));
      setConfirmDeleteFeedbackId(null);
      showNotice('success', 'Feedback entry removed.');
      onDataChanged();
    } catch {
      showNotice('error', 'Network error while deleting feedback.');
    } finally {
      setDeletingFeedbackId(null);
    }
  };

  const openTicketsCount = tickets.filter((t) => t.status === 'Open').length;
  const pendingPromosCount = promos.filter((p) => p.status === 'UNDER_REVIEW').length;

  const filteredTickets = tickets.filter((t) =>
    ticketFilter === 'all' ? true : t.status === ticketFilter
  );
  const selectedTicket =
    filteredTickets.find((t) => t.id === selectedTicketId) ||
    filteredTickets[0] ||
    null;

  const filteredPromos = promos.filter((p) =>
    promoFilter === 'all' ? true : p.status === promoFilter
  );

  const avgRating =
    feedbacks.length > 0
      ? (feedbacks.reduce((sum, f) => sum + Number(f.rating || 0), 0) / feedbacks.length).toFixed(1)
      : '—';

  return (
    <div className="space-y-5">
      {/* Header & Sub-tab Switcher */}
      <div className="bg-[#0f1624] border border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <LifeBuoy className="w-5 h-5 text-cyan-400" />
            <span>Support, YT Promos &amp; Reviews</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Respond to player support tickets, review YT Shorts challenges with atomic wallet payouts, and moderate feedback.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('tickets')}
            className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
              subTab === 'tickets'
                ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                : 'bg-[#090d16] text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            <LifeBuoy className="w-3.5 h-3.5" />
            <span>Support Tickets</span>
            {openTicketsCount > 0 && (
              <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 font-mono text-[10px]">
                {openTicketsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSubTab('promos')}
            className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
              subTab === 'promos'
                ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                : 'bg-[#090d16] text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            <Youtube className="w-3.5 h-3.5" />
            <span>YT Shorts Promos</span>
            {pendingPromosCount > 0 && (
              <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 font-mono text-[10px]">
                {pendingPromosCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSubTab('feedbacks')}
            className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
              subTab === 'feedbacks'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                : 'bg-[#090d16] text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            <MessageSquareHeart className="w-3.5 h-3.5" />
            <span>Feedback ({feedbacks.length})</span>
          </button>

          <button
            type="button"
            onClick={fetchAll}
            disabled={loading}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs font-medium flex items-center gap-2 ${
            notice.type === 'success'
              ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
              : 'bg-red-950/60 border-red-500/40 text-red-200'
          }`}
        >
          {notice.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {error && (
        <div className="bg-red-950/50 border border-red-700/60 rounded-xl p-4 text-xs text-red-200 flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={fetchAll}
            className="px-3 py-1.5 bg-red-800/70 hover:bg-red-700 rounded-lg font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* SUB-TAB 1: SUPPORT TICKETS */}
      {subTab === 'tickets' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(['all', 'Open', 'Resolved'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setTicketFilter(status)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                    ticketFilter === status
                      ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                      : 'bg-[#0f1624] border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {status === 'all' ? `All (${tickets.length})` : status}
                </button>
              ))}
            </div>
            <div className="text-xs text-slate-400">
              {openTicketsCount} open · {tickets.length - openTicketsCount} resolved
            </div>
          </div>

          {loading ? (
            <div className="bg-[#0f1624] border border-slate-800 rounded-xl p-8 text-center text-xs text-slate-400">
              Loading support tickets...
            </div>
          ) : filteredTickets.length === 0 ? (
            <div className="bg-[#0f1624] border border-slate-800 rounded-xl p-8 text-center text-xs text-slate-500">
              No support tickets match the selected filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Ticket List */}
              <div className="lg:col-span-5 space-y-2.5 max-h-[600px] overflow-y-auto pr-0.5">
                {filteredTickets.map((t) => {
                  const isSelected = selectedTicket?.id === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedTicketId(t.id)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                        isSelected
                          ? 'bg-[#131d31] border-cyan-500/50'
                          : 'bg-[#0f1624] border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-white truncate">{t.subject}</span>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded shrink-0 ${
                            t.status === 'Open'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-emerald-500/20 text-emerald-300'
                          }`}
                        >
                          {t.status}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-400 gap-2">
                        <span className="truncate">
                          {t.username} {t.playerUid ? `(${t.playerUid})` : ''}
                        </span>
                        <span className="font-mono text-slate-500 shrink-0">
                          {new Date(t.createdAt).toLocaleDateString('en-IN')}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 line-clamp-2">{t.message}</p>
                    </button>
                  );
                })}
              </div>

              {/* Ticket Detail & Reply Panel */}
              <div className="lg:col-span-7 bg-[#0f1624] border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
                {selectedTicket ? (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded ${
                              selectedTicket.status === 'Open'
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'bg-emerald-500/20 text-emerald-300'
                            }`}
                          >
                            {selectedTicket.status}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500">{selectedTicket.id}</span>
                        </div>
                        <h3 className="text-sm sm:text-base font-bold text-white mt-1.5">
                          {selectedTicket.subject}
                        </h3>
                        <div className="text-xs text-slate-400 mt-1">
                          Player: <span className="text-slate-200 font-medium">{selectedTicket.username}</span>{' '}
                          {selectedTicket.playerUid && (
                            <span className="font-mono text-cyan-400">({selectedTicket.playerUid})</span>
                          )}
                          <span className="mx-1.5 text-slate-600">·</span>
                          <span>{new Date(selectedTicket.createdAt).toLocaleString('en-IN')}</span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-[#090d16] border border-slate-800 rounded-xl p-3.5 space-y-1">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Player Message
                      </div>
                      <p className="text-xs sm:text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
                        {selectedTicket.message}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-slate-300">
                        Admin Reply (visible in User App Support)
                      </label>
                      <textarea
                        rows={4}
                        value={ticketReplyDrafts[selectedTicket.id] ?? ''}
                        onChange={(e) =>
                          setTicketReplyDrafts((prev) => ({
                            ...prev,
                            [selectedTicket.id]: e.target.value,
                          }))
                        }
                        placeholder="Write a clear response for the player..."
                        className="w-full px-3 py-2.5 text-xs sm:text-sm bg-[#090d16] border border-slate-800 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="text-[11px] text-slate-500 font-mono">
                        {selectedTicket.updatedAt
                          ? `Last updated: ${new Date(selectedTicket.updatedAt).toLocaleString('en-IN')}`
                          : 'Not yet replied'}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={savingTicketId === selectedTicket.id}
                          onClick={() => handleUpdateTicket(selectedTicket)}
                          className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 rounded-lg cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Save Reply</span>
                        </button>

                        {selectedTicket.status === 'Open' ? (
                          <button
                            type="button"
                            disabled={savingTicketId === selectedTicket.id}
                            onClick={() => handleUpdateTicket(selectedTicket, 'Resolved')}
                            className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-lg cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Save &amp; Mark Resolved</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={savingTicketId === selectedTicket.id}
                            onClick={() => handleUpdateTicket(selectedTicket, 'Open')}
                            className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-amber-200 bg-amber-950/60 hover:bg-amber-900/60 border border-amber-700/60 disabled:opacity-50 rounded-lg cursor-pointer"
                          >
                            <Clock className="w-3.5 h-3.5" />
                            <span>Reopen Ticket</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="py-12 text-center text-xs text-slate-500">
                    Select a ticket to view details and reply.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: YT SHORTS PROMOS */}
      {subTab === 'promos' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'UNDER_REVIEW', 'APPROVED', 'REJECTED'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setPromoFilter(st)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                    promoFilter === st
                      ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                      : 'bg-[#0f1624] border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {st === 'all'
                    ? `All (${promos.length})`
                    : st === 'UNDER_REVIEW'
                    ? `Under Review (${pendingPromosCount})`
                    : st}
                </button>
              ))}
            </div>
            <div className="text-xs text-slate-400">
              Default Promo Reward: <span className="font-mono text-emerald-400">₹{defaultPromoReward}</span>
            </div>
          </div>

          {loading ? (
            <div className="bg-[#0f1624] border border-slate-800 rounded-xl p-8 text-center text-xs text-slate-400">
              Loading YouTube Shorts promo submissions...
            </div>
          ) : filteredPromos.length === 0 ? (
            <div className="bg-[#0f1624] border border-slate-800 rounded-xl p-8 text-center text-xs text-slate-500">
              No promo submissions match the selected filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredPromos.map((p) => {
                const isPending = p.status === 'UNDER_REVIEW';
                const isApproved = p.status === 'APPROVED' || Boolean(p.creditedAt);
                const validUrl = isSafeExternalUrl(p.videoUrl);
                return (
                  <div
                    key={p.id}
                    className="bg-[#0f1624] border border-slate-800 rounded-xl p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">
                          {p.channelName || 'YouTube Channel'}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          Player: <span className="text-slate-200 font-medium">{p.playerName || p.userId}</span>{' '}
                          {p.playerUid && <span className="font-mono text-cyan-400">({p.playerUid})</span>}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                          Submitted {new Date(p.createdAt).toLocaleString('en-IN')}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded shrink-0 ${
                          isApproved
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : p.status === 'REJECTED'
                            ? 'bg-red-500/20 text-red-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {p.status.replace('_', ' ')}
                      </span>
                    </div>

                    <div className="bg-[#090d16] border border-slate-800 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                      <span className="text-xs font-mono text-slate-300 truncate">{p.videoUrl}</span>
                      {validUrl ? (
                        <a
                          href={p.videoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-400 hover:text-cyan-300 shrink-0"
                        >
                          <span>Watch</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-amber-400 shrink-0">
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>Invalid URL</span>
                        </span>
                      )}
                    </div>

                    {isPending ? (
                      <div className="space-y-2.5 pt-1">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div>
                            <label className="block text-[11px] text-slate-400 mb-1">Reward (₹)</label>
                            <input
                              type="number"
                              min={1}
                              value={promoRewards[p.id] ?? String(defaultPromoReward)}
                              onChange={(e) =>
                                setPromoRewards((prev) => ({ ...prev, [p.id]: e.target.value }))
                              }
                              className="w-full min-h-[38px] px-2.5 py-1.5 text-xs font-mono bg-[#090d16] border border-slate-800 rounded-lg text-white"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-[11px] text-slate-400 mb-1">Admin Note (optional)</label>
                            <input
                              type="text"
                              value={promoNotes[p.id] ?? ''}
                              onChange={(e) =>
                                setPromoNotes((prev) => ({ ...prev, [p.id]: e.target.value }))
                              }
                              placeholder="Verification note or rejection reason..."
                              className="w-full min-h-[38px] px-2.5 py-1.5 text-xs bg-[#090d16] border border-slate-800 rounded-lg text-white"
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={processingPromoId === p.id}
                            onClick={() => handlePromoAction(p, 'REJECTED')}
                            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-200 bg-red-950/60 hover:bg-red-900/60 border border-red-800/60 disabled:opacity-50 rounded-lg cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                          <button
                            type="button"
                            disabled={processingPromoId === p.id}
                            onClick={() => handlePromoAction(p, 'APPROVED')}
                            className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-lg cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve &amp; Credit</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="pt-1 border-t border-slate-800/70 flex flex-wrap items-center justify-between gap-2 text-xs">
                        {isApproved ? (
                          <span className="font-mono font-semibold text-emerald-400">
                            Credited ₹{p.rewardAmount ?? defaultPromoReward}
                          </span>
                        ) : (
                          <span className="text-red-400 font-medium">No reward credited</span>
                        )}
                        <div className="text-slate-400 text-[11px] truncate">
                          {p.adminNote ? `Note: ${p.adminNote}` : p.processedAt ? `Processed ${new Date(p.processedAt).toLocaleDateString('en-IN')}` : ''}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: FEEDBACK & REVIEWS */}
      {subTab === 'feedbacks' && (
        <div className="space-y-4">
          <div className="bg-[#0f1624] border border-slate-800 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-300 font-medium">
              Total Reviews: <span className="font-mono text-white font-bold">{feedbacks.length}</span>
            </span>
            <span className="text-slate-300 font-medium flex items-center gap-1.5">
              <span>Average Rating:</span>
              <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
              <span className="font-mono text-amber-300 font-bold">{avgRating} / 5</span>
            </span>
          </div>

          {loading ? (
            <div className="bg-[#0f1624] border border-slate-800 rounded-xl p-8 text-center text-xs text-slate-400">
              Loading player feedback...
            </div>
          ) : feedbacks.length === 0 ? (
            <div className="bg-[#0f1624] border border-slate-800 rounded-xl p-8 text-center text-xs text-slate-500">
              No player feedback or reviews submitted yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {feedbacks.map((fb) => {
                const stars = Math.max(1, Math.min(5, Math.round(Number(fb.rating || 5))));
                const isConfirming = confirmDeleteFeedbackId === fb.id;
                return (
                  <div
                    key={fb.id}
                    className="bg-[#0f1624] border border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-white">{fb.username}</div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {new Date(fb.createdAt).toLocaleString('en-IN')}
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5" aria-label={`${stars} out of 5 stars`}>
                          {[1, 2, 3, 4, 5].map((n) => (
                            <Star
                              key={n}
                              className={`w-3.5 h-3.5 ${
                                n <= stars ? 'text-amber-400 fill-amber-400' : 'text-slate-700'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">
                        {fb.comment}
                      </p>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800/70">
                      {isConfirming ? (
                        <>
                          <span className="text-[11px] text-red-300 mr-auto">Remove this review?</span>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteFeedbackId(null)}
                            className="px-2.5 py-1 text-xs bg-slate-800 text-slate-300 rounded-lg cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={deletingFeedbackId === fb.id}
                            onClick={() => handleDeleteFeedback(fb.id)}
                            className="px-2.5 py-1 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg cursor-pointer disabled:opacity-50"
                          >
                            {deletingFeedbackId === fb.id ? 'Removing...' : 'Confirm Delete'}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteFeedbackId(fb.id)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-400 hover:text-red-300 bg-slate-800/70 hover:bg-red-950/50 rounded-lg cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
