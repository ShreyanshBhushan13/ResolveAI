import React, { useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  Inbox,
  BookOpen,
  Brain,
  Plus,
  Search,
  LogOut,
  MessageSquare,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Layers,
  Bell,
  LayoutDashboard,
  Users,
  X,
  Menu,
} from 'lucide-react';
import { api } from './api/client';
import { useToast } from './context/ToastContext';
import AuthView from './components/AuthView';
import { CategoryBadge, PriorityBadge, StatusBadge } from './components/Badges';
import NewTicketDrawer from './components/NewTicketDrawer';
import TicketDetailDrawer from './components/TicketDetailDrawer';
import KnowledgeBaseView from './components/KnowledgeBaseView';
import MlInsightsView from './components/MlInsightsView';
import ResolveLogo from './components/ResolveLogo';
import DashboardOverview from './components/DashboardOverview';
import TeamManagementView from './components/TeamManagementView';

const DEPARTMENT_MAP = {
  NETWORK: 'IT Network',
  ACCESS: 'Identity & IAM',
  BILLING: 'Finance & Billing',
  INFRASTRUCTURE: 'Platform Infra',
  BUG: 'Engineering',
  GENERAL: 'Support Desk',
};

function formatDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
  const datePart = d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  if (diffSec < 60) return `${datePart} · Just now`;
  if (diffSec < 3600) return `${datePart} · ${Math.floor(diffSec / 60)}m ago`;
  return datePart;
}

export default function App() {
  const { notify } = useToast();
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [activeTab, setActiveTab] = useState('tickets');

  const [tickets, setTickets] = useState([]);
  const [stats, setStats] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [queuePage, setQueuePage] = useState(0);
  const QUEUE_PAGE_SIZE = 8;
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [assignedToMeOnly, setAssignedToMeOnly] = useState(false);

  const [newDrawerOpen, setNewDrawerOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [seenCommentIds, setSeenCommentIds] = useState([]);
  const [nowTime, setNowTime] = useState(() => new Date());

  useEffect(() => {
    const clock = setInterval(() => setNowTime(new Date()), 30000);
    return () => clearInterval(clock);
  }, []);

  useEffect(() => {
    localStorage.removeItem('resolveai_token');
    const token = sessionStorage.getItem('resolveai_token');
    if (!token) {
      setBooting(false);
      return;
    }
    api
      .me()
      .then((u) => {
        setUser(u);
        setActiveTab(u.role === 'USER' ? 'tickets' : 'dashboard');
      })
      .catch(() => sessionStorage.removeItem('resolveai_token'))
      .finally(() => setBooting(false));
  }, []);

  async function loadDashboard() {
    try {
      const [ticketList, ticketStats] = await Promise.all([
        api.listTickets(),
        api.ticketStats(),
      ]);
      setTickets(ticketList);
      setStats(ticketStats);
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  useEffect(() => {
    if (user) {
      const saved = localStorage.getItem(`resolveai_seen_${user.id}`);
      setSeenCommentIds(saved ? JSON.parse(saved) : []);
      loadDashboard();
      const timer = setInterval(loadDashboard, 15000);
      return () => clearInterval(timer);
    }
  }, [user]);

  function handleLogout() {
    sessionStorage.removeItem('resolveai_token');
    localStorage.removeItem('resolveai_token');
    setUser(null);
    setSelectedTicket(null);
    setActiveTab('tickets');
    setNotifOpen(false);
    setMobileMenuOpen(false);
    setSearchQuery('');
    setStatusFilter('ALL');
    setPriorityFilter('ALL');
    setDateFilter('ALL');
    setCategoryFilter('ALL');
    setAssignedToMeOnly(false);
    notify('Signed out', 'info');
  }

  function handleTicketUpdated(updated) {
    setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    setSelectedTicket(updated);
    api.ticketStats().then(setStats).catch(() => {});
  }

  const notifications = useMemo(() => {
    if (!user) return [];
    const items = [];
    for (const t of tickets) {
      for (const c of t.comments || []) {
        if (c.authorName !== user.name) {
          items.push({
            id: c.id,
            ticket: t,
            authorName: c.authorName,
            authorRole: c.authorRole,
            content: c.content,
            aiAssisted: c.aiAssisted,
            createdAt: c.createdAt,
            unread: !seenCommentIds.includes(c.id),
          });
        }
      }
    }
    return items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [tickets, user, seenCommentIds]);

  const unreadCount = notifications.filter((n) => n.unread).length;

  function markSeen(ids) {
    if (!user || ids.length === 0) return;
    const merged = Array.from(new Set([...seenCommentIds, ...ids]));
    setSeenCommentIds(merged);
    localStorage.setItem(`resolveai_seen_${user.id}`, JSON.stringify(merged));
  }

  function handleOpenNotification(notif) {
    markSeen([notif.id]);
    setActiveTab('tickets');
    setSelectedTicket(notif.ticket);
    setNotifOpen(false);
  }

  const filteredTickets = useMemo(() => {
    const now = Date.now();
    return tickets
      .filter((t) => {
        const matchesStatus = statusFilter === 'ALL' || t.status === statusFilter;
        const matchesPriority = priorityFilter === 'ALL' || t.priority === priorityFilter;
        const matchesCategory = categoryFilter === 'ALL' || t.category === categoryFilter;
        const matchesAssigned = !assignedToMeOnly || t.assignedToName === user?.name;
        const ts = new Date(t.updatedAt || t.createdAt).getTime();
        const matchesDate =
          dateFilter === 'ALL' ||
          (dateFilter === 'TODAY' && now - ts <= 86400 * 1000) ||
          (dateFilter === '7D' && now - ts <= 7 * 86400 * 1000);
        const q = searchQuery.toLowerCase();
        const matchesQuery =
          !q ||
          t.title.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q);
        return (
          matchesStatus &&
          matchesPriority &&
          matchesCategory &&
          matchesAssigned &&
          matchesDate &&
          matchesQuery
        );
      })
      .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
  }, [
    tickets,
    statusFilter,
    priorityFilter,
    categoryFilter,
    dateFilter,
    assignedToMeOnly,
    searchQuery,
    user?.name,
  ]);

  const totalQueuePages = Math.max(1, Math.ceil(filteredTickets.length / QUEUE_PAGE_SIZE));
  const safeQueuePage = Math.min(queuePage, totalQueuePages - 1);
  const pagedQueueTickets = filteredTickets.slice(
    safeQueuePage * QUEUE_PAGE_SIZE,
    (safeQueuePage + 1) * QUEUE_PAGE_SIZE
  );

  const categoryBreakdown = useMemo(() => {
    const counts = {};
    for (const t of tickets) {
      counts[t.category] = (counts[t.category] || 0) + 1;
    }
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([cat, count]) => ({
        cat,
        count,
        pct: tickets.length ? Math.round((count / tickets.length) * 100) : 0,
      }));
  }, [tickets]);

  if (booting) {
    return (
      <div className="min-h-screen bg-obsidian-950 flex items-center justify-center text-sm text-slate-400">
        Initializing ResolveAI...
      </div>
    );
  }

  if (!user) {
    return (
      <AuthView
        onAuthSuccess={(u) => {
          setUser(u);
          setActiveTab(u.role === 'USER' ? 'tickets' : 'dashboard');
        }}
      />
    );
  }

  const statCards = [
    {
      label: 'Total Tickets',
      value: stats?.total ?? tickets.length,
      icon: Layers,
      accent: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
    },
    {
      label: 'Open Queue',
      value: stats?.open ?? 0,
      icon: Clock,
      accent: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
    },
    {
      label: 'Urgent / High',
      value: stats?.criticalOrHigh ?? 0,
      icon: AlertTriangle,
      accent: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
    },
    {
      label: user.role === 'USER' ? 'Resolved' : `Resolved (${stats?.total ? Math.round(((stats?.resolved ?? 0) / stats.total) * 100) : 0}%)`,
      value: stats?.resolved ?? 0,
      icon: CheckCircle2,
      accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    },
  ];

  return (
    <div className="h-dvh overflow-hidden bg-obsidian-950 text-slate-100 flex">
      {/* Mobile Slide-Out Sidebar */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm md:hidden flex"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-72 max-w-[85vw] bg-obsidian-900 border-r border-white/10 h-full flex flex-col justify-between p-4 animate-fade-up"
          >
            <div className="space-y-6">
              <div className="flex items-center justify-between px-2 pt-1">
                <ResolveLogo />
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
                  aria-label="Close menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="space-y-1">
                {(user.role === 'AGENT' || user.role === 'ADMIN') && (
                  <button
                    onClick={() => {
                      setActiveTab('dashboard');
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                      activeTab === 'dashboard'
                        ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/25'
                        : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                    }`}
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    Dashboard
                  </button>
                )}
                <button
                  onClick={() => {
                    setActiveTab('tickets');
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    activeTab === 'tickets'
                      ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/25'
                      : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                  }`}
                >
                  <Inbox className="h-4 w-4" />
                  {user.role === 'USER' ? 'My Tickets' : 'Ticket Queue'}
                </button>
                {(user.role === 'AGENT' || user.role === 'ADMIN') && (
                  <>
                    <button
                      onClick={() => {
                        setActiveTab('knowledge');
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                        activeTab === 'knowledge'
                          ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/25'
                          : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                      }`}
                    >
                      <BookOpen className="h-4 w-4" />
                      Knowledge Base
                    </button>
                    <button
                      onClick={() => {
                        setActiveTab('ml');
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                        activeTab === 'ml'
                          ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/25'
                          : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                      }`}
                    >
                      <Brain className="h-4 w-4" />
                      AI Triage Insights
                    </button>
                    {user.role === 'ADMIN' && (
                      <button
                        onClick={() => {
                          setActiveTab('team');
                          setMobileMenuOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                          activeTab === 'team'
                            ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/25'
                            : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                        }`}
                      >
                        <Users className="h-4 w-4" />
                        Team &amp; Roles
                      </button>
                    )}
                  </>
                )}
              </nav>
            </div>

            <div className="rounded-xl border border-white/10 bg-obsidian-950/70 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">{user.name}</div>
                  <div className="text-[11px] text-slate-400 truncate">{user.email}</div>
                </div>
                <span className="rounded-md bg-indigo-500/15 border border-indigo-500/30 px-1.5 py-0.5 text-[10px] font-medium text-indigo-300">
                  {user.role}
                </span>
              </div>
              <button
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-white/10 py-1.5 text-xs text-slate-300 hover:bg-white/5 transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Desktop / Tablet Sidebar */}
      <aside className="w-64 h-full shrink-0 overflow-y-auto border-r border-white/10 bg-obsidian-900/80 hidden md:flex flex-col justify-between p-4">
        <div className="space-y-6">
          <div className="px-2 pt-1">
            <ResolveLogo />
          </div>

          <nav className="space-y-1">
            {(user.role === 'AGENT' || user.role === 'ADMIN') && (
              <button
                onClick={() => setActiveTab('dashboard')}
                className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  activeTab === 'dashboard'
                    ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/25'
                    : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                }`}
              >
                <LayoutDashboard className="h-4 w-4" />
                Dashboard
              </button>
            )}
            <button
              onClick={() => setActiveTab('tickets')}
              className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                activeTab === 'tickets'
                  ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/25'
                  : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
              }`}
            >
              <Inbox className="h-4 w-4" />
              {user.role === 'USER' ? 'My Tickets' : 'Ticket Queue'}
            </button>
            {(user.role === 'AGENT' || user.role === 'ADMIN') && (
              <>
                <button
                  onClick={() => setActiveTab('knowledge')}
                  className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    activeTab === 'knowledge'
                      ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/25'
                      : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                  }`}
                >
                  <BookOpen className="h-4 w-4" />
                  Knowledge Base
                </button>
                <button
                  onClick={() => setActiveTab('ml')}
                  className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    activeTab === 'ml'
                      ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/25'
                      : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                  }`}
                >
                  <Brain className="h-4 w-4" />
                  AI Triage Insights
                </button>
                {user.role === 'ADMIN' && (
                  <button
                    onClick={() => setActiveTab('team')}
                    className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                      activeTab === 'team'
                        ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/25'
                        : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                    }`}
                  >
                    <Users className="h-4 w-4" />
                    Team &amp; Roles
                  </button>
                )}
              </>
            )}
          </nav>
        </div>

        {/* Current User Footer */}
        <div className="rounded-xl border border-white/10 bg-obsidian-950/70 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">{user.name}</div>
              <div className="text-[11px] text-slate-400 truncate">{user.email}</div>
            </div>
            <span className="rounded-md bg-indigo-500/15 border border-indigo-500/30 px-1.5 py-0.5 text-[10px] font-medium text-indigo-300">
              {user.role}
            </span>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-white/10 py-1.5 text-xs text-slate-300 hover:bg-white/5 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top Bar */}
        <header className="h-16 shrink-0 border-b border-white/10 bg-obsidian-950/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3 z-20">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden rounded-xl border border-white/10 bg-obsidian-900 p-2 text-slate-300 hover:bg-white/5"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <h1 className="text-sm sm:text-base font-semibold text-white truncate">
              {activeTab === 'dashboard' && user.role !== 'USER'
                ? 'AI-Powered Dashboard'
                : activeTab === 'tickets' || user.role === 'USER'
                ? user.role === 'USER'
                  ? 'My Support Tickets'
                  : 'Support Ticket Queue'
                : activeTab === 'knowledge'
                ? 'Knowledge Base & Vector Search'
                : activeTab === 'team' && user.role === 'ADMIN'
                ? 'Team & Role Management'
                : 'AI Triage Insights'}
            </h1>
            <span className="hidden lg:inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-obsidian-900 px-2.5 py-1 text-[11px] text-slate-300">
              <Clock className="h-3 w-3 text-indigo-400" />
              {nowTime.toLocaleString(undefined, {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
            <span className="hidden xl:inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Online
            </span>
            <div className="flex md:hidden items-center gap-1" />
          </div>

          <div className="flex items-center gap-3">
            {activeTab === 'tickets' && (
              <div className="relative hidden sm:block">
                <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search tickets..."
                  className="w-60 rounded-xl border border-white/10 bg-obsidian-900 pl-9 pr-8 py-1.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 transition-colors"
                    aria-label="Clear ticket search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}

            {/* Notification Bell + Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative rounded-xl border border-white/10 bg-obsidian-900 hover:bg-white/5 p-2 text-slate-300 transition-colors"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-[16px] rounded-full bg-indigo-500 px-1 text-[10px] font-semibold text-white flex items-center justify-center shadow">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-[calc(100vw-2rem)] sm:w-96 rounded-2xl border border-white/15 bg-obsidian-900/95 backdrop-blur-xl shadow-2xl z-50 overflow-hidden animate-fade-up">
                  <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                    <span className="text-xs font-semibold text-white">
                      Notifications ({unreadCount} unread)
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => markSeen(notifications.map((n) => n.id))}
                        className="text-[11px] text-indigo-400 hover:text-indigo-300"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-white/5">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500">
                        No replies yet. When someone replies to a ticket, it will appear here.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => handleOpenNotification(n)}
                          className={`w-full text-left px-4 py-3 hover:bg-white/[0.04] transition-colors flex items-start gap-2.5 ${
                            n.unread ? 'bg-indigo-500/[0.06]' : ''
                          }`}
                        >
                          <span
                            className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${
                              n.unread ? 'bg-indigo-400' : 'bg-transparent'
                            }`}
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-medium text-slate-200 truncate">
                                {n.authorName} replied on #{n.ticket.id}
                              </span>
                              <span className="text-[10px] text-slate-500 shrink-0">
                                {formatDateTime(n.createdAt)}
                              </span>
                            </div>
                            <div className="text-[11px] text-indigo-300 truncate">
                              {n.ticket.title}
                            </div>
                            <p className="text-xs text-slate-400 line-clamp-2">{n.content}</p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => setNewDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 px-3.5 py-2 text-xs font-medium text-white shadow-lg shadow-indigo-500/20 transition-all"
            >
              <Plus className="h-4 w-4" />
              New Ticket
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto overscroll-none">
          <div className="p-4 sm:p-6 space-y-5 sm:space-y-6 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && user.role !== 'USER' ? (
            <DashboardOverview
              tickets={tickets}
              stats={stats}
              onSelectTicket={setSelectedTicket}
              onOpenTab={setActiveTab}
              formatDateTime={formatDateTime}
            />
          ) : activeTab === 'tickets' || user.role === 'USER' ? (
            <>
              {/* KPI Stat Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {statCards.map((card) => {
                  const Icon = card.icon;
                  return (
                    <div
                      key={card.label}
                      className="rounded-2xl border border-white/10 bg-obsidian-900/70 p-4 flex items-center justify-between"
                    >
                      <div>
                        <div className="text-xs text-slate-400">{card.label}</div>
                        <div className="text-2xl font-semibold text-white mt-1">{card.value}</div>
                      </div>
                      <div
                        className={`h-10 w-10 rounded-xl border flex items-center justify-center ${card.accent}`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Department / Category Breakdown Strip */}
              {categoryBreakdown.length > 0 && (
                <div className="rounded-2xl border border-white/10 bg-obsidian-900/60 p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-300">
                      Filter by Department / Category
                    </span>
                    <div className="flex items-center gap-3">
                      {categoryFilter !== 'ALL' && (
                        <button
                          type="button"
                          onClick={() => setCategoryFilter('ALL')}
                          className="text-[11px] text-indigo-400 hover:text-indigo-300"
                        >
                          Clear ({DEPARTMENT_MAP[categoryFilter] || categoryFilter})
                        </button>
                      )}
                      <span className="text-[11px] text-slate-400">{tickets.length} total</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                    {categoryBreakdown.map((item) => {
                      const active = categoryFilter === item.cat;
                      const deptName = DEPARTMENT_MAP[item.cat] || item.cat;
                      return (
                        <button
                          key={item.cat}
                          type="button"
                          onClick={() => setCategoryFilter(active ? 'ALL' : item.cat)}
                          className={`text-left rounded-xl p-2.5 space-y-1.5 border transition-all ${
                            active
                              ? 'bg-indigo-500/15 border-indigo-500/50 ring-1 ring-indigo-500/30'
                              : 'bg-obsidian-950/70 border-white/5 hover:border-white/20'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px] gap-1">
                            <span className="font-medium text-slate-200 truncate">{deptName}</span>
                            <span className="text-indigo-300 font-semibold shrink-0">{item.count}</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-white/5 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500"
                              style={{ width: `${item.pct}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {['ALL', 'OPEN', 'IN_PROGRESS', 'RESOLVED'].map((s) => (
                    <button
                      key={s}
                      onClick={() => setStatusFilter(s)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                        statusFilter === s
                          ? 'bg-indigo-600 text-white'
                          : 'bg-obsidian-900 border border-white/10 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {s.replace('_', ' ')}
                    </button>
                  ))}
                  {(user.role === 'AGENT' || user.role === 'ADMIN') && (
                    <button
                      onClick={() => setAssignedToMeOnly((v) => !v)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                        assignedToMeOnly
                          ? 'bg-violet-600 text-white'
                          : 'bg-obsidian-900 border border-white/10 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Assigned to Me
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value)}
                    className="rounded-xl border border-white/10 bg-obsidian-900 px-3 py-1.5 text-xs text-slate-300 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="ALL">All Dates</option>
                    <option value="TODAY">Last 24 Hours</option>
                    <option value="7D">Last 7 Days</option>
                  </select>
                  <select
                    value={priorityFilter}
                    onChange={(e) => setPriorityFilter(e.target.value)}
                    className="rounded-xl border border-white/10 bg-obsidian-900 px-3 py-1.5 text-xs text-slate-300 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="ALL">All Priorities</option>
                    <option value="CRITICAL">Critical</option>
                    <option value="HIGH">High</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="LOW">Low</option>
                  </select>
                </div>
              </div>

              {/* Ticket List */}
              <div className="rounded-2xl border border-white/10 bg-obsidian-900/70 overflow-hidden divide-y divide-white/5">
                {filteredTickets.length === 0 ? (
                  <div className="p-12 text-center text-sm text-slate-500">
                    No tickets match your current filters.
                  </div>
                ) : (
                  pagedQueueTickets.map((t) => {
                    const lastComment =
                      t.comments?.length > 0 ? t.comments[t.comments.length - 1] : null;
                    const department = DEPARTMENT_MAP[t.category] || 'Support Desk';
                    return (
                      <button
                        key={t.id}
                        onClick={() => setSelectedTicket(t)}
                        className="w-full text-left px-5 py-4 hover:bg-white/[0.03] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs text-slate-500">#{t.id}</span>
                            <span className="text-sm font-medium text-white truncate">{t.title}</span>
                            <span className="text-[11px] text-slate-400">
                              · by <span className="text-slate-200">{t.createdByName}</span>
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 line-clamp-1">{t.description}</p>
                          {lastComment && (
                            <p className="text-xs text-indigo-300/90 line-clamp-1">
                              ↳ Latest by <span className="font-medium">{lastComment.authorName}</span>:{' '}
                              &ldquo;{lastComment.content}&rdquo;
                            </p>
                          )}
                          <div className="flex items-center gap-2 flex-wrap pt-0.5">
                            <StatusBadge status={t.status} />
                            <PriorityBadge priority={t.priority} />
                            <CategoryBadge category={t.category} />
                            <span
                              role="button"
                              tabIndex={0}
                              onClick={(e) => {
                                e.stopPropagation();
                                setCategoryFilter((prev) => (prev === t.category ? 'ALL' : t.category));
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.stopPropagation();
                                  setCategoryFilter((prev) => (prev === t.category ? 'ALL' : t.category));
                                }
                              }}
                              className={`text-[10px] rounded px-1.5 py-0.5 border transition-colors ${
                                categoryFilter === t.category
                                  ? 'text-white bg-violet-600 border-violet-400'
                                  : 'text-violet-300 bg-violet-500/10 border-violet-500/25 hover:bg-violet-500/20'
                              }`}
                              title={`Filter by ${department}`}
                            >
                              Dept: {department}
                            </span>
                            {t.assignedToName && (
                              <span className="text-[10px] text-sky-300 bg-sky-500/10 border border-sky-500/25 rounded px-1.5 py-0.5">
                                Assigned: {t.assignedToName}
                              </span>
                            )}
                            <span className="text-[10px] font-mono text-slate-400 bg-white/[0.04] border border-white/10 rounded px-1.5 py-0.5">
                              {t.status === 'RESOLVED' || t.status === 'CLOSED'
                                ? 'SLA Met ✓'
                                : t.priority === 'CRITICAL'
                                ? 'SLA: 1h'
                                : t.priority === 'HIGH'
                                ? 'SLA: 4h'
                                : 'SLA: 24h'}
                            </span>
                          </div>
                        </div>

                        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0 text-xs text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <MessageSquare className="h-3.5 w-3.5" />
                            {t.comments?.length || 0}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {formatDateTime(t.updatedAt || t.createdAt)}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {filteredTickets.length > QUEUE_PAGE_SIZE && (
                <div className="flex items-center justify-between px-1 text-xs text-slate-400">
                  <span>
                    Showing {safeQueuePage * QUEUE_PAGE_SIZE + 1}–
                    {Math.min((safeQueuePage + 1) * QUEUE_PAGE_SIZE, filteredTickets.length)} of{' '}
                    {filteredTickets.length} tickets
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safeQueuePage === 0}
                      onClick={() => setQueuePage((p) => Math.max(0, p - 1))}
                      className="rounded-lg border border-white/10 bg-obsidian-900 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/5 disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <span className="text-[11px] text-slate-400">
                      Page {safeQueuePage + 1} of {totalQueuePages}
                    </span>
                    <button
                      type="button"
                      disabled={safeQueuePage >= totalQueuePages - 1}
                      onClick={() => setQueuePage((p) => Math.min(totalQueuePages - 1, p + 1))}
                      className="rounded-lg border border-white/10 bg-obsidian-900 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/5 disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : activeTab === 'knowledge' ? (
            <KnowledgeBaseView user={user} />
          ) : activeTab === 'team' && user.role === 'ADMIN' ? (
            <TeamManagementView currentUser={user} />
          ) : (
            <MlInsightsView />
          )}
          </div>
        </main>
      </div>

      <NewTicketDrawer
        open={newDrawerOpen}
        onClose={() => setNewDrawerOpen(false)}
        onCreated={(created) => {
          setTickets((prev) => [created, ...prev]);
          api.ticketStats().then(setStats).catch(() => {});
        }}
      />

      <TicketDetailDrawer
        ticket={selectedTicket}
        user={user}
        onClose={() => setSelectedTicket(null)}
        onUpdated={handleTicketUpdated}
      />
    </div>
  );
}
