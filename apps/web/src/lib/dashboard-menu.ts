import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  CalendarClock,
  CreditCard,
  Database,
  FileSpreadsheet,
  FileText,
  Filter,
  Globe,
  HardDrive,
  HeartPulse,
  Key,
  LayoutDashboard,
  LayoutPanelTop,
  Link2,
  Megaphone,
  Plug,
  Radar,
  Route,
  ScrollText,
  Server,
  Settings,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
  Webhook,
} from 'lucide-react';

export type DashboardMenuItem = {
  id: string;
  label: string;
  href: string;
  icon?: LucideIcon;
  /** Badge key — when set, sidebar will show a live count badge */
  badgeKey?: 'notifications' | 'jobs' | 'errors';
};

export type DashboardMenuCategory = {
  id: string;
  label: string;
  icon: LucideIcon;
  items: DashboardMenuItem[];
};

/** Accordion: 'multiple' = birden fazla açık kalabilir, 'single' = tek açık */
export const SIDEBAR_ACCORDION_MODE: 'multiple' | 'single' = 'multiple';

export const SIDEBAR_STORAGE_KEYS = {
  collapsed: 'adsphere-sidebar-collapsed',
  openSections: 'adsphere-sidebar-open-sections',
  favorites: 'adsphere-sidebar-favorites',
  recentPages: 'adsphere-sidebar-recent',
} as const;

export const MAX_RECENT_PAGES = 4;
export const MAX_FAVORITES = 8;

/* ──────────────────────────────────────────────
 * 6 Ana Kategori — Enterprise Sidebar
 * ────────────────────────────────────────────── */

export const dashboardMenuCategories: DashboardMenuCategory[] = [
  /* ─── 🏠 Dashboard ─── */
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    items: [
      { id: 'dash-overview', label: 'Genel Bakış', href: '/dashboard', icon: LayoutDashboard },
      { id: 'dash-kpi', label: 'Canlı KPI', href: '/dashboard/kpi', icon: Activity },
      { id: 'dash-today', label: 'Bugünkü Durum', href: '/dashboard/today', icon: CalendarClock },
      { id: 'dash-notifications', label: 'Bildirimler', href: '/dashboard/notifications', icon: Bell, badgeKey: 'notifications' },
      { id: 'dash-guide', label: 'Sistem Rehberi', href: '/dashboard/bilgi', icon: BookOpen },
    ],
  },

  /* ─── 📈 Marketing ─── */
  {
    id: 'marketing',
    label: 'Marketing',
    icon: Megaphone,
    items: [
      { id: 'mkt-google', label: 'Google Ads', href: '/dashboard/campaigns', icon: Megaphone },
      { id: 'mkt-meta', label: 'Meta Ads (FB/IG)', href: '/dashboard/meta-ads', icon: Share2 },
      { id: 'mkt-keywords', label: 'Anahtar Kelimeler', href: '/dashboard/keywords', icon: Key },
      { id: 'mkt-utm', label: 'UTM & Trafik Kaynakları', href: '/dashboard/utm', icon: Link2 },
      { id: 'mkt-device', label: 'Cihaz & Ülke Analizi', href: '/dashboard/device', icon: Smartphone },
      { id: 'mkt-hourly', label: 'Saatlik Performans', href: '/dashboard/hourly', icon: CalendarClock },
      { id: 'mkt-analytics', label: 'Performans Analitiği', href: '/dashboard/analytics', icon: BarChart3 },
      { id: 'mkt-landing', label: 'Landing Sayfaları', href: '/dashboard/landing-pages', icon: LayoutPanelTop },
      { id: 'mkt-funnel', label: 'Dönüşüm Hunisi', href: '/dashboard/funnel', icon: Filter },
      { id: 'mkt-country', label: 'Coğrafi Dağılım', href: '/dashboard/country', icon: Globe },
    ],
  },

  /* ─── 📡 Altyapı İzleme ─── */
  {
    id: 'monitor',
    label: 'Altyapı İzleme',
    icon: Radar,
    items: [
      { id: 'mon-overview', label: 'Ads Monitor', href: '/dashboard/monitor', icon: Radar },
      { id: 'mon-landing', label: 'Landing Sağlığı', href: '/dashboard/monitor/landing-pages', icon: LayoutPanelTop },
      { id: 'mon-checks', label: 'Kontroller', href: '/dashboard/monitor/checks', icon: Activity },
      { id: 'mon-alerts', label: 'Uyarılar', href: '/dashboard/monitor/alerts', icon: AlertTriangle },
      { id: 'mon-tags', label: 'Etiket Sağlığı', href: '/dashboard/monitor/tags', icon: ShieldCheck },
      { id: 'mon-conversions', label: 'Dönüşüm Sağlığı', href: '/dashboard/monitor/conversions', icon: HeartPulse },
    ],
  },

  /* ─── 👥 CRM ─── */
  {
    id: 'crm',
    label: 'CRM',
    icon: Users,
    items: [
      { id: 'crm-journey', label: 'Müşteri Yolculuğu', href: '/dashboard/journey', icon: Route },
      { id: 'crm-matching', label: 'Eşleştirme Merkezi', href: '/dashboard/matching', icon: Link2 },
      { id: 'crm-quotes', label: 'Teklifler', href: '/dashboard/quotes', icon: FileSpreadsheet },
      { id: 'crm-reports', label: 'Raporlar', href: '/dashboard/reports', icon: FileText },
    ],
  },

  /* ─── 💰 Revenue ─── */
  {
    id: 'revenue',
    label: 'Revenue',
    icon: Wallet,
    items: [
      { id: 'rev-month-end', label: 'Ay Sonu Özeti', href: '/dashboard/month-end', icon: CalendarClock },
      { id: 'rev-roas', label: 'Ciro & ROAS', href: '/dashboard/revenue', icon: TrendingUp },
      { id: 'rev-attribution', label: 'Enterprise Attribution', href: '/dashboard/attribution', icon: Route },
      { id: 'rev-payments', label: 'Tahsilatlar', href: '/dashboard/payments', icon: CreditCard },
      { id: 'rev-scheduled', label: 'Zamanlanmış Raporlar', href: '/dashboard/scheduled-reports', icon: CalendarClock },
    ],
  },

  /* ─── 🤖 AI ─── */
  {
    id: 'ai',
    label: 'AI',
    icon: Sparkles,
    items: [
      { id: 'ai-analysis', label: 'AI Analizleri', href: '/dashboard/ai', icon: Sparkles },
      { id: 'ai-chat', label: 'AI Asistan', href: '/dashboard/ai-chat', icon: Bot },
    ],
  },

  /* ─── ⚙️ System ─── */
  {
    id: 'system',
    label: 'System',
    icon: Settings,
    items: [
      { id: 'sys-integrations', label: 'Bağlantılar', href: '/dashboard/integrations', icon: Plug },
      { id: 'sys-sync', label: 'Veri Akışı', href: '/dashboard/sync-history', icon: Activity },
      { id: 'sys-jobs', label: 'İş Kuyruğu', href: '/dashboard/jobs', icon: Server, badgeKey: 'jobs' },
      { id: 'sys-alerts', label: 'Sistem Alarmları', href: '/dashboard/alerts', icon: AlertTriangle },
      { id: 'sys-api-health', label: 'API Sağlığı', href: '/dashboard/api-health', icon: HeartPulse },
      { id: 'sys-quality', label: 'Veri Kalitesi', href: '/dashboard/data-quality', icon: ShieldCheck },
      { id: 'sys-perf', label: 'Sistem Performansı', href: '/dashboard/performance', icon: Activity },
      { id: 'sys-logs', label: 'Loglar', href: '/dashboard/logs', icon: ScrollText },
      { id: 'sys-errors', label: 'Hata Merkezi', href: '/dashboard/errors', icon: AlertTriangle, badgeKey: 'errors' },
      { id: 'sys-security', label: 'Güvenlik', href: '/dashboard/security', icon: ShieldCheck },
      { id: 'sys-audit', label: 'Denetim Kayıtları', href: '/dashboard/audit', icon: ScrollText },
      { id: 'sys-backup', label: 'Yedekleme', href: '/dashboard/backup', icon: HardDrive },
      { id: 'sys-settings', label: 'Ayarlar', href: '/dashboard/settings', icon: Settings },
      { id: 'sys-webhooks', label: 'Webhook', href: '/dashboard/webhooks', icon: Webhook },
      { id: 'sys-whitelabel', label: 'White Label', href: '/dashboard/white-label', icon: Sparkles },
      { id: 'sys-db', label: 'Veritabanı', href: '/dashboard/db-health', icon: Database },
    ],
  },
];

/* ──────────────────────────────────────────────
 * Route → Menu Item mapping
 * ────────────────────────────────────────────── */

export const ROUTE_PRIMARY_MENU_ITEM: Record<string, string> = {};
for (const category of dashboardMenuCategories) {
  for (const item of category.items) {
    ROUTE_PRIMARY_MENU_ITEM[item.href] = item.id;
  }
}

const NESTED_ROUTE_MATCHERS = Object.keys(ROUTE_PRIMARY_MENU_ITEM)
  .filter((route) => route !== '/dashboard')
  .sort((a, b) => b.length - a.length);

export function resolveActiveMenuItemId(pathname: string): string | null {
  if (ROUTE_PRIMARY_MENU_ITEM[pathname]) {
    return ROUTE_PRIMARY_MENU_ITEM[pathname];
  }

  for (const route of NESTED_ROUTE_MATCHERS) {
    if (pathname.startsWith(`${route}/`)) {
      return ROUTE_PRIMARY_MENU_ITEM[route];
    }
  }

  return null;
}

export function isActiveMenuItem(pathname: string, item: DashboardMenuItem): boolean {
  return resolveActiveMenuItemId(pathname) === item.id;
}

export function categoryHasActiveItem(
  pathname: string,
  category: DashboardMenuCategory,
): boolean {
  const activeId = resolveActiveMenuItemId(pathname);
  if (!activeId) return false;
  return category.items.some((item) => item.id === activeId);
}

export function findCategoryForPath(pathname: string): string | null {
  const activeId = resolveActiveMenuItemId(pathname);
  if (!activeId) return null;

  for (const category of dashboardMenuCategories) {
    if (category.items.some((item) => item.id === activeId)) {
      return category.id;
    }
  }

  return null;
}

export function isActivePath(pathname: string, href: string) {
  if (href === '/dashboard') return pathname === '/dashboard';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function getAllMenuItems(): DashboardMenuItem[] {
  return dashboardMenuCategories.flatMap((c) => c.items);
}

export function getAllMenuHrefs(): string[] {
  return getAllMenuItems().map((item) => item.href);
}

/* ──────────────────────────────────────────────
 * Sidebar Search helper
 * ────────────────────────────────────────────── */

export function searchMenuItems(query: string): (DashboardMenuItem & { categoryLabel: string })[] {
  const q = query.toLowerCase().trim();
  if (!q) return [];

  const results: (DashboardMenuItem & { categoryLabel: string })[] = [];
  for (const category of dashboardMenuCategories) {
    for (const item of category.items) {
      if (
        item.label.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        category.label.toLowerCase().includes(q)
      ) {
        results.push({ ...item, categoryLabel: category.label });
      }
    }
  }
  return results;
}

/* ──────────────────────────────────────────────
 * Favorites helpers
 * ────────────────────────────────────────────── */

export function loadFavorites(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SIDEBAR_STORAGE_KEYS.favorites);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export function saveFavorites(favorites: string[]) {
  localStorage.setItem(SIDEBAR_STORAGE_KEYS.favorites, JSON.stringify(favorites.slice(0, MAX_FAVORITES)));
}

export function toggleFavorite(itemId: string): string[] {
  const current = loadFavorites();
  const next = current.includes(itemId)
    ? current.filter((id) => id !== itemId)
    : [...current, itemId].slice(0, MAX_FAVORITES);
  saveFavorites(next);
  return next;
}

export function getFavoriteItems(): DashboardMenuItem[] {
  const ids = loadFavorites();
  const all = getAllMenuItems();
  return ids.map((id) => all.find((item) => item.id === id)).filter(Boolean) as DashboardMenuItem[];
}

/* ──────────────────────────────────────────────
 * Recent Pages helpers
 * ────────────────────────────────────────────── */

export function loadRecentPages(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SIDEBAR_STORAGE_KEYS.recentPages);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export function addRecentPage(href: string) {
  const current = loadRecentPages();
  const next = [href, ...current.filter((h) => h !== href)].slice(0, MAX_RECENT_PAGES);
  localStorage.setItem(SIDEBAR_STORAGE_KEYS.recentPages, JSON.stringify(next));
  return next;
}

export function getRecentMenuItems(): DashboardMenuItem[] {
  const hrefs = loadRecentPages();
  const all = getAllMenuItems();
  return hrefs.map((href) => all.find((item) => item.href === href)).filter(Boolean) as DashboardMenuItem[];
}
