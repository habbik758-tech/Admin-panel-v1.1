import React, { useState, useEffect, useCallback } from 'react';
import {
  Award,
  RefreshCw,
  Plus,
  Edit3,
  Trash2,
  Save,
  X,
  CheckCircle2,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { LeaderboardEntry } from '../types';

interface LeaderboardManagementViewProps {
  token: string;
  onDataChanged: () => void;
  onSessionExpired?: () => void;
}

export const LeaderboardManagementView: React.FC<LeaderboardManagementViewProps> = ({
  token,
  onDataChanged,
  onSessionExpired,
}) => {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [submittingAdd, setSubmittingAdd] = useState(false);
  const [newEntry, setNewEntry] = useState({
    username: '',
    playerUid: '',
    gameId: '',
    matches: '0',
    kills: '0',
    winnings: '0',
  });

  const [editingUsername, setEditingUsername] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editDraft, setEditDraft] = useState({
    gameId: '',
    matches: '0',
    kills: '0',
    winnings: '0',
  });

  const [confirmDeleteUsername, setConfirmDeleteUsername] = useState<string | null>(null);
  const [deletingUsername, setDeletingUsername] = useState<string | null>(null);

  const showNotice = (type: 'success' | 'error', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => setNotice(null), 4000);
  };

  const fetchLeaderboard = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/admin/leaderboard', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data?.error || 'Failed to load leaderboard.');
        return;
      }
      const data = await res.json();
      setEntries(data.leaderboard || []);
    } catch {
      setError('Network error while loading leaderboard.');
    } finally {
      setLoading(false);
    }
  }, [token, onSessionExpired]);

  useEffect(() => {
    fetchLeaderboard();
  }, [fetchLeaderboard]);

  const handleSyncWithPlayers = async () => {
    setSyncing(true);
    try {
      const res = await fetch('/api/admin/leaderboard/sync', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showNotice('error', data?.error || 'Failed to sync leaderboard.');
        return;
      }
      setEntries(data.leaderboard || []);
      showNotice('success', 'Leaderboard re-synced with live player match stats.');
      onDataChanged();
    } catch {
      showNotice('error', 'Network error while syncing leaderboard.');
    } finally {
      setSyncing(false);
    }
  };

  const handleAddOrUpsert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEntry.username.trim()) {
      showNotice('error', 'Username is required.');
      return;
    }
    setSubmittingAdd(true);
    try {
      const res = await fetch('/api/admin/leaderboard', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          username: newEntry.username.trim(),
          playerUid: newEntry.playerUid.trim() || undefined,
          gameId: newEntry.gameId.trim() || 'PLAYER-ID',
          matches: Math.max(0, Number(newEntry.matches) || 0),
          kills: Math.max(0, Number(newEntry.kills) || 0),
          winnings: Math.max(0, Number(newEntry.winnings) || 0),
        }),
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showNotice('error', data?.error || 'Failed to save leaderboard entry.');
        return;
      }
      setEntries(data.leaderboard || []);
      setNewEntry({
        username: '',
        playerUid: '',
        gameId: '',
        matches: '0',
        kills: '0',
        winnings: '0',
      });
      setShowAddForm(false);
      showNotice('success', 'Leaderboard entry added/updated and synced.');
      onDataChanged();
    } catch {
      showNotice('error', 'Network error while saving leaderboard entry.');
    } finally {
      setSubmittingAdd(false);
    }
  };

  const startEdit = (entry: LeaderboardEntry) => {
    setEditingUsername(entry.username);
    setEditDraft({
      gameId: entry.gameId || '',
      matches: String(entry.matches ?? 0),
      kills: String(entry.kills ?? 0),
      winnings: String(entry.winnings ?? 0),
    });
  };

  const handleSaveEdit = async (username: string) => {
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/admin/leaderboard/${encodeURIComponent(username)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          gameId: editDraft.gameId.trim(),
          matches: Math.max(0, Number(editDraft.matches) || 0),
          kills: Math.max(0, Number(editDraft.kills) || 0),
          winnings: Math.max(0, Number(editDraft.winnings) || 0),
        }),
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showNotice('error', data?.error || 'Failed to update leaderboard entry.');
        return;
      }
      setEntries(data.leaderboard || []);
      setEditingUsername(null);
      showNotice('success', `Updated ${username} on leaderboard.`);
      onDataChanged();
    } catch {
      showNotice('error', 'Network error while updating leaderboard entry.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteEntry = async (username: string) => {
    setDeletingUsername(username);
    try {
      const res = await fetch(`/api/admin/leaderboard/${encodeURIComponent(username)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showNotice('error', data?.error || 'Failed to delete leaderboard entry.');
        return;
      }
      setEntries(data.leaderboard || []);
      setConfirmDeleteUsername(null);
      showNotice('success', `Removed ${username} from leaderboard.`);
      onDataChanged();
    } catch {
      showNotice('error', 'Network error while removing leaderboard entry.');
    } finally {
      setDeletingUsername(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-[#0f1624] border border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-400" />
            <span>Leaderboard Management ({entries.length})</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Sync rankings directly from player match results or override ranks, kills, and winnings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSyncWithPlayers}
            disabled={syncing}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 rounded-lg cursor-pointer"
          >
            <Sparkles className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'Syncing...' : 'Re-Sync with Players'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer"
          >
            {showAddForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{showAddForm ? 'Close Form' : 'Add / Upsert Entry'}</span>
          </button>

          <button
            type="button"
            onClick={fetchLeaderboard}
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
            onClick={fetchLeaderboard}
            className="px-3 py-1.5 bg-red-800/70 hover:bg-red-700 rounded-lg font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Add / Upsert Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddOrUpsert}
          className="bg-[#0f1624] border border-emerald-500/30 rounded-xl p-4 sm:p-5 space-y-3"
        >
          <div className="text-xs font-bold text-emerald-300 uppercase tracking-wider">
            Add or Update Leaderboard Player
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Username *</label>
              <input
                type="text"
                required
                value={newEntry.username}
                onChange={(e) => setNewEntry({ ...newEntry, username: e.target.value })}
                placeholder="ProSniper"
                className="w-full min-h-[40px] px-3 py-1.5 text-xs bg-[#090d16] border border-slate-800 rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Player UID (optional)</label>
              <input
                type="text"
                value={newEntry.playerUid}
                onChange={(e) => setNewEntry({ ...newEntry, playerUid: e.target.value })}
                placeholder="SB-104821"
                className="w-full min-h-[40px] px-3 py-1.5 text-xs font-mono bg-[#090d16] border border-slate-800 rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">In-Game ID</label>
              <input
                type="text"
                value={newEntry.gameId}
                onChange={(e) => setNewEntry({ ...newEntry, gameId: e.target.value })}
                placeholder="FF-8841209"
                className="w-full min-h-[40px] px-3 py-1.5 text-xs font-mono bg-[#090d16] border border-slate-800 rounded-lg text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Matches</label>
              <input
                type="number"
                min={0}
                value={newEntry.matches}
                onChange={(e) => setNewEntry({ ...newEntry, matches: e.target.value })}
                className="w-full min-h-[40px] px-3 py-1.5 text-xs font-mono bg-[#090d16] border border-slate-800 rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Kills</label>
              <input
                type="number"
                min={0}
                value={newEntry.kills}
                onChange={(e) => setNewEntry({ ...newEntry, kills: e.target.value })}
                className="w-full min-h-[40px] px-3 py-1.5 text-xs font-mono bg-[#090d16] border border-slate-800 rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Winnings (₹)</label>
              <input
                type="number"
                min={0}
                value={newEntry.winnings}
                onChange={(e) => setNewEntry({ ...newEntry, winnings: e.target.value })}
                className="w-full min-h-[40px] px-3 py-1.5 text-xs font-mono bg-[#090d16] border border-slate-800 rounded-lg text-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3.5 py-2 text-xs font-medium bg-slate-800 text-slate-300 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingAdd}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-lg cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{submittingAdd ? 'Saving...' : 'Save Leaderboard Entry'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Leaderboard Table (Desktop) & Cards (Mobile) */}
      {loading ? (
        <div className="bg-[#0f1624] border border-slate-800 rounded-xl p-8 text-center text-xs text-slate-400">
          Loading leaderboard rankings...
        </div>
      ) : entries.length === 0 ? (
        <div className="bg-[#0f1624] border border-slate-800 rounded-xl p-8 text-center text-xs text-slate-500">
          No leaderboard entries yet. Click &ldquo;Re-Sync with Players&rdquo; or add an entry manually.
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block bg-[#0f1624] border border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#090d16] border-b border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <th className="px-4 py-3">Rank</th>
                    <th className="px-4 py-3">Player</th>
                    <th className="px-4 py-3">Game ID</th>
                    <th className="px-4 py-3 text-right">Matches</th>
                    <th className="px-4 py-3 text-right">Kills</th>
                    <th className="px-4 py-3 text-right">Winnings</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-xs">
                  {entries.map((entry) => {
                    const isEditing = editingUsername === entry.username;
                    const isConfirmDelete = confirmDeleteUsername === entry.username;
                    return (
                      <tr key={entry.username} className="hover:bg-slate-800/20">
                        <td className="px-4 py-3 font-mono font-bold text-amber-400">#{entry.rank}</td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-white">{entry.username}</div>
                          {entry.playerUid && (
                            <div className="text-[11px] font-mono text-slate-500">{entry.playerUid}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-300">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editDraft.gameId}
                              onChange={(e) => setEditDraft({ ...editDraft, gameId: e.target.value })}
                              className="w-28 px-2 py-1 text-xs font-mono bg-[#090d16] border border-slate-700 rounded text-white"
                            />
                          ) : (
                            entry.gameId
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-slate-200">
                          {isEditing ? (
                            <input
                              type="number"
                              min={0}
                              value={editDraft.matches}
                              onChange={(e) => setEditDraft({ ...editDraft, matches: e.target.value })}
                              className="w-16 px-2 py-1 text-xs text-right font-mono bg-[#090d16] border border-slate-700 rounded text-white"
                            />
                          ) : (
                            entry.matches
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-slate-200">
                          {isEditing ? (
                            <input
                              type="number"
                              min={0}
                              value={editDraft.kills}
                              onChange={(e) => setEditDraft({ ...editDraft, kills: e.target.value })}
                              className="w-16 px-2 py-1 text-xs text-right font-mono bg-[#090d16] border border-slate-700 rounded text-white"
                            />
                          ) : (
                            entry.kills
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold text-emerald-400">
                          {isEditing ? (
                            <input
                              type="number"
                              min={0}
                              value={editDraft.winnings}
                              onChange={(e) => setEditDraft({ ...editDraft, winnings: e.target.value })}
                              className="w-24 px-2 py-1 text-xs text-right font-mono bg-[#090d16] border border-slate-700 rounded text-white"
                            />
                          ) : (
                            `₹${Number(entry.winnings || 0).toLocaleString('en-IN')}`
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingUsername(null)}
                                className="px-2 py-1 text-xs bg-slate-800 text-slate-300 rounded cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={savingEdit}
                                onClick={() => handleSaveEdit(entry.username)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded cursor-pointer disabled:opacity-50"
                              >
                                <Save className="w-3 h-3" />
                                <span>Save</span>
                              </button>
                            </div>
                          ) : isConfirmDelete ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteUsername(null)}
                                className="px-2 py-1 text-xs bg-slate-800 text-slate-300 rounded cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={deletingUsername === entry.username}
                                onClick={() => handleDeleteEntry(entry.username)}
                                className="px-2 py-1 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded cursor-pointer disabled:opacity-50"
                              >
                                Confirm
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => startEdit(entry)}
                                className="p-1.5 text-slate-300 hover:text-cyan-300 bg-slate-800 rounded-lg cursor-pointer"
                                title="Edit leaderboard entry"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteUsername(entry.username)}
                                className="p-1.5 text-slate-400 hover:text-red-300 bg-slate-800/70 rounded-lg cursor-pointer"
                                title="Remove from leaderboard"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {entries.map((entry) => {
              const isEditing = editingUsername === entry.username;
              const isConfirmDelete = confirmDeleteUsername === entry.username;
              return (
                <div
                  key={entry.username}
                  className="bg-[#0f1624] border border-slate-800 rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-amber-400 text-sm">#{entry.rank}</span>
                        <span className="text-sm font-bold text-white truncate">{entry.username}</span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                        {entry.gameId} {entry.playerUid ? `· ${entry.playerUid}` : ''}
                      </div>
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="space-y-2.5 bg-[#090d16] p-3 rounded-lg border border-slate-800">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">Game ID</label>
                          <input
                            type="text"
                            value={editDraft.gameId}
                            onChange={(e) => setEditDraft({ ...editDraft, gameId: e.target.value })}
                            className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#0f1624] border border-slate-700 rounded text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">Winnings (₹)</label>
                          <input
                            type="number"
                            min={0}
                            value={editDraft.winnings}
                            onChange={(e) => setEditDraft({ ...editDraft, winnings: e.target.value })}
                            className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#0f1624] border border-slate-700 rounded text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">Matches</label>
                          <input
                            type="number"
                            min={0}
                            value={editDraft.matches}
                            onChange={(e) => setEditDraft({ ...editDraft, matches: e.target.value })}
                            className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#0f1624] border border-slate-700 rounded text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">Kills</label>
                          <input
                            type="number"
                            min={0}
                            value={editDraft.kills}
                            onChange={(e) => setEditDraft({ ...editDraft, kills: e.target.value })}
                            className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#0f1624] border border-slate-700 rounded text-white"
                          />
                        </div>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingUsername(null)}
                          className="px-3 py-1.5 text-xs bg-slate-800 text-slate-300 rounded-lg cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={savingEdit}
                          onClick={() => handleSaveEdit(entry.username)}
                          className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-3 gap-2 text-center bg-[#090d16] rounded-lg p-2.5 border border-slate-800/80">
                        <div>
                          <div className="text-[10px] text-slate-400">Matches</div>
                          <div className="text-xs font-mono font-semibold text-white">{entry.matches}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">Kills</div>
                          <div className="text-xs font-mono font-semibold text-white">{entry.kills}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">Winnings</div>
                          <div className="text-xs font-mono font-bold text-emerald-400">
                            ₹{Number(entry.winnings || 0).toLocaleString('en-IN')}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2">
                        {isConfirmDelete ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteUsername(null)}
                              className="px-2.5 py-1 text-xs bg-slate-800 text-slate-300 rounded-lg cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={deletingUsername === entry.username}
                              onClick={() => handleDeleteEntry(entry.username)}
                              className="px-2.5 py-1 text-xs font-semibold bg-red-600 text-white rounded-lg cursor-pointer"
                            >
                              Confirm Delete
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => startEdit(entry)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs bg-slate-800 text-slate-200 rounded-lg cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteUsername(entry.username)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs bg-slate-800/70 text-red-300 rounded-lg cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remove</span>
                            </button>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
