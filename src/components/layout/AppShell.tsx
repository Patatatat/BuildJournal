import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  CheckSquare,
  FolderKanban,
  HardDrive,
  History,
  LayoutDashboard,
  Menu,
  Monitor,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { CommandPalette } from '../search/CommandPalette';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/projects', label: 'My Projects', icon: FolderKanban },
  { to: '/journal', label: 'Journal', icon: BookOpen },
  { to: '/timeline', label: 'Timeline', icon: History },
  { to: '/tasks', label: 'Tasks', icon: CheckSquare },
  { to: '/knowledge-base', label: 'Knowledge Base', icon: Search },
  { to: '/ai', label: 'AI Assistant', icon: Sparkles },
  { to: '/settings', label: 'Settings', icon: Settings },
];

function BrandLogo({ collapsed }: { collapsed: boolean }) {
  return (
    <div className="flex items-center gap-2.5 px-1">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 border border-indigo-500/30">
        <svg viewBox="0 0 32 32" className="h-5 w-5" aria-hidden="true">
          <path
            d="M8 8h8a4 4 0 0 1 0 8H8V8zm0 8h9a4 4 0 0 1 0 8H8v-8z"
            fill="none"
            stroke="#818cf8"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <circle cx="23.5" cy="9.5" r="2.2" fill="#22d3ee" />
        </svg>
      </div>
      {!collapsed && (
        <div className="flex flex-col leading-none min-w-0">
          <span className="text-sm font-bold tracking-tight text-primary">BuildJournal</span>
          <span className="text-[10px] font-mono text-muted mt-0.5">dev log &amp; kb</span>
        </div>
      )}
    </div>
  );
}

function getPageTitle(pathname: string): string {
  if (pathname === '/') return 'Dashboard';
  if (pathname.startsWith('/projects')) return 'My Projects';
  if (pathname === '/journal/new') return 'New Journal Entry';
  if (pathname.startsWith('/journal')) return 'Development Journal';
  if (pathname.startsWith('/timeline')) return 'Timeline';
  if (pathname.startsWith('/tasks')) return 'Tasks & Milestones';
  if (pathname.startsWith('/knowledge-base')) return 'Knowledge Base';
  if (pathname.startsWith('/ai')) return 'AI Assistant';
  if (pathname.startsWith('/settings')) return 'Settings';
  return 'BuildJournal';
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { theme, setTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const cycleTheme = () => {
    const next = theme === 'dark' ? 'light' : theme === 'light' ? 'system' : 'dark';
    setTheme(next);
  };

  const ThemeIcon = theme === 'light' ? Sun : theme === 'system' ? Monitor : Moon;

  const sidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center justify-between px-3 border-b border-subtle shrink-0">
        <NavLink to="/" className="min-w-0 focus:outline-none">
          <BrandLogo collapsed={!isMobile && collapsed} />
        </NavLink>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-muted hover:text-primary hover:bg-surface-hover cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded-lg p-1.5 text-muted hover:text-primary hover:bg-surface-hover cursor-pointer hidden lg:inline-flex"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5" aria-label="Primary">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            title={!isMobile && collapsed ? label : undefined}
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-indigo-600/15 text-indigo-300 light:text-indigo-700 light:bg-indigo-50 border border-indigo-500/25'
                  : 'text-secondary hover:text-primary hover:bg-surface-hover border border-transparent'
              } ${!isMobile && collapsed ? 'justify-center px-0' : ''}`
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            {(isMobile || !collapsed) && <span className="truncate">{label}</span>}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-subtle p-3 shrink-0">
        {isMobile || !collapsed ? (
          <div className="rounded-xl bg-surface-elevated border border-subtle px-3 py-2.5">
            <div className="flex items-center gap-2 text-xs font-medium text-primary">
              <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
              <HardDrive className="h-3.5 w-3.5 text-muted" />
              100% Local-First
            </div>
            <p className="mt-1 text-[11px] text-muted leading-snug">
              Stored in browser IndexedDB. Zero paid services or uploads.
            </p>
          </div>
        ) : (
          <div
            className="flex justify-center"
            title="100% Local-First · Stored in IndexedDB"
          >
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-full overflow-hidden bg-canvas text-primary">
      {/* Desktop sidebar */}
      <aside
        className={`hidden lg:flex flex-col border-r border-subtle bg-surface shrink-0 transition-[width] duration-200 ${
          collapsed ? 'w-16' : 'w-60'
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile sidebar drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-[82vw] bg-surface border-r border-subtle h-full z-10 shadow-2xl">
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <header className="flex h-14 items-center justify-between gap-3 px-4 lg:px-6 border-b border-subtle bg-surface/85 backdrop-blur-md shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-lg p-1.5 text-secondary hover:text-primary hover:bg-surface-hover cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-sm font-semibold text-primary truncate">
              {getPageTitle(location.pathname)}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2 rounded-lg border border-subtle bg-surface-elevated hover:bg-surface-hover px-2.5 py-1.5 text-xs text-secondary transition-colors cursor-pointer sm:w-56 md:w-64"
              aria-label="Search workspace"
            >
              <Search className="h-3.5 w-3.5 text-muted shrink-0" />
              <span className="hidden sm:inline flex-1 text-left truncate">Search BuildJournal…</span>
              <kbd className="hidden sm:inline-flex items-center rounded border border-subtle bg-surface px-1.5 py-0.5 text-[10px] font-mono text-muted">
                Ctrl K
              </kbd>
            </button>

            <button
              type="button"
              onClick={cycleTheme}
              title={`Theme: ${theme} (click to switch)`}
              aria-label={`Switch theme (currently ${theme})`}
              className="rounded-lg border border-subtle bg-surface-elevated hover:bg-surface-hover p-2 text-secondary hover:text-primary transition-colors cursor-pointer"
            >
              <ThemeIcon className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => navigate('/journal/new')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 border border-indigo-500/50 px-3 py-1.5 text-xs font-medium text-white shadow-sm transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New Entry</span>
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-4 py-5 lg:px-6 lg:py-6">
          <div className="mx-auto max-w-7xl animate-fade-in">{children}</div>
        </main>
      </div>

      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
