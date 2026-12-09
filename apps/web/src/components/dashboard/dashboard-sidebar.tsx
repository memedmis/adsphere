'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  ChevronRight,
  Clock,
  LogOut,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Star,
  StarOff,
  Sun,
  X,
} from 'lucide-react';
import { useTheme } from 'next-themes';
import { Button } from '@/components/ui/button';
import { Tooltip } from '@/components/ui/tooltip';
import {
  dashboardMenuCategories,
  categoryHasActiveItem,
  findCategoryForPath,
  isActiveMenuItem,
  searchMenuItems,
  loadFavorites,
  toggleFavorite,
  getFavoriteItems,
  addRecentPage,
  getRecentMenuItems,
  SIDEBAR_ACCORDION_MODE,
  SIDEBAR_STORAGE_KEYS,
  type DashboardMenuCategory,
  type DashboardMenuItem,
} from '@/lib/dashboard-menu';
import { cn } from '@/lib/utils';

/* ──────────────────────────────────────────────
 * Types
 * ────────────────────────────────────────────── */

type DashboardSidebarProps = {
  locale: string;
  onLocaleToggle: () => void;
  onLogout: () => void;
  onCloseMobile?: () => void;
  onCollapsedChange?: (collapsed: boolean) => void;
  userName?: string;
  appTagline: string;
  signOutLabel: string;
  mobileOpen?: boolean;
};

/* ──────────────────────────────────────────────
 * Helpers
 * ────────────────────────────────────────────── */

function userInitials(name?: string): string {
  if (!name?.trim()) return '?';
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function loadOpenSections(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SIDEBAR_STORAGE_KEYS.openSections);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function loadCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEYS.collapsed) === 'true';
  } catch {
    return false;
  }
}

/* ──────────────────────────────────────────────
 * SidebarSearch — Cmd+K in sidebar
 * ────────────────────────────────────────────── */

function SidebarSearch({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const results = useMemo(() => searchMenuItems(query), [query]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (collapsed) {
    return (
      <Tooltip content="Menü Ara (⌘K)" side="right">
        <button
          type="button"
          onClick={() => inputRef.current?.focus()}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-sidebar-muted transition-colors hover:bg-sidebar-foreground/[0.06] hover:text-sidebar-foreground"
        >
          <Search className="h-4 w-4" />
        </button>
      </Tooltip>
    );
  }

  return (
    <div className="relative px-3 pb-1 pt-2">
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sidebar-muted" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => { setFocused(false); setQuery(''); }, 180)}
          placeholder="Ara... ⌘K"
          className="h-8 w-full rounded-lg border border-sidebar-border/60 bg-sidebar-foreground/[0.03] pl-8 pr-3 text-xs text-sidebar-foreground placeholder:text-sidebar-muted/60 outline-none transition-all focus:border-sidebar-accent/40 focus:bg-sidebar-foreground/[0.06] focus:ring-1 focus:ring-sidebar-accent/20"
        />
      </div>

      {focused && query.length >= 1 && (
        <div className="absolute left-2 right-2 top-full z-50 mt-1 max-h-[280px] overflow-y-auto rounded-xl border border-sidebar-border bg-sidebar p-1.5 shadow-2xl">
          {results.length === 0 ? (
            <p className="px-3 py-2.5 text-xs text-sidebar-muted">Sonuç bulunamadı</p>
          ) : (
            results.slice(0, 8).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    router.push(item.href);
                    setQuery('');
                    setFocused(false);
                    onNavigate?.();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-sidebar-muted transition-colors hover:bg-sidebar-accent/10 hover:text-sidebar-foreground"
                >
                  {Icon && <Icon className="h-3.5 w-3.5 shrink-0 opacity-60" />}
                  <span className="truncate">{item.label}</span>
                  <span className="ml-auto truncate text-[10px] font-normal opacity-40">{item.categoryLabel}</span>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

/* ──────────────────────────────────────────────
 * FavoritesSection
 * ────────────────────────────────────────────── */

function FavoritesSection({
  collapsed,
  pathname,
  favorites,
  onToggleFavorite,
  onNavigate,
}: {
  collapsed: boolean;
  pathname: string;
  favorites: string[];
  onToggleFavorite: (id: string) => void;
  onNavigate?: () => void;
}) {
  const items = useMemo(() => getFavoriteItems(), [favorites]);
  if (items.length === 0) return null;

  if (collapsed) return null;

  return (
    <div className="px-2 pb-1">
      <p className="mb-1 flex items-center gap-1.5 px-2 pt-2 text-[10px] font-semibold uppercase tracking-wider text-sidebar-muted/60">
        <Star className="h-3 w-3" />
        Favoriler
      </p>
      <div className="space-y-0.5">
        {items.map((item) => {
          const Icon = item.icon;
          const active = isActiveMenuItem(pathname, item);
          return (
            <div key={item.id} className="group/fav relative">
              <Link
                href={item.href}
                prefetch
                onClick={onNavigate}
                className={cn(
                  'flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition-all duration-150',
                  active
                    ? 'bg-sidebar-accent/10 text-sidebar-accent'
                    : 'text-sidebar-muted hover:bg-sidebar-foreground/[0.04] hover:text-sidebar-foreground',
                )}
              >
                {Icon && <Icon className={cn('h-3.5 w-3.5 shrink-0', active && 'text-sidebar-accent')} />}
                <span className="truncate">{item.label}</span>
              </Link>
              <button
                type="button"
                onClick={() => onToggleFavorite(item.id)}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-sidebar-muted/40 opacity-0 transition-opacity hover:text-sidebar-accent group-hover/fav:opacity-100"
                title="Favorilerden çıkar"
              >
                <StarOff className="h-3 w-3" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────
 * RecentSection
 * ────────────────────────────────────────────── */

function RecentSection({
  collapsed,
  pathname,
  recentHrefs,
  onNavigate,
}: {
  collapsed: boolean;
  pathname: string;
  recentHrefs: string[];
  onNavigate?: () => void;
}) {
  const items = useMemo(() => getRecentMenuItems(), [recentHrefs]);
  if (items.length === 0 || collapsed) return null;

  return (
    <div className="px-2 pb-1">
      <p className="mb-1 flex items-center gap-1.5 px-2 pt-1 text-[10px] font-semibold uppercase tracking-wider text-sidebar-muted/60">
        <Clock className="h-3 w-3" />
        Son Kullanılanlar
      </p>
      <div className="space-y-0.5">
        {items.map((item) => {
          const Icon = item.icon;
          const active = isActiveMenuItem(pathname, item);
          return (
            <Link
              key={item.id}
              href={item.href}
              prefetch
              onClick={onNavigate}
              className={cn(
                'flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition-all duration-150',
                active
                  ? 'bg-sidebar-accent/10 text-sidebar-accent'
                  : 'text-sidebar-muted hover:bg-sidebar-foreground/[0.04] hover:text-sidebar-foreground',
              )}
            >
              {Icon && <Icon className={cn('h-3.5 w-3.5 shrink-0', active && 'text-sidebar-accent')} />}
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────
 * NavSubLink
 * ────────────────────────────────────────────── */

function NavSubLink({
  href,
  label,
  icon: Icon,
  active,
  collapsed,
  isFavorite,
  onNavigate,
  onToggleFavorite,
}: {
  href: string;
  label: string;
  icon?: React.ElementType;
  active: boolean;
  collapsed?: boolean;
  isFavorite?: boolean;
  onNavigate?: () => void;
  onToggleFavorite?: () => void;
}) {
  const link = (
    <div className="group/item relative">
      <Link
        href={href}
        prefetch
        onClick={onNavigate}
        className={cn(
          'flex items-center gap-2.5 rounded-lg py-[7px] text-[13px] font-medium transition-all duration-150',
          collapsed ? 'justify-center px-2' : 'pl-10 pr-8',
          active
            ? 'bg-sidebar-accent/10 text-sidebar-foreground'
            : 'text-sidebar-muted hover:bg-sidebar-foreground/[0.04] hover:text-sidebar-foreground',
        )}
      >
        {Icon && (
          <Icon className={cn('h-3.5 w-3.5 shrink-0', active ? 'text-sidebar-accent' : 'opacity-50')} />
        )}
        {!collapsed && <span className="truncate">{label}</span>}
        {active && !collapsed && (
          <span className="absolute left-3 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-sidebar-accent" />
        )}
      </Link>
      {!collapsed && onToggleFavorite && (
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onToggleFavorite(); }}
          className={cn(
            'absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 transition-all',
            isFavorite
              ? 'text-amber-400 opacity-100'
              : 'text-sidebar-muted/30 opacity-0 hover:text-amber-400 group-hover/item:opacity-100',
          )}
          title={isFavorite ? 'Favorilerden çıkar' : 'Favorilere ekle'}
        >
          <Star className={cn('h-3 w-3', isFavorite && 'fill-current')} />
        </button>
      )}
    </div>
  );

  if (collapsed) {
    return (
      <Tooltip content={label} side="right">
        {link}
      </Tooltip>
    );
  }

  return link;
}

/* ──────────────────────────────────────────────
 * CategoryBadge
 * ────────────────────────────────────────────── */

function CategoryBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="ml-auto flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-sidebar-accent/15 px-1 text-[10px] font-bold tabular-nums text-sidebar-accent">
      {count > 99 ? '99+' : count}
    </span>
  );
}

/* ──────────────────────────────────────────────
 * CollapsedFlyout — for collapsed/mini mode
 * ────────────────────────────────────────────── */

function CollapsedFlyout({
  category,
  pathname,
  onNavigate,
}: {
  category: DashboardMenuCategory;
  pathname: string;
  onNavigate?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const Icon = category.icon;
  const hasActiveChild = categoryHasActiveItem(pathname, category);

  return (
    <div
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <Tooltip content={category.label} side="right" disabled={open}>
        <button
          type="button"
          aria-expanded={open}
          aria-haspopup="true"
          onClick={() => setOpen((v) => !v)}
          className={cn(
            'flex h-10 w-10 items-center justify-center rounded-xl transition-all duration-150',
            hasActiveChild
              ? 'bg-sidebar-accent/10 text-sidebar-accent'
              : 'text-sidebar-muted hover:bg-sidebar-foreground/[0.06] hover:text-sidebar-foreground',
          )}
        >
          <Icon className="h-[18px] w-[18px]" />
        </button>
      </Tooltip>

      {open && (
        <div className="absolute left-full top-0 z-50 ml-2 min-w-[240px] rounded-xl border border-sidebar-border bg-sidebar p-2 shadow-2xl">
          <p className="mb-1.5 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-sidebar-muted/60">
            {category.label}
          </p>
          <div className="max-h-[min(70vh,420px)] space-y-0.5 overflow-y-auto">
            {category.items.map((item) => {
              const ItemIcon = item.icon;
              const active = isActiveMenuItem(pathname, item);
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  prefetch
                  onClick={() => {
                    setOpen(false);
                    onNavigate?.();
                  }}
                  className={cn(
                    'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors',
                    active
                      ? 'bg-sidebar-accent/10 text-sidebar-accent'
                      : 'text-sidebar-muted hover:bg-sidebar-foreground/[0.06] hover:text-sidebar-foreground',
                  )}
                >
                  {ItemIcon && <ItemIcon className={cn('h-3.5 w-3.5 shrink-0', active ? 'text-sidebar-accent' : 'opacity-50')} />}
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/* ──────────────────────────────────────────────
 * ExpandedCategorySection
 * ────────────────────────────────────────────── */

function ExpandedCategorySection({
  category,
  pathname,
  isOpen,
  onToggle,
  favorites,
  onToggleFavorite,
  onNavigate,
}: {
  category: DashboardMenuCategory;
  pathname: string;
  isOpen: boolean;
  onToggle: () => void;
  favorites: string[];
  onToggleFavorite: (id: string) => void;
  onNavigate?: () => void;
}) {
  const Icon = category.icon;
  const hasActiveChild = categoryHasActiveItem(pathname, category);

  return (
    <div>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={onToggle}
        className={cn(
          'flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition-all duration-200',
          'hover:bg-sidebar-foreground/[0.04]',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-accent/30',
          hasActiveChild
            ? 'text-sidebar-foreground'
            : 'text-sidebar-muted hover:text-sidebar-foreground',
        )}
      >
        <Icon
          className={cn(
            'h-[18px] w-[18px] shrink-0 transition-colors',
            hasActiveChild ? 'text-sidebar-accent' : 'opacity-50',
          )}
        />
        <span className="truncate">{category.label}</span>
        <ChevronRight
          className={cn(
            'ml-auto h-3.5 w-3.5 shrink-0 opacity-40 transition-transform duration-200',
            isOpen && 'rotate-90',
          )}
        />
      </button>

      <div
        className={cn(
          'grid transition-all duration-200 ease-in-out',
          isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
        )}
      >
        <div className="overflow-hidden">
          <div className="space-y-0.5 pb-1 pt-0.5">
            {category.items.map((item) => (
              <NavSubLink
                key={item.id}
                href={item.href}
                label={item.label}
                icon={item.icon}
                active={isActiveMenuItem(pathname, item)}
                isFavorite={favorites.includes(item.id)}
                onNavigate={onNavigate}
                onToggleFavorite={() => onToggleFavorite(item.id)}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────
 * SidebarFooter
 * ────────────────────────────────────────────── */

function SidebarFooter({
  collapsed,
  hydrated,
  userName,
  locale,
  signOutLabel,
  theme,
  onLocaleToggle,
  onLogout,
  onToggleTheme,
  onToggleCollapsed,
}: {
  collapsed: boolean;
  hydrated: boolean;
  userName?: string;
  locale: string;
  signOutLabel: string;
  theme?: string;
  onLocaleToggle: () => void;
  onLogout: () => void;
  onToggleTheme: () => void;
  onToggleCollapsed: () => void;
}) {
  const initials = userInitials(userName);
  const displayName = hydrated && userName ? userName : 'Kullanıcı';

  const iconBtnClass =
    'h-8 w-8 shrink-0 rounded-lg text-sidebar-muted hover:bg-sidebar-foreground/[0.06] hover:text-sidebar-foreground transition-colors';

  if (collapsed) {
    return (
      <div className="shrink-0 border-t border-sidebar-border/60 p-2">
        <div className="flex flex-col items-center gap-1.5">
          <Tooltip content={displayName} side="right">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-sidebar-accent/20 to-sidebar-accent/5 text-[11px] font-bold text-sidebar-accent">
              {initials}
            </div>
          </Tooltip>
          <Tooltip content="Dili değiştir" side="right">
            <Button variant="ghost" size="icon" className={iconBtnClass} onClick={onLocaleToggle}>
              <span className="text-[10px] font-bold">{locale.toUpperCase()}</span>
            </Button>
          </Tooltip>
          <Tooltip content={theme === 'dark' ? 'Açık tema' : 'Koyu tema'} side="right">
            <Button variant="ghost" size="icon" className={cn(iconBtnClass, 'relative')} onClick={onToggleTheme}>
              <Sun className="h-3.5 w-3.5 rotate-0 scale-100 dark:-rotate-90 dark:scale-0" />
              <Moon className="absolute h-3.5 w-3.5 rotate-90 scale-0 dark:rotate-0 dark:scale-100" />
            </Button>
          </Tooltip>
          <Tooltip content={signOutLabel} side="right">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0 rounded-lg text-sidebar-muted hover:bg-destructive/10 hover:text-destructive transition-colors"
              onClick={onLogout}
            >
              <LogOut className="h-3.5 w-3.5" />
            </Button>
          </Tooltip>
          <div className="my-0.5 h-px w-5 bg-sidebar-border/40" />
          <Tooltip content="Sidebar genişlet" side="right">
            <Button
              variant="ghost"
              size="icon"
              className={cn(iconBtnClass, 'hidden lg:inline-flex')}
              onClick={onToggleCollapsed}
              aria-label="Sidebar genişlet"
            >
              <PanelLeftOpen className="h-3.5 w-3.5" />
            </Button>
          </Tooltip>
        </div>
      </div>
    );
  }

  return (
    <div className="shrink-0 border-t border-sidebar-border/60 p-3">
      <div className="rounded-xl border border-sidebar-border/50 bg-sidebar-foreground/[0.02] p-2.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-sidebar-accent/20 to-sidebar-accent/5 text-[11px] font-bold text-sidebar-accent">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium leading-tight text-sidebar-foreground">{displayName}</p>
            <p className="text-[10px] text-sidebar-muted/60">Hesap</p>
          </div>
        </div>

        <div className="mt-2 flex items-center gap-1">
          <Tooltip content="Dili değiştir" side="top">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 rounded-lg px-2 text-[10px] font-bold text-sidebar-muted hover:bg-sidebar-foreground/[0.06] hover:text-sidebar-foreground"
              onClick={onLocaleToggle}
            >
              {locale.toUpperCase()}
            </Button>
          </Tooltip>
          <Tooltip content={theme === 'dark' ? 'Açık tema' : 'Koyu tema'} side="top">
            <Button variant="ghost" size="icon" className={cn(iconBtnClass, 'h-7 w-7 relative')} onClick={onToggleTheme}>
              <Sun className="h-3.5 w-3.5 rotate-0 scale-100 dark:-rotate-90 dark:scale-0" />
              <Moon className="absolute h-3.5 w-3.5 rotate-90 scale-0 dark:rotate-0 dark:scale-100" />
            </Button>
          </Tooltip>
          <Tooltip content="Sidebar daralt" side="top">
            <Button
              variant="ghost"
              size="icon"
              className={cn(iconBtnClass, 'h-7 w-7 ml-auto hidden lg:inline-flex')}
              onClick={onToggleCollapsed}
              aria-label="Sidebar daralt"
            >
              <PanelLeftClose className="h-3.5 w-3.5" />
            </Button>
          </Tooltip>
        </div>

        <Button
          variant="ghost"
          size="sm"
          className="mt-2 h-7 w-full justify-center gap-1.5 rounded-lg border border-destructive/20 bg-destructive/5 text-[11px] font-medium text-destructive hover:bg-destructive hover:text-destructive-foreground"
          onClick={onLogout}
        >
          <LogOut className="h-3 w-3" />
          <span className="truncate">{signOutLabel}</span>
        </Button>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────
 * DashboardSidebar — Main Component
 * ────────────────────────────────────────────── */

export function DashboardSidebar({
  locale,
  onLocaleToggle,
  onLogout,
  onCloseMobile,
  onCollapsedChange,
  userName,
  appTagline,
  signOutLabel,
  mobileOpen = false,
}: DashboardSidebarProps) {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [openSections, setOpenSections] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [recentHrefs, setRecentHrefs] = useState<string[]>([]);

  const activeCategoryId = useMemo(() => findCategoryForPath(pathname), [pathname]);

  // Hydrate state from localStorage
  useEffect(() => {
    setCollapsed(loadCollapsed());
    const stored = loadOpenSections();
    const activeId = findCategoryForPath(window.location.pathname);
    if (activeId && !stored.includes(activeId)) {
      stored.push(activeId);
    }
    setOpenSections(stored.length ? stored : activeId ? [activeId] : []);
    setFavorites(loadFavorites());
    setHydrated(true);
  }, []);

  // Notify parent about collapsed state
  useEffect(() => {
    if (!hydrated) return;
    onCollapsedChange?.(collapsed);
  }, [collapsed, hydrated, onCollapsedChange]);

  // Auto-open active category
  useEffect(() => {
    if (!activeCategoryId) return;
    setOpenSections((prev) =>
      prev.includes(activeCategoryId) ? prev : [...prev, activeCategoryId],
    );
  }, [activeCategoryId]);

  // Track recent pages
  useEffect(() => {
    if (!hydrated) return;
    const newRecent = addRecentPage(pathname);
    setRecentHrefs(newRecent);
  }, [pathname, hydrated]);

  // Persist collapsed state
  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(SIDEBAR_STORAGE_KEYS.collapsed, String(collapsed));
  }, [collapsed, hydrated]);

  // Persist open sections
  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(SIDEBAR_STORAGE_KEYS.openSections, JSON.stringify(openSections));
  }, [openSections, hydrated]);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((v) => !v);
  }, []);

  const handleToggleSection = useCallback(
    (id: string) => {
      setOpenSections((prev) => {
        if (SIDEBAR_ACCORDION_MODE === 'single') {
          return prev.includes(id) ? [] : [id];
        }
        return prev.includes(id)
          ? prev.filter((s) => s !== id)
          : [...prev, id];
      });
    },
    [],
  );

  const handleToggleFavorite = useCallback((itemId: string) => {
    const next = toggleFavorite(itemId);
    setFavorites(next);
  }, []);

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-50 flex flex-col overflow-hidden border-r border-sidebar-border/60 bg-sidebar text-sidebar-foreground transition-[width,transform] duration-200 ease-in-out lg:translate-x-0',
        collapsed ? 'w-[68px]' : 'w-[260px]',
        mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
      )}
    >
      {/* Mobile close */}
      {onCloseMobile && (
        <Button
          variant="ghost"
          size="icon"
          className="absolute right-2 top-3 z-10 lg:hidden"
          onClick={onCloseMobile}
        >
          <X className="h-4 w-4" />
        </Button>
      )}

      {/* ── Logo ── */}
      <div
        className={cn(
          'flex h-14 shrink-0 items-center border-b border-sidebar-border/60',
          collapsed ? 'justify-center px-2' : 'gap-3 px-4',
        )}
      >
        <Link
          href="/dashboard"
          prefetch
          className={cn('flex items-center font-semibold', collapsed ? 'justify-center' : 'gap-2.5')}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-sidebar-accent to-sidebar-accent/70 text-white shadow-sm shadow-sidebar-accent/20">
            <BarChart3 className="h-4 w-4" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <span className="block text-[14px] font-bold leading-none tracking-tight">AdSphere</span>
              <span className="block truncate text-[10px] font-normal text-sidebar-muted/60">{appTagline}</span>
            </div>
          )}
        </Link>
      </div>

      {/* ── Search ── */}
      <SidebarSearch collapsed={collapsed} onNavigate={onCloseMobile} />

      {/* ── Nav ── */}
      <nav className="flex-1 overflow-y-auto overflow-x-hidden scrollbar-thin">
        {/* Favorites */}
        <FavoritesSection
          collapsed={collapsed}
          pathname={pathname}
          favorites={favorites}
          onToggleFavorite={handleToggleFavorite}
          onNavigate={onCloseMobile}
        />

        {/* Recent */}
        <RecentSection
          collapsed={collapsed}
          pathname={pathname}
          recentHrefs={recentHrefs}
          onNavigate={onCloseMobile}
        />

        {/* Separator if favorites or recent exist */}
        {!collapsed && (getFavoriteItems().length > 0 || getRecentMenuItems().length > 0) && (
          <div className="mx-4 my-1.5 h-px bg-sidebar-border/40" />
        )}

        {/* Categories */}
        <div className={cn('space-y-0.5', collapsed ? 'flex flex-col items-center gap-1 px-2 py-2' : 'px-2 py-1')}>
          {collapsed
            ? dashboardMenuCategories.map((category) => (
                <CollapsedFlyout
                  key={category.id}
                  category={category}
                  pathname={pathname}
                  onNavigate={onCloseMobile}
                />
              ))
            : dashboardMenuCategories.map((category) => (
                <ExpandedCategorySection
                  key={category.id}
                  category={category}
                  pathname={pathname}
                  isOpen={openSections.includes(category.id)}
                  onToggle={() => handleToggleSection(category.id)}
                  favorites={favorites}
                  onToggleFavorite={handleToggleFavorite}
                  onNavigate={onCloseMobile}
                />
              ))}
        </div>
      </nav>

      {/* ── Footer ── */}
      <SidebarFooter
        collapsed={collapsed}
        hydrated={hydrated}
        userName={userName}
        locale={locale}
        signOutLabel={signOutLabel}
        theme={theme}
        onLocaleToggle={onLocaleToggle}
        onLogout={onLogout}
        onToggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        onToggleCollapsed={toggleCollapsed}
      />
    </aside>
  );
}

export function getSidebarWidth(collapsed: boolean) {
  return collapsed ? 'lg:pl-[68px]' : 'lg:pl-[260px]';
}
