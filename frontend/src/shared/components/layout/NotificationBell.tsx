import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Bell, BookOpen, CreditCard, ExternalLink, Check, CheckCircle2, FileText, AlertTriangle, ChevronRight, Inbox } from 'lucide-react';
import { cn, cleanMojibake } from '@shared/lib/utils';
import { useNavigate } from 'react-router-dom';
import api from '@shared/lib/api';
import { showNativePwaNotification } from '@shared/lib/pwaPush';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';

interface Notification {
  id: string;
  type: string;
  data: {
    title?: string;
    title_ar?: string;
    message?: string;
    message_ar?: string;
    type?: string;
    category?: string;
    action_url?: string;
    url?: string;
    tracking_code?: string;
  };
  read_at: string | null;
  created_at: string;
}

function formatRelativeTime(dateString: string, locale: string): string {
  try {
    const now = new Date();
    const past = new Date(dateString);
    const diffMs = now.getTime() - past.getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHours = Math.floor(diffMin / 60);
    const diffDays = Math.floor(diffHours / 24);

    const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' });
    if (diffMin < 1) return relative.format(0, 'second');
    if (diffMin < 60) return relative.format(-diffMin, 'minute');
    if (diffHours < 24) return relative.format(-diffHours, 'hour');
    if (diffDays < 7) return relative.format(-diffDays, 'day');
    return past.toLocaleDateString(locale, { day: '2-digit', month: '2-digit' });
  } catch {
    return dateString;
  }
}

export function NotificationBell() {
  const { t, i18n } = useTranslation('common');
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'documents' | 'clubs' | 'academic' | 'alerts'>('all');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const prevUnreadCountRef = useRef<number | null>(null);
  const notificationInFlight = useRef(false);

  const fetchNotifications = useCallback(async (isBackgroundPoll = false) => {
    if (notificationInFlight.current || (isBackgroundPoll && document.visibilityState === 'hidden')) return;
    notificationInFlight.current = true;
    try {
      const res = await api.get('/notifications', { suppressToast: true } as any);
      const data: Notification[] = res.data?.data || [];
      const newUnreadCount: number = res.data?.meta?.unread_count ?? res.data?.unread_count ?? 0;

      if (isBackgroundPoll && prevUnreadCountRef.current !== null && newUnreadCount > prevUnreadCountRef.current) {
        const latestUnread = data.find(n => n.read_at === null);
        if (latestUnread) {
          const title = cleanMojibake((i18n.language.startsWith('ar') ? latestUnread.data.title_ar : undefined) || latestUnread.data.title || t('notifications.new'));
          const message = cleanMojibake((i18n.language.startsWith('ar') ? latestUnread.data.message_ar : undefined) || latestUnread.data.message || '');
          const targetUrl = latestUnread.data.action_url || latestUnread.data.url;

          toast.info(title, {
            description: message,
            duration: 7000,
            action: targetUrl ? {
              label: t('view'),
              onClick: () => navigate(targetUrl)
            } : undefined
          });
          void showNativePwaNotification(title, message, targetUrl);
          // Trigger instant live refresh on open Club / Communication views (zero F5)
          window.dispatchEvent(new CustomEvent('encg:club-realtime-update', { detail: latestUnread }));
          // Subtle non-intrusive chime
          try {
            const Ctx = window.AudioContext || (window as any).webkitAudioContext;
            if (Ctx) {
              const ctx = new Ctx();
              const osc = ctx.createOscillator();
              const gain = ctx.createGain();
              osc.type = 'sine';
              osc.frequency.setValueAtTime(784, ctx.currentTime);
              gain.gain.setValueAtTime(0.04, ctx.currentTime);
              gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
              osc.connect(gain);
              gain.connect(ctx.destination);
              osc.start();
              osc.stop(ctx.currentTime + 0.18);
            }
          } catch { /* ignore audio policy */ }
        }
      }

      prevUnreadCountRef.current = newUnreadCount;
      setNotifications(data);
      setUnreadCount(newUnreadCount);
    } catch {
      // Keep the last known count on a transient failure; the next poll can recover.
    } finally { notificationInFlight.current = false; }
  }, [navigate, t, i18n]);

  useEffect(() => {
    fetchNotifications(false);
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchNotifications(true);
      }
    }, 12000);
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const getIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case 'grade':
      case 'grades':
      case 'academic':
      case 'course':
        return <BookOpen className="w-4 h-4 text-blue-500" />;
      case 'financial':
        return <CreditCard className="w-4 h-4 text-emerald-500" />;
      case 'danger':
      case 'alert':
      case 'absence':
        return <AlertTriangle className="w-4 h-4 text-rose-500" />;
      case 'document':
      case 'document_request':
      case 'document_pending':
        return <FileText className="w-4 h-4 text-amber-500" />;
      case 'document_approved':
      case 'stage':
      case 'validated':
        return <CheckCircle2 className="w-4 h-4 text-emerald-500" />;
      case 'library':
        return <BookOpen className="w-4 h-4 text-purple-500" />;
      case 'system':
        return <Bell className="w-4 h-4 text-indigo-500" />;
      default:
        return <Bell className="w-4 h-4 text-primary" />;
    }
  };

  const markAsRead = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read_at: new Date().toISOString() } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error('Error marking as read', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.post('/notifications/mark-all-read');
      setNotifications(prev => prev.map(n => ({ ...n, read_at: new Date().toISOString() })));
      setUnreadCount(0);
      toast.success(t('notifications.marked_all'));
    } catch (error) {
      console.error('Error marking all as read', error);
    }
  };

  const handleNotificationClick = (notif: Notification) => {
    if (!notif.read_at) {
      markAsRead(notif.id);
    }
    const targetUrl = notif.data.action_url || notif.data.url;
    if (targetUrl) {
      navigate(targetUrl);
      setIsOpen(false);
    }
  };

  const matchesCategory = (n: Notification): boolean => {
    if (categoryFilter === 'all') return true;
    const raw = `${n.data.category || ''} ${n.data.type || ''} ${n.type || ''} ${n.data.title || ''}`.toLowerCase();
    if (categoryFilter === 'documents') return /document|attestation|releve|guichet|card|carte/.test(raw);
    if (categoryFilter === 'clubs') return /club|event|événement|activit/.test(raw);
    if (categoryFilter === 'academic') return /grade|note|exam|rattrapage|stage|pfe|course|academic|schedule|emploi/.test(raw);
    if (categoryFilter === 'alerts') return /danger|alert|absence|urgent|warn|reject|refus/.test(raw);
    return true;
  };

  const filteredNotifications = notifications.filter((n) => {
    if (filter === 'unread' && n.read_at !== null) return false;
    return matchesCategory(n);
  });

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "relative p-2 rounded-xl transition-all cursor-pointer",
          isOpen
            ? "bg-primary/10 text-primary ring-2 ring-primary/20"
            : "hover:bg-muted text-muted-foreground hover:text-foreground"
        )}
        title={t('notifications.center')}
        aria-label={t('notifications.center')}
        aria-expanded={isOpen}
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -end-1 min-w-[19px] h-[19px] px-1 bg-gradient-to-r from-red-600 to-rose-500 text-white text-[10px] font-black rounded-full ring-2 ring-card flex items-center justify-center shadow-sm animate-pulse">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div data-testid="notification-panel" className="fixed inset-x-2 top-16 max-h-[calc(100dvh-5rem)] sm:absolute sm:start-auto sm:end-0 sm:top-11 sm:w-96 bg-card border border-border rounded-2xl shadow-2xl z-50 flex flex-col animate-in fade-in-50 zoom-in-95 origin-top-right overflow-hidden backdrop-blur-md">
          {/* Header */}
          <div className="p-3.5 border-b border-border bg-muted/30">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-bold text-foreground text-sm tracking-tight">{t('notifications.title')}</span>
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary border border-primary/20">
                    {t('notifications.unread', { count: unreadCount })}
                  </span>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  onClick={markAllAsRead}
                  className="text-xs text-primary hover:text-primary/80 flex items-center gap-1 font-semibold transition-colors"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> {t('notifications.mark_all')}
                </button>
              )}
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-1.5 mt-2.5">
              <button
                onClick={() => setFilter('all')}
                className={cn(
                  "px-2.5 py-1 text-xs rounded-lg font-medium transition-all",
                  filter === 'all'
                    ? "bg-background shadow-xs text-foreground font-semibold border border-border"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                )}
              >
                {t('notifications.all', { count: notifications.length })}
              </button>
              <button
                type="button"
                onClick={() => setFilter('unread')}
                className={cn(
                  "px-2.5 py-1 text-xs rounded-lg font-medium transition-all",
                  filter === 'unread'
                    ? "bg-background shadow-xs text-foreground font-semibold border border-border"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                )}
              >
                {t('notifications.unread', { count: unreadCount })}
              </button>
            </div>

            {/* Category Quick Filters */}
            <div className="flex items-center gap-1 mt-2 overflow-x-auto pb-0.5">
              {(
                [
                  { id: 'all', label: 'Toutes' },
                  { id: 'documents', label: 'Documents' },
                  { id: 'clubs', label: 'Clubs' },
                  { id: 'academic', label: 'Académique' },
                  { id: 'alerts', label: 'Alertes' },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={cn(
                    'px-2 py-0.5 text-[11px] rounded-md font-semibold whitespace-nowrap transition-colors cursor-pointer',
                    categoryFilter === cat.id
                      ? 'bg-[#1a3673] text-white'
                      : 'bg-muted/60 text-muted-foreground hover:text-foreground'
                  )}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* List */}
          <div className="min-h-0 max-h-96 overflow-y-auto divide-y divide-border/60">
            {filteredNotifications.length === 0 ? (
              <div className="py-12 px-6 text-center">
                <div className="w-12 h-12 rounded-2xl bg-muted/60 border border-border/80 flex items-center justify-center mx-auto mb-3 text-muted-foreground">
                  <Inbox className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-foreground">
                  {t(filter === 'unread' ? 'notifications.empty_unread' : 'notifications.empty')}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {t('notifications.up_to_date')}
                </p>
              </div>
            ) : (
              filteredNotifications.map(notif => {
                const isUnread = notif.read_at === null;
                const typeLabel = notif.data.category || notif.data.type || 'system';
                const title = cleanMojibake((i18n.language.startsWith('ar') ? notif.data.title_ar : undefined) || notif.data.title || t('notifications.information'));
                const message = cleanMojibake((i18n.language.startsWith('ar') ? notif.data.message_ar : undefined) || notif.data.message || '');
                const targetUrl = notif.data.action_url || notif.data.url;

                return (
                  <div
                    key={notif.id}
                    onClick={() => handleNotificationClick(notif)}
                    className={cn(
                      "p-3.5 hover:bg-muted/50 transition-all flex gap-3 group relative cursor-pointer",
                      isUnread ? "bg-primary/[0.04] border-s-2 border-s-primary" : ""
                    )}
                  >
                    <div className={cn(
                      "mt-0.5 w-9 h-9 rounded-xl flex flex-shrink-0 items-center justify-center border shadow-2xs transition-transform group-hover:scale-105",
                      isUnread ? "bg-card border-primary/30" : "bg-muted/40 border-border"
                    )}>
                      {getIcon(typeLabel)}
                    </div>

                    <div className="flex-1 min-w-0 pr-2">
                      <div className="flex items-center justify-between gap-1">
                        <p className={cn(
                          "text-xs leading-snug line-clamp-1",
                          isUnread ? "font-bold text-foreground" : "font-semibold text-foreground/85"
                        )}>
                          {title}
                        </p>
                        <span className="text-[10px] text-muted-foreground whitespace-nowrap flex-shrink-0">
                          {formatRelativeTime(notif.created_at, i18n.resolvedLanguage ?? 'fr')}
                        </span>
                      </div>

                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2 leading-relaxed">
                        {message}
                      </p>

                      {targetUrl && (
                        <div className="flex items-center gap-1 mt-2 text-[11px] font-semibold text-primary group-hover:translate-x-0.5 transition-transform">
                          <span>{t('view')}</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </div>
                      )}
                    </div>

                    {/* Quick Mark Read Button */}
                    {isUnread && (
                      <button
                        onClick={(e) => markAsRead(notif.id, e)}
                        className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg bg-card border border-border shadow-xs text-muted-foreground hover:text-primary hover:bg-muted transition-all self-start"
                        title={t('notifications.mark_one')}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="p-2.5 border-t border-border bg-muted/20">
            <button
              onClick={() => {
                navigate('/notifications');
                setIsOpen(false);
              }}
              className="w-full py-2 text-xs text-center text-foreground hover:text-primary font-bold rounded-xl hover:bg-muted/60 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>{t('notifications.open_center')}</span>
              <ExternalLink className="w-3.5 h-3.5 text-muted-foreground" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
