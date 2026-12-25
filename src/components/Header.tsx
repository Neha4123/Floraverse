import { useState } from 'react';
import { User } from 'firebase/auth';
import { LogOut, Menu, Moon, Sun, X } from 'lucide-react';
import { AppRoute } from '../types/flower';
import { FlowerLogo } from './FlowerLogo';

interface HeaderProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  user: User | null;
  isAdmin?: boolean;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: Array<{ id: AppRoute; label: string; adminOnly?: boolean }> = [
  { id: 'home', label: 'Home' },
  { id: 'encyclopedia', label: 'Encyclopedia' },
  { id: 'atlas', label: 'Atlas' },
  { id: 'submit', label: 'Submit' },
  { id: 'admin', label: 'Admin', adminOnly: true },
];

export function Header({
  route,
  onNavigate,
  theme,
  onToggleTheme,
  user,
  isAdmin = false,
  onOpenAuth,
  onSignOut,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleNavItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);

  const handleNav = (id: AppRoute) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#e4dfd6] dark:border-[#28302b] bg-[#faf8f4]/96 dark:bg-[#0f1311]/96">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand mark and wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="inline-flex items-center gap-2 font-serif text-xl sm:text-2xl font-semibold tracking-tight text-[#1a1d1b] dark:text-[#f1efe9] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f4e3d]"
        >
          <FlowerLogo size={24} className="w-[22px] h-[22px] sm:w-6 sm:h-6" />
          <span>Floraverse</span>
        </button>

        {/* Zone 2: Concise single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
          {visibleNavItems.map((item) => {
            const active = route === item.id || (item.id === 'encyclopedia' && route === 'detail');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`text-sm font-medium pb-0.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b ${
                  active
                    ? 'text-[#1f4e3d] dark:text-[#79b89f] border-[#1f4e3d] dark:border-[#79b89f]'
                    : 'text-[#4c534f] dark:text-[#c2c8c3] border-transparent hover:text-[#1a1d1b] dark:hover:text-[#f1efe9] hover:border-[#c9c3b8] dark:hover:border-[#3e4842]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Theme toggle + single auth action */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="w-10 h-10 inline-flex items-center justify-center border border-[#e4dfd6] dark:border-[#28302b] text-[#4c534f] dark:text-[#c2c8c3] hover:text-[#1a1d1b] dark:hover:text-[#f1efe9] hover:bg-white dark:hover:bg-[#1a221d] transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {user ? (
            <div className="hidden sm:flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleNav('profile')}
                className={`text-xs font-medium max-w-[130px] truncate cursor-pointer hover:underline ${
                  route === 'profile'
                    ? 'text-[#1f4e3d] dark:text-[#79b89f]'
                    : 'text-[#4c534f] dark:text-[#c2c8c3]'
                }`}
              >
                {user.displayName || user.email?.split('@')[0]}
              </button>
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Sign out"
                className="h-10 px-3 inline-flex items-center gap-1.5 text-xs font-medium border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9] hover:bg-white dark:hover:bg-[#1a221d] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="hidden sm:inline-flex items-center justify-center h-10 px-5 text-xs font-medium bg-[#1f4e3d] text-white hover:bg-[#183d30] dark:bg-[#79b89f] dark:text-[#0f1311] dark:hover:bg-[#9bc0b0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign in
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="md:hidden w-10 h-10 inline-flex items-center justify-center border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9] cursor-pointer"
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#e4dfd6] dark:border-[#28302b] bg-[#faf8f4] dark:bg-[#0f1311] px-5 py-4 space-y-1">
          {visibleNavItems.map((item) => {
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full text-left px-3 py-3 text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#e8f0ec] dark:bg-[#1c2923] text-[#1f4e3d] dark:text-[#79b89f]'
                    : 'text-[#4c534f] dark:text-[#c2c8c3] hover:bg-[#f2efe9] dark:hover:bg-[#1a221d]'
                }`}
              >
                {item.label}
              </button>
            );
          })}

          <div className="pt-3 mt-2 border-t border-[#e4dfd6] dark:border-[#28302b]">
            {user ? (
              <div className="flex items-center justify-between px-3 py-2">
                <span className="text-sm text-[#4c534f] dark:text-[#c2c8c3] truncate">
                  {user.displayName || user.email}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onSignOut();
                    setMobileOpen(false);
                  }}
                  className="text-sm font-medium text-[#1f4e3d] dark:text-[#79b89f] cursor-pointer"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onOpenAuth();
                  setMobileOpen(false);
                }}
                className="w-full py-3 text-sm font-medium bg-[#1f4e3d] text-white dark:bg-[#79b89f] dark:text-[#0f1311] cursor-pointer"
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
