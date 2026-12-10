import React, { useState, useEffect, useCallback } from 'react';
import {
  Sliders,
  Image as ImageIcon,
  Megaphone,
  Save,
  Plus,
  Trash2,
  Pin,
  PinOff,
  Bell,
  Send,
  Layers,
  Eye,
  EyeOff,
  Edit3,
  X,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  History,
  FileText,
  Maximize2,
} from 'lucide-react';
import {
  AppControlSettings,
  BannerItem,
  TournamentCategory,
  AnnouncementItem,
  AppNotification,
  Match,
  AuditLogEntry,
} from '../types';

type ControlSubTab = 'settings' | 'banners' | 'notices' | 'audit';

interface UserAppControlsViewProps {
  token: string;
  initialSubTab?: ControlSubTab;
  navSignal?: number;
  onDataChanged: () => void;
  onSessionExpired?: () => void;
}

const ANNOUNCEMENT_CATEGORIES = [
  'General',
  'FairPlay',
  'Tournament',
  'Promo',
  'Payouts',
  'Maintenance',
];

export const UserAppControlsView: React.FC<UserAppControlsViewProps> = ({
  token,
  initialSubTab = 'settings',
  navSignal = 0,
  onDataChanged,
  onSessionExpired,
}) => {
  const [subTab, setSubTab] = useState<ControlSubTab>(initialSubTab);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (navSignal > 0 && initialSubTab) {
      setSubTab(initialSubTab);
    }
  }, [navSignal, initialSubTab]);

  // Settings
  const [settings, setSettings] = useState<AppControlSettings>({
    maintenanceMode: false,
    maintenanceMessage: '',
    registrationsEnabled: true,
    guestLoginEnabled: true,
    minWithdrawal: 20,
    maxWithdrawal: 10000,
    merchantUpiId: 'merchant@upi',
    upiLabel: 'SkillBattle UPI',
    supportEmail: 'support@skillbattle.app',
    supportTelegram: 'https://t.me/skillbattle_support',
    referralFriendBonus: 15,
    referralOwnerBonus: 10,
    promoChallengeReward: 250,
    aboutContent: '',
    termsContent: '',
    privacyPolicyContent: '',
    termsVersion: '1.0',
    privacyVersion: '1.0',
    minAgeRequirement: null,
    paymentMinAge: null,
  });
  const [numericSettings, setNumericSettings] = useState({
    minWithdrawal: '',
    maxWithdrawal: '',
    referralFriendBonus: '',
    referralOwnerBonus: '',
    promoChallengeReward: '',
    minAgeRequirement: '',
    paymentMinAge: '',
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [upiControlsExpanded, setUpiControlsExpanded] = useState(false);
  const [pagesExpanded, setPagesExpanded] = useState(false);

  // Banners & Categories
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [bannersExpanded, setBannersExpanded] = useState(false);
  const [showBannerForm, setShowBannerForm] = useState(false);
  const [editingBanner, setEditingBanner] = useState<BannerItem | null>(null);
  const [categories, setCategories] = useState<TournamentCategory[]>([]);
  const [categoriesExpanded, setCategoriesExpanded] = useState(false);
  const [matches, setMatches] = useState<Match[]>([]);
  const [newBanner, setNewBanner] = useState({
    imageUrl: '',
    badgeText: '',
    title: '',
    subtitle: '',
    targetMatchId: '',
    active: true,
  });
  const [editingCategory, setEditingCategory] = useState<TournamentCategory | null>(null);
  const [catForm, setCatForm] = useState<{
    title: string;
    slug: string;
    shortTag: string;
    badgeLabel: string;
    isPrivateContest: boolean;
    bannerUrl: string;
    gameRule: string;
  }>({
    title: '',
    slug: '',
    shortTag: '',
    badgeLabel: 'FREE FIRE INDIA',
    isPrivateContest: false,
    bannerUrl: '',
    gameRule: '',
  });
  const [showCatForm, setShowCatForm] = useState(false);
  const [savingCategory, setSavingCategory] = useState(false);
  const [categoryBannerInputs, setCategoryBannerInputs] = useState<Record<string, string>>({});
  const [categoryRuleInputs, setCategoryRuleInputs] = useState<Record<string, string>>({});
  const [savingCategoryCardId, setSavingCategoryCardId] = useState<string | null>(null);
  const [savingAllCategories, setSavingAllCategories] = useState(false);
  const [fullScreenRuleCat, setFullScreenRuleCat] = useState<TournamentCategory | null>(null);
  const [fullScreenRuleDraft, setFullScreenRuleDraft] = useState('');
  const [savingFullScreenRule, setSavingFullScreenRule] = useState(false);

  // Announcements & Notifications
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [notificationsExpanded, setNotificationsExpanded] = useState(false);
  const [showNotifForm, setShowNotifForm] = useState(false);
  const [newAnn, setNewAnn] = useState({
    title: '',
    body: '',
    category: 'FairPlay',
    pinned: true,
  });
  const [editingAnnouncementId, setEditingAnnouncementId] = useState<string | null>(null);
  const [editAnnForm, setEditAnnForm] = useState({
    title: '',
    body: '',
    category: 'General',
    pinned: false,
  });
  const [newNotif, setNewNotif] = useState({
    title: '',
    body: '',
    targetUserId: '',
  });

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setFeedback({ type, text });
  };

  useEffect(() => {
    if (!feedback) return;
    const t = setTimeout(() => setFeedback(null), 2500);
    return () => clearTimeout(t);
  }, [feedback]);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [sRes, bRes, cRes, mRes, aRes, nRes, logRes] = await Promise.all([
        fetch('/api/admin/settings', { headers }),
        fetch('/api/admin/banners', { headers }),
        fetch('/api/admin/categories', { headers }),
        fetch('/api/admin/matches', { headers }),
        fetch('/api/admin/announcements', { headers }),
        fetch('/api/admin/notifications', { headers }),
        fetch('/api/admin/audit-logs', { headers }),
      ]);

      if ([sRes, bRes, cRes, mRes, aRes, nRes, logRes].some((r) => r.status === 401 || r.status === 403)) {
        onSessionExpired?.();
        return;
      }

      if (!sRes.ok || !bRes.ok || !cRes.ok || !mRes.ok || !aRes.ok || !nRes.ok || !logRes.ok) {
        showToast('Some user app control sections failed to load. Please refresh.', 'error');
      }

      if (sRes.ok) {
        const d = await sRes.json();
        if (d.settings) {
          setSettings(d.settings);
          setNumericSettings({
            minWithdrawal: d.settings.minWithdrawal > 0 ? String(d.settings.minWithdrawal) : '',
            maxWithdrawal:
              (d.settings.maxWithdrawal ?? 10000) > 0 ? String(d.settings.maxWithdrawal ?? 10000) : '',
            referralFriendBonus: d.settings.referralFriendBonus > 0 ? String(d.settings.referralFriendBonus) : '',
            referralOwnerBonus: d.settings.referralOwnerBonus > 0 ? String(d.settings.referralOwnerBonus) : '',
            promoChallengeReward: d.settings.promoChallengeReward > 0 ? String(d.settings.promoChallengeReward) : '',
            minAgeRequirement:
              d.settings.minAgeRequirement && d.settings.minAgeRequirement > 0
                ? String(d.settings.minAgeRequirement)
                : '',
            paymentMinAge:
              d.settings.paymentMinAge && d.settings.paymentMinAge > 0 ? String(d.settings.paymentMinAge) : '',
          });
        }
      }
      if (bRes.ok) setBanners((await bRes.json()).banners || []);
      if (cRes.ok) {
        const cats: TournamentCategory[] = (await cRes.json()).categories || [];
        setCategories(cats);
        const bannerMap: Record<string, string> = {};
        const ruleMap: Record<string, string> = {};
        cats.forEach((c) => {
          bannerMap[c.id] = c.bannerUrl || '';
          ruleMap[c.id] = c.gameRule || '';
        });
        setCategoryBannerInputs(bannerMap);
        setCategoryRuleInputs(ruleMap);
      }
      if (mRes.ok) setMatches((await mRes.json()).matches || []);
      if (aRes.ok) setAnnouncements((await aRes.json()).announcements || []);
      if (nRes.ok) setNotifications((await nRes.json()).notifications || []);
      if (logRes.ok) setAuditLogs((await logRes.json()).auditLogs || []);
    } catch {
      showToast('Network error while loading user panel controls.', 'error');
    } finally {
      setLoading(false);
    }
  }, [token, onSessionExpired]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // Handlers
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const minWd = Math.max(1, Number(numericSettings.minWithdrawal) || 1);
      const maxWd = Math.max(minWd, Number(numericSettings.maxWithdrawal) || minWd);
      const parsedMinAge = numericSettings.minAgeRequirement.trim()
        ? Math.max(1, Math.min(100, Math.floor(Number(numericSettings.minAgeRequirement) || 0)))
        : null;
      const parsedPayAge = numericSettings.paymentMinAge.trim()
        ? Math.max(1, Math.min(100, Math.floor(Number(numericSettings.paymentMinAge) || 0)))
        : null;
      const payload: AppControlSettings = {
        ...settings,
        minWithdrawal: minWd,
        maxWithdrawal: maxWd,
        referralFriendBonus: Math.max(0, Number(numericSettings.referralFriendBonus) || 0),
        referralOwnerBonus: Math.max(0, Number(numericSettings.referralOwnerBonus) || 0),
        promoChallengeReward: Math.max(0, Number(numericSettings.promoChallengeReward) || 0),
        minAgeRequirement: parsedMinAge,
        paymentMinAge: parsedPayAge,
      };
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setSettings(data.settings);
        setNumericSettings({
          minWithdrawal: data.settings.minWithdrawal > 0 ? String(data.settings.minWithdrawal) : '',
          maxWithdrawal:
            (data.settings.maxWithdrawal ?? 10000) > 0
              ? String(data.settings.maxWithdrawal ?? 10000)
              : '',
          referralFriendBonus: data.settings.referralFriendBonus > 0 ? String(data.settings.referralFriendBonus) : '',
          referralOwnerBonus: data.settings.referralOwnerBonus > 0 ? String(data.settings.referralOwnerBonus) : '',
          promoChallengeReward: data.settings.promoChallengeReward > 0 ? String(data.settings.promoChallengeReward) : '',
          minAgeRequirement:
            data.settings.minAgeRequirement && data.settings.minAgeRequirement > 0
              ? String(data.settings.minAgeRequirement)
              : '',
          paymentMinAge:
            data.settings.paymentMinAge && data.settings.paymentMinAge > 0
              ? String(data.settings.paymentMinAge)
              : '',
        });
        showToast('User Panel settings & content saved.');
        onDataChanged();
      } else {
        showToast(data?.error || 'Failed to save settings.', 'error');
      }
    } catch {
      showToast('Network error while saving settings.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleQuickToggle = async (
    field: 'maintenanceMode' | 'registrationsEnabled' | 'guestLoginEnabled'
  ) => {
    const prevSettings = settings;
    const currentVal = field === 'guestLoginEnabled' ? settings.guestLoginEnabled !== false : Boolean(settings[field]);
    const nextValue = !currentVal;
    const optimistic: AppControlSettings = {
      ...prevSettings,
      [field]: nextValue,
    };
    setSettings(optimistic);
    setSavingSettings(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ [field]: nextValue }),
      });
      if (res.status === 401 || res.status === 403) {
        setSettings(prevSettings);
        onSessionExpired?.();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.settings) {
        setSettings(data.settings);
        if (field === 'maintenanceMode') {
          showToast(
            data.settings.maintenanceMode
              ? 'Maintenance Mode ON — User App paused.'
              : 'Maintenance Mode OFF — User App is Live & Open.'
          );
        } else if (field === 'registrationsEnabled') {
          showToast(
            data.settings.registrationsEnabled
              ? 'Player Registrations enabled.'
              : 'Player Registrations paused.'
          );
        } else {
          showToast(
            data.settings.guestLoginEnabled
              ? 'Guest Login enabled in User Panel.'
              : 'Guest Login disabled in User Panel.'
          );
        }
        onDataChanged();
      } else {
        setSettings(prevSettings);
        showToast(data?.error || 'Failed to update status.', 'error');
      }
    } catch {
      setSettings(prevSettings);
      showToast('Network error while updating status.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const openCreateBanner = () => {
    setEditingBanner(null);
    setNewBanner({
      imageUrl: '',
      badgeText: '',
      title: '',
      subtitle: '',
      targetMatchId: '',
      active: true,
    });
    setBannersExpanded(true);
    setShowBannerForm(true);
  };

  const openEditBanner = (banner: BannerItem) => {
    setEditingBanner(banner);
    setNewBanner({
      imageUrl: banner.imageUrl || '',
      badgeText: banner.badgeText || '',
      title: banner.title || '',
      subtitle: banner.subtitle || '',
      targetMatchId: banner.targetMatchId || '',
      active: banner.active,
    });
    setBannersExpanded(true);
    setShowBannerForm(true);
  };

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const url = editingBanner ? `/api/admin/banners/${editingBanner.id}` : '/api/admin/banners';
      const method = editingBanner ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(newBanner),
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        if (editingBanner) {
          setBanners((prev) => prev.map((b) => (b.id === editingBanner.id ? data.banner : b)));
          showToast('Banner updated.');
        } else {
          setBanners((prev) => [data.banner, ...prev]);
          showToast('Banner added to User Panel carousel.');
        }
        setNewBanner({ imageUrl: '', badgeText: '', title: '', subtitle: '', targetMatchId: '', active: true });
        setEditingBanner(null);
        setShowBannerForm(false);
      } else {
        showToast(data?.error || 'Could not save banner.', 'error');
      }
    } catch {
      showToast('Network error while saving banner.', 'error');
    }
  };

  const handleToggleBanner = async (banner: BannerItem) => {
    try {
      const res = await fetch(`/api/admin/banners/${banner.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ active: !banner.active }),
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setBanners((prev) => prev.map((b) => (b.id === banner.id ? data.banner : b)));
        showToast(data.banner.active ? 'Banner activated.' : 'Banner hidden.');
      } else {
        showToast(data?.error || 'Could not update banner.', 'error');
      }
    } catch {
      showToast('Network error while updating banner.', 'error');
    }
  };

  const handleDeleteBanner = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/banners/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      if (res.ok) {
        setBanners((prev) => prev.filter((b) => b.id !== id));
        showToast('Banner deleted.');
      } else {
        const data = await res.json().catch(() => ({}));
        showToast(data?.error || 'Could not delete banner.', 'error');
      }
    } catch {
      showToast('Network error while deleting banner.', 'error');
    }
  };

  const openCreateCategory = () => {
    setEditingCategory(null);
    setCatForm({
      title: '',
      slug: '',
      shortTag: '',
      badgeLabel: 'FREE FIRE INDIA',
      isPrivateContest: false,
      bannerUrl: '',
      gameRule: '',
    });
    setCategoriesExpanded(true);
    setShowCatForm(true);
  };

  const openEditCategory = (cat: TournamentCategory) => {
    setEditingCategory(cat);
    setCatForm({
      title: cat.title || '',
      slug: cat.slug || '',
      shortTag: cat.shortTag || '',
      badgeLabel: cat.badgeLabel || 'FREE FIRE INDIA',
      isPrivateContest: Boolean(cat.isPrivateContest),
      bannerUrl: cat.bannerUrl || '',
      gameRule: cat.gameRule || '',
    });
    setCategoriesExpanded(true);
    setShowCatForm(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCategory(true);
    try {
      const url = editingCategory ? `/api/admin/categories/${editingCategory.id}` : '/api/admin/categories';
      const method = editingCategory ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          title: catForm.title.trim(),
          slug: catForm.slug.trim(),
          shortTag: catForm.shortTag.trim(),
          badgeLabel: catForm.badgeLabel.trim(),
          isPrivateContest: catForm.isPrivateContest,
          bannerUrl: catForm.bannerUrl.trim(),
          gameRule: catForm.gameRule.trim(),
        }),
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        if (editingCategory) {
          setCategories((prev) => prev.map((c) => (c.id === editingCategory.id ? data.category : c)));
          showToast(`Category "${data.category.title}" updated.`);
        } else {
          setCategories((prev) => [...prev, data.category]);
          showToast(`Category "${data.category.title}" created.`);
        }
        setCategoryBannerInputs((prev) => ({
          ...prev,
          [data.category.id]: data.category.bannerUrl || '',
        }));
        setCategoryRuleInputs((prev) => ({
          ...prev,
          [data.category.id]: data.category.gameRule || '',
        }));
        setShowCatForm(false);
        setEditingCategory(null);
      } else {
        showToast(data?.error || 'Could not save category.', 'error');
      }
    } catch {
      showToast('Network error while saving category.', 'error');
    } finally {
      setSavingCategory(false);
    }
  };

  const handleSaveCategoryCard = async (cat: TournamentCategory) => {
    setSavingCategoryCardId(cat.id);
    try {
      const bannerUrl = (categoryBannerInputs[cat.id] ?? '').trim();
      const gameRule = (categoryRuleInputs[cat.id] ?? '').trim();
      const res = await fetch(`/api/admin/categories/${cat.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ bannerUrl, gameRule }),
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setCategories((prev) => prev.map((c) => (c.id === cat.id ? data.category : c)));
        setCategoryBannerInputs((prev) => ({
          ...prev,
          [cat.id]: data.category.bannerUrl || '',
        }));
        setCategoryRuleInputs((prev) => ({
          ...prev,
          [cat.id]: data.category.gameRule || '',
        }));
        showToast(`Saved "${cat.title}" changes.`);
      } else {
        showToast(data?.error || 'Could not save category changes.', 'error');
      }
    } catch {
      showToast('Network error while saving category changes.', 'error');
    } finally {
      setSavingCategoryCardId(null);
    }
  };

  const handleSaveAllCategories = async () => {
    const changed = categories.filter((c) => {
      const nextBanner = (categoryBannerInputs[c.id] ?? '').trim();
      const nextRule = (categoryRuleInputs[c.id] ?? '').trim();
      return nextBanner !== (c.bannerUrl || '').trim() || nextRule !== (c.gameRule || '').trim();
    });
    if (changed.length === 0) {
      showToast('All category changes are already saved.');
      return;
    }
    setSavingAllCategories(true);
    try {
      let savedCount = 0;
      const updatedMap = new Map<string, TournamentCategory>();
      for (const cat of changed) {
        const bannerUrl = (categoryBannerInputs[cat.id] ?? '').trim();
        const gameRule = (categoryRuleInputs[cat.id] ?? '').trim();
        const res = await fetch(`/api/admin/categories/${cat.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ bannerUrl, gameRule }),
        });
        if (res.status === 401 || res.status === 403) {
          onSessionExpired?.();
          return;
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          showToast(data?.error || `Failed to save "${cat.title}".`, 'error');
          return;
        }
        updatedMap.set(cat.id, data.category);
        savedCount += 1;
      }
      setCategories((prev) => prev.map((c) => updatedMap.get(c.id) || c));
      setCategoryBannerInputs((prev) => {
        const next = { ...prev };
        updatedMap.forEach((u, id) => {
          next[id] = u.bannerUrl || '';
        });
        return next;
      });
      setCategoryRuleInputs((prev) => {
        const next = { ...prev };
        updatedMap.forEach((u, id) => {
          next[id] = u.gameRule || '';
        });
        return next;
      });
      showToast(`Saved ${savedCount} ${savedCount === 1 ? 'category' : 'categories'}.`);
    } catch {
      showToast('Network error while saving categories.', 'error');
    } finally {
      setSavingAllCategories(false);
    }
  };

  const openFullScreenRule = (cat: TournamentCategory) => {
    setFullScreenRuleCat(cat);
    setFullScreenRuleDraft(categoryRuleInputs[cat.id] ?? cat.gameRule ?? '');
  };

  const handleSaveFullScreenRule = async () => {
    if (!fullScreenRuleCat) return;
    setSavingFullScreenRule(true);
    try {
      const gameRule = fullScreenRuleDraft.trim();
      const res = await fetch(`/api/admin/categories/${fullScreenRuleCat.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ gameRule }),
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setCategories((prev) => prev.map((c) => (c.id === fullScreenRuleCat.id ? data.category : c)));
        setCategoryRuleInputs((prev) => ({
          ...prev,
          [fullScreenRuleCat.id]: data.category.gameRule || '',
        }));
        if (editingCategory && editingCategory.id === fullScreenRuleCat.id) {
          setCatForm((prev) => ({ ...prev, gameRule: data.category.gameRule || '' }));
        }
        showToast(`Match Game Rule saved for "${fullScreenRuleCat.title}".`);
        setFullScreenRuleCat(null);
        onDataChanged();
      } else {
        showToast(data?.error || 'Could not save Game Rule.', 'error');
      }
    } catch {
      showToast('Network error while saving Game Rule.', 'error');
    } finally {
      setSavingFullScreenRule(false);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/categories/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      if (res.ok) {
        setCategories((prev) => prev.filter((c) => c.id !== id));
        showToast('Category deleted.');
      } else {
        const data = await res.json().catch(() => ({}));
        showToast(data?.error || 'Could not delete category.', 'error');
      }
    } catch {
      showToast('Network error while deleting category.', 'error');
    }
  };

  const handleAddAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/admin/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(newAnn),
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setAnnouncements((prev) => [data.announcement, ...prev]);
        setNewAnn({ title: '', body: '', category: 'FairPlay', pinned: false });
        showToast('Announcement published.');
      } else {
        showToast(data?.error || 'Could not publish announcement.', 'error');
      }
    } catch {
      showToast('Network error while publishing announcement.', 'error');
    }
  };

  const handleTogglePin = async (ann: AnnouncementItem) => {
    try {
      const res = await fetch(`/api/admin/announcements/${ann.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ pinned: !ann.pinned }),
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setAnnouncements((prev) => prev.map((a) => (a.id === ann.id ? data.announcement : a)));
        showToast(data.announcement.pinned ? 'Pinned to top Notice Marquee.' : 'Unpinned from marquee.');
      } else {
        showToast(data?.error || 'Could not update announcement.', 'error');
      }
    } catch {
      showToast('Network error while updating announcement.', 'error');
    }
  };

  const handleStartEditAnnouncement = (ann: AnnouncementItem) => {
    setEditingAnnouncementId(ann.id);
    setEditAnnForm({
      title: ann.title,
      body: ann.body,
      category: ann.category || 'General',
      pinned: Boolean(ann.pinned),
    });
  };

  const handleSaveEditAnnouncement = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/announcements/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(editAnnForm),
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.announcement) {
        setAnnouncements((prev) => prev.map((a) => (a.id === id ? data.announcement : a)));
        setEditingAnnouncementId(null);
        showToast('Announcement updated.');
      } else {
        showToast(data?.error || 'Could not update announcement.', 'error');
      }
    } catch {
      showToast('Network error while saving announcement.', 'error');
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/announcements/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      if (res.ok) {
        setAnnouncements((prev) => prev.filter((a) => a.id !== id));
        showToast('Announcement removed.');
      } else {
        const data = await res.json().catch(() => ({}));
        showToast(data?.error || 'Could not remove announcement.', 'error');
      }
    } catch {
      showToast('Network error while removing announcement.', 'error');
    }
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/admin/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(newNotif),
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setNotifications((prev) => [data.notification, ...prev]);
        setNewNotif({ title: '', body: '', targetUserId: '' });
        setShowNotifForm(false);
        showToast('Push notification dispatched.');
      } else {
        showToast(data?.error || 'Could not send notification.', 'error');
      }
    } catch {
      showToast('Network error while sending notification.', 'error');
    }
  };

  const handleDeleteNotification = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/notifications/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      if (res.ok) {
        setNotifications((prev) => prev.filter((n) => n.id !== id));
        showToast('Notification deleted.');
      } else {
        const data = await res.json().catch(() => ({}));
        showToast(data?.error || 'Could not delete notification.', 'error');
      }
    } catch {
      showToast('Network error while deleting notification.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation bar */}
      <div className="bg-[#0f1624] border border-slate-800 rounded-xl p-2 flex items-center gap-1.5 overflow-x-auto">
        {(
          [
            { id: 'settings', label: 'App & UPI Settings', icon: Sliders, badge: settings.maintenanceMode ? 'MAINT' : undefined },
            { id: 'banners', label: 'Banners & Categories', icon: ImageIcon },
            { id: 'notices', label: 'Notices & Alerts', icon: Megaphone },
            { id: 'audit', label: 'Audit Logs', icon: History, badge: auditLogs.length > 0 ? String(auditLogs.length) : undefined },
          ] as {
            id: ControlSubTab;
            label: string;
            icon: React.ComponentType<{ className?: string }>;
            badge?: string;
          }[]
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`min-h-[42px] px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/40'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60 border border-transparent'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
              {tab.badge && (
                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono text-[10px]">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          className={`px-4 py-3 rounded-xl border flex items-center justify-between gap-2 text-xs ${
            feedback.type === 'error'
              ? 'bg-red-950/60 border-red-800/70 text-red-200'
              : 'bg-emerald-950/60 border-emerald-800/70 text-emerald-200'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="p-1 hover:text-white shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 bg-[#0f1624] border border-slate-800 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {/* TAB 1: APP SETTINGS & UPI */}
          {subTab === 'settings' && (
            <form onSubmit={handleSaveSettings} className="space-y-5">
              {/* System Toggles */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-[#0f1624] border border-slate-800 rounded-xl p-4 sm:p-5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                      {settings.maintenanceMode && <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />}
                      <span>Maintenance Mode</span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      Pauses new signups, match joins, and withdrawals in User Panel.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={savingSettings}
                    onClick={() => handleQuickToggle('maintenanceMode')}
                    className={`min-h-[40px] px-4 rounded-xl text-xs font-bold border transition-colors cursor-pointer shrink-0 disabled:opacity-60 ${
                      settings.maintenanceMode
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                        : 'bg-slate-800 text-slate-300 border-slate-700'
                    }`}
                  >
                    {settings.maintenanceMode ? 'ON (Active)' : 'OFF'}
                  </button>
                </div>

                <div className="bg-[#0f1624] border border-slate-800 rounded-xl p-4 sm:p-5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">Player Registrations</div>
                    <p className="text-xs text-slate-400 mt-1">
                      Allow new users to create accounts from the User Panel.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={savingSettings}
                    onClick={() => handleQuickToggle('registrationsEnabled')}
                    className={`min-h-[40px] px-4 rounded-xl text-xs font-bold border transition-colors cursor-pointer shrink-0 disabled:opacity-60 ${
                      settings.registrationsEnabled
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                        : 'bg-red-500/20 text-red-300 border-red-500/50'
                    }`}
                  >
                    {settings.registrationsEnabled ? 'Enabled' : 'Paused'}
                  </button>
                </div>

                <div className="bg-[#0f1624] border border-slate-800 rounded-xl p-4 sm:p-5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">Guest Login Access</div>
                    <p className="text-xs text-slate-400 mt-1">
                      Allow instant one-tap Guest demo accounts on User Panel.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={savingSettings}
                    onClick={() => handleQuickToggle('guestLoginEnabled')}
                    className={`min-h-[40px] px-4 rounded-xl text-xs font-bold border transition-colors cursor-pointer shrink-0 disabled:opacity-60 ${
                      settings.guestLoginEnabled !== false
                        ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50'
                        : 'bg-red-500/20 text-red-300 border-red-500/50'
                    }`}
                  >
                    {settings.guestLoginEnabled !== false ? 'Enabled' : 'Disabled'}
                  </button>
                </div>
              </div>

              {/* Payment & Support Configuration */}
              <div className="bg-[#0f1624] border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setUpiControlsExpanded((prev) => !prev)}
                    className="flex items-center gap-2.5 text-left cursor-pointer group"
                  >
                    <Sliders className="w-4 h-4 text-emerald-400 shrink-0" />
                    <div>
                      <h3 className="text-sm font-semibold text-white group-hover:text-emerald-300 transition-colors">
                        UPI Deposit, Withdrawal &amp; Support Controls
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Merchant UPI ID, withdrawal limits, support links &amp; referral bonuses
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setUpiControlsExpanded((prev) => !prev)}
                    className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-xl cursor-pointer shrink-0"
                    aria-expanded={upiControlsExpanded}
                  >
                    {upiControlsExpanded ? (
                      <>
                        <ChevronUp className="w-4 h-4" />
                        <span>Collapse</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-4 h-4" />
                        <span>Expand</span>
                      </>
                    )}
                  </button>
                </div>

                {upiControlsExpanded && (
                  <div className="space-y-4 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1.5">Merchant UPI ID (Add Coins)</label>
                        <input
                          type="text"
                          required
                          value={settings.merchantUpiId}
                          onChange={(e) => setSettings({ ...settings, merchantUpiId: e.target.value })}
                          className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono bg-[#090d16] border border-slate-800 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1.5">Merchant UPI Label</label>
                        <input
                          type="text"
                          required
                          value={settings.upiLabel}
                          onChange={(e) => setSettings({ ...settings, upiLabel: e.target.value })}
                          className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-[#090d16] border border-slate-800 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1.5">Min Winning Withdrawal (₹)</label>
                        <input
                          type="number"
                          min={1}
                          required
                          placeholder="20"
                          value={numericSettings.minWithdrawal}
                          onChange={(e) => setNumericSettings({ ...numericSettings, minWithdrawal: e.target.value })}
                          className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono bg-[#090d16] border border-slate-800 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1.5">Max Winning Withdrawal (₹)</label>
                        <input
                          type="number"
                          min={1}
                          required
                          placeholder="10000"
                          value={numericSettings.maxWithdrawal}
                          onChange={(e) => setNumericSettings({ ...numericSettings, maxWithdrawal: e.target.value })}
                          className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono bg-[#090d16] border border-slate-800 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1.5">Support Email</label>
                        <input
                          type="email"
                          required
                          value={settings.supportEmail}
                          onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
                          className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-[#090d16] border border-slate-800 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-300 mb-1.5">Support Telegram Link</label>
                        <input
                          type="url"
                          required
                          value={settings.supportTelegram}
                          onChange={(e) => setSettings({ ...settings, supportTelegram: e.target.value })}
                          className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-[#090d16] border border-slate-800 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1.5">Referral Friend Bonus (₹)</label>
                        <input
                          type="number"
                          min={0}
                          placeholder="-"
                          value={numericSettings.referralFriendBonus}
                          onChange={(e) => setNumericSettings({ ...numericSettings, referralFriendBonus: e.target.value })}
                          className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono bg-[#090d16] border border-slate-800 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1.5">Referral Owner Bonus (₹)</label>
                        <input
                          type="number"
                          min={0}
                          placeholder="-"
                          value={numericSettings.referralOwnerBonus}
                          onChange={(e) => setNumericSettings({ ...numericSettings, referralOwnerBonus: e.target.value })}
                          className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono bg-[#090d16] border border-slate-800 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1.5">YT Shorts Promo Reward (₹)</label>
                        <input
                          type="number"
                          min={0}
                          placeholder="-"
                          value={numericSettings.promoChallengeReward}
                          onChange={(e) => setNumericSettings({ ...numericSettings, promoChallengeReward: e.target.value })}
                          className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono bg-[#090d16] border border-slate-800 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Editable Age Confirmation, About, Terms & Privacy Policy */}
              <div className="bg-[#0f1624] border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setPagesExpanded((prev) => !prev)}
                    className="flex items-center gap-2.5 text-left cursor-pointer group"
                  >
                    <FileText className="w-4 h-4 text-cyan-400 shrink-0" />
                    <div>
                      <h3 className="text-sm font-semibold text-white group-hover:text-cyan-300 transition-colors">
                        Age Confirmation, Terms, Privacy Policy &amp; Maintenance Banner
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Configure owner minimum age rules, legal document versions, and content served to User Panel
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPagesExpanded((prev) => !prev)}
                    className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-xl cursor-pointer shrink-0"
                    aria-expanded={pagesExpanded}
                  >
                    {pagesExpanded ? (
                      <>
                        <ChevronUp className="w-4 h-4" />
                        <span>Collapse</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-4 h-4" />
                        <span>Expand</span>
                      </>
                    )}
                  </button>
                </div>

                {pagesExpanded && (
                  <div className="space-y-4 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1.5">
                          Minimum Age Requirement (Years)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={numericSettings.minAgeRequirement}
                          onChange={(e) =>
                            setNumericSettings({ ...numericSettings, minAgeRequirement: e.target.value })
                          }
                          placeholder="Unset (leave blank unless configured)"
                          className="w-full min-h-[42px] px-3.5 py-2 text-sm bg-[#090d16] border border-slate-800 rounded-xl text-white focus:outline-none focus:border-cyan-500"
                        />
                        <p className="text-[11px] text-slate-500 mt-1">
                          Enforced on signup &amp; tournaments when configured by app owner.
                        </p>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1.5">
                          Payment Features Minimum Age (Years)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={numericSettings.paymentMinAge}
                          onChange={(e) =>
                            setNumericSettings({ ...numericSettings, paymentMinAge: e.target.value })
                          }
                          placeholder="Unset (optional)"
                          className="w-full min-h-[42px] px-3.5 py-2 text-sm bg-[#090d16] border border-slate-800 rounded-xl text-white focus:outline-none focus:border-cyan-500"
                        />
                        <p className="text-[11px] text-slate-500 mt-1">
                          Enforced on UPI deposits and withdrawals when configured.
                        </p>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Maintenance Banner Message
                      </label>
                      <input
                        type="text"
                        value={settings.maintenanceMessage || ''}
                        onChange={(e) => setSettings({ ...settings, maintenanceMessage: e.target.value })}
                        placeholder="Platform under scheduled maintenance..."
                        className="w-full min-h-[42px] px-3.5 py-2 text-sm bg-[#090d16] border border-slate-800 rounded-xl text-white focus:outline-none focus:border-cyan-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        About Us Page Content
                      </label>
                      <textarea
                        rows={4}
                        value={settings.aboutContent || ''}
                        onChange={(e) => setSettings({ ...settings, aboutContent: e.target.value })}
                        placeholder="Describe ZONEX ARENA / SkillBattle platform rules, fair-play guarantee, and payout promise..."
                        className="w-full px-3.5 py-2 text-xs bg-[#090d16] border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:border-cyan-500"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="block text-xs font-medium text-slate-300">
                          Terms &amp; Conditions Content
                        </label>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-slate-400">Version:</span>
                          <input
                            type="text"
                            maxLength={32}
                            value={settings.termsVersion || '1.0'}
                            onChange={(e) => setSettings({ ...settings, termsVersion: e.target.value })}
                            placeholder="1.0"
                            className="w-24 px-2.5 py-1 text-xs font-mono bg-[#090d16] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
                          />
                        </div>
                      </div>
                      <textarea
                        rows={5}
                        value={settings.termsContent || ''}
                        onChange={(e) => setSettings({ ...settings, termsContent: e.target.value })}
                        placeholder="Enter platform Terms & Conditions, anti-cheat rules, and withdrawal guidelines..."
                        className="w-full px-3.5 py-2 text-xs bg-[#090d16] border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:border-cyan-500"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="block text-xs font-medium text-slate-300">
                          Privacy Policy Content
                        </label>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-slate-400">Version:</span>
                          <input
                            type="text"
                            maxLength={32}
                            value={settings.privacyVersion || '1.0'}
                            onChange={(e) => setSettings({ ...settings, privacyVersion: e.target.value })}
                            placeholder="1.0"
                            className="w-24 px-2.5 py-1 text-xs font-mono bg-[#090d16] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
                          />
                        </div>
                      </div>
                      <textarea
                        rows={5}
                        value={settings.privacyPolicyContent || ''}
                        onChange={(e) => setSettings({ ...settings, privacyPolicyContent: e.target.value })}
                        placeholder="Enter platform Privacy Policy covering account data, Date of Birth verification, and consent..."
                        className="w-full px-3.5 py-2 text-xs bg-[#090d16] border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:border-cyan-500"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingSettings ? 'Saving...' : 'Save App Controls'}</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: BANNERS & CATEGORIES */}
          {subTab === 'banners' && (
            <div className="space-y-6">
              {/* Hero Banners */}
              <section className="bg-[#0f1624] border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setBannersExpanded((prev) => !prev)}
                    className="flex items-center gap-2.5 text-left cursor-pointer group"
                  >
                    <ImageIcon className="w-4 h-4 text-emerald-400 shrink-0" />
                    <div>
                      <h3 className="text-sm font-semibold text-white group-hover:text-emerald-300 transition-colors">
                        Home Carousel Banners ({banners.length})
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Shown in User Panel Home slider · {banners.filter((b) => b.active).length} active
                      </p>
                    </div>
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (showBannerForm && !editingBanner) {
                          setShowBannerForm(false);
                        } else {
                          openCreateBanner();
                        }
                      }}
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl cursor-pointer shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Banner</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setBannersExpanded((prev) => !prev)}
                      className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-xl cursor-pointer shrink-0"
                      aria-expanded={bannersExpanded}
                    >
                      {bannersExpanded ? (
                        <>
                          <ChevronUp className="w-4 h-4" />
                          <span>Collapse</span>
                        </>
                      ) : (
                        <>
                          <ChevronDown className="w-4 h-4" />
                          <span>Expand</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {bannersExpanded && (
                  <div className="space-y-4">
                    {showBannerForm && (
                      <form onSubmit={handleSaveBanner} className="bg-[#090d16] p-3.5 rounded-xl border border-slate-700 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-white">
                            {editingBanner ? `Edit Banner: ${editingBanner.title || editingBanner.id}` : 'New Carousel Banner'}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setShowBannerForm(false);
                              setEditingBanner(null);
                            }}
                            className="text-slate-400 hover:text-white cursor-pointer"
                            aria-label="Close banner form"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                          <input
                            type="url"
                            required
                            value={newBanner.imageUrl}
                            onChange={(e) => setNewBanner({ ...newBanner, imageUrl: e.target.value })}
                            placeholder="Banner Image https:// URL"
                            className="lg:col-span-2 min-h-[42px] px-3 py-2 text-xs bg-[#0f1624] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-emerald-500"
                          />
                          <input
                            type="text"
                            value={newBanner.badgeText}
                            onChange={(e) => setNewBanner({ ...newBanner, badgeText: e.target.value })}
                            placeholder="Badge (e.g. MEGA CUP)"
                            className="min-h-[42px] px-3 py-2 text-xs bg-[#0f1624] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-emerald-500"
                          />
                          <input
                            type="text"
                            value={newBanner.title}
                            onChange={(e) => setNewBanner({ ...newBanner, title: e.target.value })}
                            placeholder="Banner Title"
                            className="min-h-[42px] px-3 py-2 text-xs bg-[#0f1624] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-emerald-500"
                          />
                          <button
                            type="submit"
                            className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors cursor-pointer"
                          >
                            <Save className="w-4 h-4" />
                            <span>{editingBanner ? 'Update Banner' : 'Save Banner'}</span>
                          </button>
                          <input
                            type="text"
                            value={newBanner.subtitle}
                            onChange={(e) => setNewBanner({ ...newBanner, subtitle: e.target.value })}
                            placeholder="Subtitle (optional)"
                            className="sm:col-span-2 lg:col-span-3 min-h-[40px] px-3 py-2 text-xs bg-[#0f1624] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-emerald-500"
                          />
                          <select
                            value={newBanner.targetMatchId}
                            onChange={(e) => setNewBanner({ ...newBanner, targetMatchId: e.target.value })}
                            className="lg:col-span-2 min-h-[40px] px-3 py-2 text-xs bg-[#0f1624] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-emerald-500"
                          >
                            <option value="">Link to Match (Optional)</option>
                            {matches.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.code} — {m.title}
                              </option>
                            ))}
                          </select>
                        </div>
                      </form>
                    )}

                    {banners.length === 0 ? (
                      <div className="bg-[#090d16] border border-slate-800 rounded-xl p-6 text-center text-xs text-slate-400">
                        No carousel banners added yet. Click &ldquo;Add Banner&rdquo; to create one.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {banners.map((b) => (
                          <div key={b.id} className="bg-[#090d16] border border-slate-800 rounded-xl overflow-hidden flex flex-col">
                            <div className="relative h-32 bg-slate-900">
                              <img
                                src={b.imageUrl}
                                alt={b.title || 'Banner'}
                                referrerPolicy="no-referrer"
                                className={`w-full h-full object-cover ${b.active ? 'opacity-85' : 'opacity-35 grayscale'}`}
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent p-3 flex flex-col justify-end">
                                {b.badgeText && (
                                  <span className="text-[10px] font-bold text-emerald-400 uppercase">{b.badgeText}</span>
                                )}
                                <div className="text-sm font-bold text-white truncate">{b.title || 'Untitled Banner'}</div>
                                {b.subtitle && <div className="text-xs text-slate-300 truncate">{b.subtitle}</div>}
                              </div>
                            </div>
                            <div className="p-2.5 flex items-center justify-between gap-2">
                              <span className={`text-xs font-medium ${b.active ? 'text-emerald-400' : 'text-slate-500'}`}>
                                {b.active ? 'Active on User Home' : 'Hidden'}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditBanner(b)}
                                  className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-cyan-300 bg-cyan-950/40 hover:bg-cyan-900/50 border border-cyan-800/50 rounded-lg cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleBanner(b)}
                                  className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
                                >
                                  {b.active ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                  <span>{b.active ? 'Hide' : 'Show'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteBanner(b.id)}
                                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-red-400 bg-red-950/40 hover:bg-red-900/50 border border-red-800/50 rounded-lg cursor-pointer"
                                  aria-label="Delete banner"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* Tournament Categories */}
              <section className="bg-[#0f1624] border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setCategoriesExpanded((prev) => !prev)}
                    className="flex items-center gap-2.5 text-left cursor-pointer group"
                  >
                    <Layers className="w-4 h-4 text-emerald-400 shrink-0" />
                    <div>
                      <h3 className="text-sm font-semibold text-white group-hover:text-emerald-300 transition-colors">
                        Tournament Game Categories ({categories.length})
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Home Play cards (Battle Royale, FF Survival, 1v1, 2v2, Free Match, Private Contest)
                      </p>
                    </div>
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={openCreateCategory}
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl cursor-pointer shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Category</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCategoriesExpanded((prev) => !prev)}
                      className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-xl cursor-pointer shrink-0"
                      aria-expanded={categoriesExpanded}
                    >
                      {categoriesExpanded ? (
                        <>
                          <ChevronUp className="w-4 h-4" />
                          <span>Collapse</span>
                        </>
                      ) : (
                        <>
                          <ChevronDown className="w-4 h-4" />
                          <span>Expand</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {categoriesExpanded && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {categories.map((cat) => (
                        <div
                          key={cat.id}
                          className="p-3.5 bg-[#090d16] border border-slate-800 rounded-xl flex flex-col justify-between gap-3"
                        >
                          {cat.bannerUrl && (
                            <div className="relative h-20 rounded-lg overflow-hidden bg-slate-900 border border-slate-800/80">
                              <img
                                src={cat.bannerUrl}
                                alt={cat.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </div>
                          )}

                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[10px] font-bold text-emerald-400 uppercase">{cat.badgeLabel}</div>
                              <div className="text-sm font-bold text-white truncate">{cat.title}</div>
                              <div className="text-xs text-slate-400 truncate">
                                {cat.shortTag} · <span className="font-mono text-cyan-400">{cat.slug}</span>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => openEditCategory(cat)}
                                className="p-2 text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
                                aria-label="Edit category"
                                title="Edit category"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCategory(cat.id)}
                                className="p-2 text-slate-400 hover:text-red-400 bg-slate-800/60 hover:bg-slate-800 rounded-lg cursor-pointer"
                                aria-label="Delete category"
                                title="Delete category"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="space-y-2.5 pt-2 border-t border-slate-800/70">
                            <input
                              type="text"
                              value={categoryBannerInputs[cat.id] ?? ''}
                              onChange={(e) =>
                                setCategoryBannerInputs((prev) => ({
                                  ...prev,
                                  [cat.id]: e.target.value,
                                }))
                              }
                              placeholder="Add Banner https:// URL"
                              className="w-full min-h-[34px] px-2.5 py-1 text-xs bg-[#0f1624] border border-slate-800 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                            />

                            <div className="space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <label className="block text-[10px] font-bold tracking-wider uppercase text-amber-400">
                                  GAME RULE
                                </label>
                                <button
                                  type="button"
                                  onClick={() => openFullScreenRule(cat)}
                                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
                                >
                                  <Maximize2 className="w-3 h-3" />
                                  <span>Full Screen</span>
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => openFullScreenRule(cat)}
                                className="w-full text-left px-2.5 py-2 min-h-[60px] max-h-[84px] overflow-hidden text-xs bg-[#0f1624] hover:bg-[#131c2e] border border-slate-800 hover:border-amber-500/60 rounded-lg transition-colors cursor-pointer group"
                              >
                                {(categoryRuleInputs[cat.id] ?? '').trim() ? (
                                  <div className="text-slate-200 whitespace-pre-wrap line-clamp-3 leading-relaxed">
                                    {categoryRuleInputs[cat.id]}
                                  </div>
                                ) : (
                                  <div className="text-slate-500 group-hover:text-slate-400">
                                    Tap to set Match GAME RULE in full screen...
                                  </div>
                                )}
                              </button>
                            </div>

                            <button
                              type="button"
                              disabled={savingCategoryCardId === cat.id || savingAllCategories}
                              onClick={() => handleSaveCategoryCard(cat)}
                              className="w-full min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>{savingCategoryCardId === cat.id ? 'Saving...' : 'Save'}</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {categories.length > 0 && (
                      <div className="flex justify-end pt-2 border-t border-slate-800/70">
                        <button
                          type="button"
                          disabled={savingAllCategories || savingCategoryCardId !== null}
                          onClick={handleSaveAllCategories}
                          className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
                        >
                          <Save className="w-4 h-4" />
                          <span>{savingAllCategories ? 'Saving...' : 'Save All Categories'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Edit / Create Category Modal */}
                {showCatForm && (
                  <div
                    className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
                    onClick={() => {
                      setShowCatForm(false);
                      setEditingCategory(null);
                    }}
                  >
                    <form
                      onSubmit={handleSaveCategory}
                      onClick={(e) => e.stopPropagation()}
                      className="w-full max-w-xl bg-[#0f1624] border-t sm:border border-slate-700 rounded-t-2xl sm:rounded-xl p-4 sm:p-5 space-y-4 max-h-[90vh] overflow-y-auto shadow-2xl"
                    >
                      <div className="sm:hidden w-10 h-1 bg-slate-700 rounded-full mx-auto" />
                      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                        <span className="text-sm font-bold text-white">
                          {editingCategory ? `Edit Category: ${editingCategory.title}` : 'New Tournament Category'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setShowCatForm(false);
                            setEditingCategory(null);
                          }}
                          className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
                          aria-label="Close category modal"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">Category Title *</label>
                          <input
                            type="text"
                            required
                            value={catForm.title}
                            onChange={(e) => setCatForm({ ...catForm, title: e.target.value })}
                            placeholder="Category Title (e.g. CLASH 1V1)"
                            className="w-full min-h-[42px] px-3 py-2 text-xs bg-[#090d16] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-emerald-500"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">Slug</label>
                          <input
                            type="text"
                            value={catForm.slug}
                            onChange={(e) => setCatForm({ ...catForm, slug: e.target.value })}
                            placeholder="Slug (e.g. clash-1v1)"
                            className="w-full min-h-[42px] px-3 py-2 text-xs font-mono bg-[#090d16] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-emerald-500"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">Short Tag *</label>
                          <input
                            type="text"
                            required
                            value={catForm.shortTag}
                            onChange={(e) => setCatForm({ ...catForm, shortTag: e.target.value })}
                            placeholder="Short Tag (e.g. 48 Players · Full Map)"
                            className="w-full min-h-[42px] px-3 py-2 text-xs bg-[#090d16] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-emerald-500"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">Badge Label</label>
                          <input
                            type="text"
                            value={catForm.badgeLabel}
                            onChange={(e) => setCatForm({ ...catForm, badgeLabel: e.target.value })}
                            placeholder="Badge (e.g. FREE FIRE INDIA)"
                            className="w-full min-h-[42px] px-3 py-2 text-xs bg-[#090d16] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-emerald-500"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] text-slate-400 mb-1">
                            Category Banner Image URL (optional)
                          </label>
                          <input
                            type="text"
                            value={catForm.bannerUrl}
                            onChange={(e) => setCatForm({ ...catForm, bannerUrl: e.target.value })}
                            placeholder="https://... (optional)"
                            className="w-full min-h-[42px] px-3 py-2 text-xs bg-[#090d16] border border-slate-800 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                          />
                        </div>
                        <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer pt-4 sm:pt-5">
                          <input
                            type="checkbox"
                            checked={catForm.isPrivateContest}
                            onChange={(e) => setCatForm({ ...catForm, isPrivateContest: e.target.checked })}
                            className="w-4 h-4 accent-emerald-500"
                          />
                          <span>Private Contest Category</span>
                        </label>
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-amber-400">
                            GAME RULE
                          </label>
                          {editingCategory && (
                            <button
                              type="button"
                              onClick={() => {
                                setCategoryRuleInputs((prev) => ({
                                  ...prev,
                                  [editingCategory.id]: catForm.gameRule,
                                }));
                                setFullScreenRuleCat(editingCategory);
                                setFullScreenRuleDraft(catForm.gameRule);
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
                            >
                              <Maximize2 className="w-3 h-3" />
                              <span>Open Full Screen</span>
                            </button>
                          )}
                        </div>
                        <textarea
                          rows={4}
                          value={catForm.gameRule}
                          onChange={(e) => setCatForm({ ...catForm, gameRule: e.target.value })}
                          placeholder="Enter GAME RULE for players in this category..."
                          className="w-full px-3 py-2 text-xs bg-[#090d16] border border-slate-800 rounded-lg text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-500"
                        />
                      </div>

                      <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                        <button
                          type="button"
                          onClick={() => {
                            setShowCatForm(false);
                            setEditingCategory(null);
                          }}
                          className="min-h-[40px] px-4 py-2 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={savingCategory}
                          className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-lg cursor-pointer"
                        >
                          {savingCategory ? 'Saving...' : 'Save Category'}
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                {/* Full-Screen Match Game Rule Editor */}
                {fullScreenRuleCat && (
                  <div className="fixed inset-0 z-[60] bg-[#060911] flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
                    <div className="px-4 sm:px-6 py-3.5 bg-[#0b101d] border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                            GAME RULE EDITOR
                          </span>
                          <span className="text-[10px] font-bold uppercase text-emerald-400">
                            {fullScreenRuleCat.badgeLabel}
                          </span>
                        </div>
                        <h3 className="text-base sm:text-lg font-bold text-white truncate">
                          {fullScreenRuleCat.title}
                        </h3>
                        <p className="text-xs text-slate-400 truncate">
                          {fullScreenRuleCat.shortTag} · Applies to matches in this category
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setFullScreenRuleCat(null)}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-white bg-slate-800/70 hover:bg-slate-800 rounded-xl cursor-pointer shrink-0"
                        aria-label="Close full-screen rule editor"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <div className="flex-1 flex flex-col p-4 sm:p-6 max-w-4xl w-full mx-auto min-h-0 gap-3">
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>Write or paste complete tournament rules, eligibility, and joining instructions below:</span>
                        <span className="font-mono text-slate-500 shrink-0">
                          {fullScreenRuleDraft.length} / 8000
                        </span>
                      </div>
                      <textarea
                        autoFocus
                        maxLength={8000}
                        value={fullScreenRuleDraft}
                        onChange={(e) => setFullScreenRuleDraft(e.target.value)}
                        placeholder="Enter Match Game Rules (Joining Instructions, Eligibility Rules, Prohibited Behavior, Gameplay Requirements, Important Notes)..."
                        className="flex-1 w-full p-4 text-sm leading-relaxed bg-[#0b101d] border border-slate-700 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-500 resize-none"
                      />
                    </div>

                    <div className="px-4 sm:px-6 py-3.5 bg-[#0b101d] border-t border-slate-800 flex items-center justify-end gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => setFullScreenRuleCat(null)}
                        className="min-h-[42px] px-4 py-2 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-xl cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={savingFullScreenRule}
                        onClick={handleSaveFullScreenRule}
                        className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-xl cursor-pointer"
                      >
                        <Save className="w-4 h-4" />
                        <span>{savingFullScreenRule ? 'Saving...' : 'Save Match Rule'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* TAB 3: NOTICES & PUSH NOTIFICATIONS */}
          {subTab === 'notices' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
              {/* Announcements / Marquee Notice */}
              <section className="bg-[#0f1624] border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <Megaphone className="w-4 h-4 text-rose-400" />
                    <span>Notice Marquee &amp; Announcements</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Pinned announcements scroll in the top NOTICE bar on User Home.
                  </p>
                </div>

                <form onSubmit={handleAddAnnouncement} className="space-y-3 bg-[#090d16] p-3.5 rounded-xl border border-slate-800">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      required
                      value={newAnn.title}
                      onChange={(e) => setNewAnn({ ...newAnn, title: e.target.value })}
                      placeholder="Notice Headline (appears in marquee if pinned)"
                      className="sm:col-span-2 w-full min-h-[42px] px-3 py-2 text-xs bg-[#0f1624] border border-slate-800 rounded-lg text-white"
                    />
                    <select
                      value={newAnn.category}
                      onChange={(e) => setNewAnn({ ...newAnn, category: e.target.value })}
                      className="min-h-[42px] px-3 py-2 text-xs bg-[#0f1624] border border-slate-800 rounded-lg text-white"
                    >
                      {ANNOUNCEMENT_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    required
                    rows={2}
                    value={newAnn.body}
                    onChange={(e) => setNewAnn({ ...newAnn, body: e.target.value })}
                    placeholder="Full announcement details..."
                    className="w-full px-3 py-2 text-xs bg-[#0f1624] border border-slate-800 rounded-lg text-white"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newAnn.pinned}
                        onChange={(e) => setNewAnn({ ...newAnn, pinned: e.target.checked })}
                        className="w-4 h-4 accent-emerald-500"
                      />
                      <span>Pin to Top Notice Bar</span>
                    </label>
                    <button
                      type="submit"
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Publish Notice</span>
                    </button>
                  </div>
                </form>

                <div className="space-y-2.5">
                  {announcements.map((a) => {
                    const isEditing = editingAnnouncementId === a.id;
                    return (
                      <div key={a.id} className="p-3.5 bg-[#090d16] border border-slate-800 rounded-xl space-y-2">
                        {isEditing ? (
                          <div className="space-y-2.5">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <input
                                type="text"
                                value={editAnnForm.title}
                                onChange={(e) => setEditAnnForm({ ...editAnnForm, title: e.target.value })}
                                className="sm:col-span-2 min-h-[38px] px-3 py-1.5 text-xs bg-[#0f1624] border border-slate-700 rounded-lg text-white"
                              />
                              <select
                                value={editAnnForm.category}
                                onChange={(e) => setEditAnnForm({ ...editAnnForm, category: e.target.value })}
                                className="min-h-[38px] px-3 py-1.5 text-xs bg-[#0f1624] border border-slate-700 rounded-lg text-white"
                              >
                                {ANNOUNCEMENT_CATEGORIES.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <textarea
                              rows={2}
                              value={editAnnForm.body}
                              onChange={(e) => setEditAnnForm({ ...editAnnForm, body: e.target.value })}
                              className="w-full px-3 py-1.5 text-xs bg-[#0f1624] border border-slate-700 rounded-lg text-white"
                            />
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={editAnnForm.pinned}
                                  onChange={(e) => setEditAnnForm({ ...editAnnForm, pinned: e.target.checked })}
                                  className="w-4 h-4 accent-emerald-500"
                                />
                                <span>Pinned</span>
                              </label>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingAnnouncementId(null)}
                                  className="px-3 py-1.5 text-xs bg-slate-800 text-slate-300 rounded-lg cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSaveEditAnnouncement(a.id)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg cursor-pointer"
                                >
                                  <Save className="w-3.5 h-3.5" />
                                  <span>Save</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  {a.pinned && (
                                    <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px] font-bold uppercase">
                                      PINNED
                                    </span>
                                  )}
                                  {a.category && (
                                    <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 text-[10px] font-semibold">
                                      {a.category}
                                    </span>
                                  )}
                                  <span className="text-[11px] font-mono text-slate-500">{a.date}</span>
                                </div>
                                <div className="text-xs font-semibold text-white mt-1">{a.title}</div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleStartEditAnnouncement(a)}
                                  className="p-2 text-slate-300 hover:text-cyan-300 bg-slate-800 rounded-lg cursor-pointer"
                                  title="Edit announcement"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleTogglePin(a)}
                                  className="p-2 text-slate-300 hover:text-amber-300 bg-slate-800 rounded-lg cursor-pointer"
                                  title={a.pinned ? 'Unpin' : 'Pin to marquee'}
                                >
                                  {a.pinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteAnnouncement(a.id)}
                                  className="p-2 text-slate-400 hover:text-red-400 bg-slate-800/60 rounded-lg cursor-pointer"
                                  title="Delete announcement"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                            <p className="text-xs text-slate-400">{a.body}</p>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Push Notifications */}
              <section className="bg-[#0f1624] border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setNotificationsExpanded((prev) => !prev)}
                    className="flex items-center gap-2.5 text-left cursor-pointer group"
                  >
                    <Bell className="w-4 h-4 text-emerald-400 shrink-0" />
                    <div>
                      <h3 className="text-sm font-semibold text-white group-hover:text-emerald-300 transition-colors">
                        Push Notifications ({notifications.length})
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Send alerts to all players or a specific Player UID (e.g. SB-104821).
                      </p>
                    </div>
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setNotificationsExpanded(true);
                        setShowNotifForm((prev) => !prev);
                      }}
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl cursor-pointer shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Send Alert</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setNotificationsExpanded((prev) => !prev)}
                      className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-xl cursor-pointer shrink-0"
                      aria-expanded={notificationsExpanded}
                    >
                      {notificationsExpanded ? (
                        <>
                          <ChevronUp className="w-4 h-4" />
                          <span>Collapse</span>
                        </>
                      ) : (
                        <>
                          <ChevronDown className="w-4 h-4" />
                          <span>Expand</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {notificationsExpanded && (
                  <div className="space-y-4">
                    {showNotifForm && (
                      <form onSubmit={handleSendNotification} className="space-y-3 bg-[#090d16] p-3.5 rounded-xl border border-slate-700">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-white">New Push Notification</span>
                          <button
                            type="button"
                            onClick={() => setShowNotifForm(false)}
                            className="text-slate-400 hover:text-white cursor-pointer"
                            aria-label="Close notification form"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        <input
                          type="text"
                          required
                          value={newNotif.title}
                          onChange={(e) => setNewNotif({ ...newNotif, title: e.target.value })}
                          placeholder="Notification Title"
                          className="w-full min-h-[42px] px-3 py-2 text-xs bg-[#0f1624] border border-slate-800 rounded-lg text-white"
                        />
                        <textarea
                          required
                          rows={2}
                          value={newNotif.body}
                          onChange={(e) => setNewNotif({ ...newNotif, body: e.target.value })}
                          placeholder="Notification body message..."
                          className="w-full px-3 py-2 text-xs bg-[#0f1624] border border-slate-800 rounded-lg text-white"
                        />
                        <div className="flex flex-col sm:flex-row gap-2.5">
                          <input
                            type="text"
                            value={newNotif.targetUserId}
                            onChange={(e) => setNewNotif({ ...newNotif, targetUserId: e.target.value })}
                            placeholder="Target Player UID (blank = All Users)"
                            className="flex-1 min-h-[40px] px-3 py-2 text-xs font-mono bg-[#0f1624] border border-slate-800 rounded-lg text-white"
                          />
                          <button
                            type="submit"
                            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer shrink-0"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Send Alert</span>
                          </button>
                        </div>
                      </form>
                    )}

                    <div className="space-y-2.5">
                      {notifications.length === 0 ? (
                        <div className="text-xs text-slate-500 py-4 text-center">No notifications sent yet.</div>
                      ) : (
                        notifications.map((n) => (
                          <div key={n.id} className="p-3.5 bg-[#090d16] border border-slate-800 rounded-xl flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
                                <span className="text-emerald-400">
                                  {n.targetUserId ? `Target: ${n.targetUserId}` : 'All Players'}
                                </span>
                                <span>·</span>
                                <span>{new Date(n.createdAt).toLocaleDateString('en-IN')}</span>
                              </div>
                              <div className="text-xs font-semibold text-white mt-1">{n.title}</div>
                              <p className="text-xs text-slate-400 mt-0.5">{n.body}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteNotification(n.id)}
                              className="p-2 text-slate-400 hover:text-red-400 bg-slate-800/60 rounded-lg cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* TAB 4: ADMIN AUDIT LOGS */}
          {subTab === 'audit' && (
            <section className="bg-[#0f1624] border border-slate-800 rounded-xl overflow-hidden">
              <div className="px-4 sm:px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <History className="w-4 h-4 text-cyan-400" />
                    <span>Admin Security &amp; Audit Logs ({auditLogs.length})</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Server-recorded ledger of player, wallet, match, promo, and settings actions.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={fetchAll}
                  className="px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
                >
                  Refresh
                </button>
              </div>
              {auditLogs.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No administrative audit actions recorded yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-800/60 max-h-[540px] overflow-y-auto">
                  {auditLogs.map((log) => (
                    <div key={log.id} className="p-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-semibold text-cyan-300 bg-cyan-500/10 border border-cyan-500/25 px-2 py-0.5 rounded">
                            {log.action}
                          </span>
                          <span className="text-slate-400 font-mono">{log.targetType}</span>
                          {log.targetId && (
                            <span className="text-slate-500 font-mono">{log.targetId}</span>
                          )}
                        </div>
                        <div className="text-slate-200 mt-1">{log.details}</div>
                      </div>
                      <div className="text-left sm:text-right shrink-0 text-[11px] text-slate-400">
                        <div className="font-medium text-slate-300">{log.adminEmail}</div>
                        <div className="font-mono text-slate-500">
                          {new Date(log.createdAt).toLocaleString('en-IN')}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
};
