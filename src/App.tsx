import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { AppRoute, FlowerSubmission, SubmissionStatus } from './types/flower';
import type { BotanicalSpecies } from './types/botanical';
import {
  auth,
  checkIsAdmin,
  fetchMyUserProfile,
  fetchSubmissions,
  fetchUserFavorites,
  moderateSubmissionInDb,
  refreshUserSession,
  resendVerificationEmail,
  signOutAccount,
  testConnection,
  toggleFavoriteInDb,
} from './lib/firebase';
import { trackAnalyticsEvent } from './lib/botanicalApi';
import { canAccessAdminPanel, validateModerationDecision } from './utils/validation';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { MouseGlow } from './components/MouseGlow';
import { HomeView } from './components/HomeView';
import { EncyclopediaView } from './components/EncyclopediaView';
import { WorldAtlasView } from './components/WorldAtlasView';
import { FlowerDetailView } from './components/FlowerDetailView';
import { SubmitFlowerView } from './components/SubmitFlowerView';
import { ProfileView } from './components/ProfileView';
import { AccessDeniedView } from './components/AccessDeniedView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { LegalPagesView } from './components/LegalPagesView';
import { AuthModal } from './components/AuthModal';

const THEME_STORAGE_KEY = 'floraverse-theme';

interface ParsedRoute {
  route: AppRoute;
  speciesId?: string;
}

function parsePathname(pathname: string): ParsedRoute {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (clean === '/') return { route: 'home' };
  if (clean === '/admin' || clean.startsWith('/admin/')) return { route: 'admin' };
  if (clean === '/profile') return { route: 'profile' };
  if (clean === '/login') return { route: 'login' };
  if (clean === '/submit') return { route: 'submit' };
  if (clean === '/atlas') return { route: 'atlas' };
  if (clean === '/encyclopedia') return { route: 'encyclopedia' };
  if (clean === '/privacy') return { route: 'privacy' };
  if (clean === '/terms') return { route: 'terms' };
  if (clean === '/contact') return { route: 'contact' };
  if (clean.startsWith('/species/')) {
    const rawSlug = clean.slice('/species/'.length);
    try {
      const decoded = decodeURIComponent(rawSlug).trim();
      if (/^[a-z0-9][a-z0-9-_]{0,120}$/i.test(decoded)) {
        return { route: 'detail', speciesId: decoded };
      }
    } catch {
      return { route: 'not-found' };
    }
  }
  return { route: 'not-found' };
}

function pathnameForRoute(route: AppRoute, speciesId?: string): string {
  switch (route) {
    case 'admin':
      return '/admin';
    case 'profile':
      return '/profile';
    case 'login':
      return '/login';
    case 'submit':
      return '/submit';
    case 'atlas':
      return '/atlas';
    case 'encyclopedia':
      return '/encyclopedia';
    case 'privacy':
      return '/privacy';
    case 'terms':
      return '/terms';
    case 'contact':
      return '/contact';
    case 'detail':
      return `/species/${encodeURIComponent(speciesId || 'nelumbo-nucifera')}`;
    case 'home':
    default:
      return '/';
  }
}

function formatSpeciesSlugTitle(slug: string): string {
  return slug
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore storage errors
    }
    return 'light';
  });

  const initialParsed = useMemo(() => parsePathname(window.location.pathname), []);
  const [route, setRoute] = useState<AppRoute>(initialParsed.route);
  const previousRouteRef = useRef<AppRoute>('home');
  const [atlasContinent, setAtlasContinent] = useState<string>('All');
  const [encyclopediaContinent, setEncyclopediaContinent] = useState<string>('All');
  const [selectedSpeciesId, setSelectedSpeciesId] = useState<string>(
    initialParsed.speciesId || 'nelumbo-nucifera'
  );
  const [selectedSpeciesCache, setSelectedSpeciesCache] = useState<BotanicalSpecies | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [accountStatus, setAccountStatus] = useState<'active' | 'suspended'>('active');
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [submissions, setSubmissions] = useState<FlowerSubmission[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [toast, setToast] = useState<string>('');

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((curr) => (curr === msg ? '' : curr)), 3600);
  };

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Sync browser back/forward history with route state
  useEffect(() => {
    const onPop = () => {
      const parsed = parsePathname(window.location.pathname);
      setRoute(parsed.route);
      if (parsed.route === 'detail' && parsed.speciesId) {
        setSelectedSpeciesId(parsed.speciesId);
        setSelectedSpeciesCache((curr) => (curr?.id === parsed.speciesId ? curr : null));
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Keep document.title synchronized with the active route
  useEffect(() => {
    let title = 'Floraverse — Global Botanical Discovery Atlas';
    switch (route) {
      case 'encyclopedia':
        title = 'Encyclopedia — Floraverse';
        break;
      case 'atlas':
        title = 'World Atlas — Floraverse';
        break;
      case 'detail': {
        const speciesName =
          selectedSpeciesCache && selectedSpeciesCache.id === selectedSpeciesId
            ? selectedSpeciesCache.commonName || selectedSpeciesCache.scientificName
            : formatSpeciesSlugTitle(selectedSpeciesId);
        title = `${speciesName} — Floraverse`;
        break;
      }
      case 'submit':
        title = 'Submit a Sighting — Floraverse';
        break;
      case 'profile':
        title = 'Your Profile — Floraverse';
        break;
      case 'login':
        title = 'Sign in — Floraverse';
        break;
      case 'admin':
        title = 'Admin Console — Floraverse';
        break;
      case 'privacy':
        title = 'Privacy Policy — Floraverse';
        break;
      case 'terms':
        title = 'Terms of Service — Floraverse';
        break;
      case 'contact':
        title = 'Contact & Attribution — Floraverse';
        break;
      case 'not-found':
        title = 'Page not found — Floraverse';
        break;
      case 'home':
      default:
        title = 'Floraverse — Global Botanical Discovery Atlas';
    }
    document.title = title;

    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;

    let ogUrl = document.querySelector('meta[property="og:url"]') as HTMLMetaElement | null;
    if (!ogUrl) {
      ogUrl = document.createElement('meta');
      ogUrl.setAttribute('property', 'og:url');
      document.head.appendChild(ogUrl);
    }
    ogUrl.content = canonicalUrl;
  }, [route, selectedSpeciesCache, selectedSpeciesId]);

  const loadUserScopedData = async (nextUser: User, adminFlag: boolean) => {
    try {
      const [profile, savedIds, fetchedSubs] = await Promise.all([
        fetchMyUserProfile(nextUser),
        fetchUserFavorites(nextUser.uid),
        fetchSubmissions(nextUser, adminFlag),
      ]);
      setAccountStatus(profile?.status === 'suspended' ? 'suspended' : 'active');
      setFavorites(savedIds);
      setSubmissions(fetchedSubs);
    } catch {
      setSubmissions([]);
    }
  };

  useEffect(() => {
    testConnection();

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        const adminFlag = await checkIsAdmin(nextUser);
        setIsAdmin(adminFlag);
        await loadUserScopedData(nextUser, adminFlag);
      } else {
        setIsAdmin(false);
        setAccountStatus('active');
        setFavorites([]);
        setSubmissions([]);
      }
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, []);

  const mySubmissions = useMemo(() => {
    if (!user) return [];
    return submissions.filter((s) => s.submittedBy === user.uid);
  }, [submissions, user]);

  const navigate = (nextRoute: AppRoute, pushHistory = true, targetSpeciesId?: string) => {
    if (route !== 'login' && route !== 'admin' && route !== 'not-found') {
      previousRouteRef.current = route;
    }
    setRoute(nextRoute);
    if (pushHistory && nextRoute !== 'not-found') {
      const targetPath = pathnameForRoute(nextRoute, targetSpeciesId ?? selectedSpeciesId);
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectSpecies = (species: BotanicalSpecies) => {
    setSelectedSpeciesId(species.id);
    setSelectedSpeciesCache(species);
    navigate('detail', true, species.id);
  };

  const handleSelectSpeciesById = (id: string) => {
    setSelectedSpeciesId(id);
    setSelectedSpeciesCache(null);
    navigate('detail', true, id);
  };

  const handleSelectContinent = (continent: string) => {
    setAtlasContinent(continent);
    setEncyclopediaContinent(continent);
    navigate('atlas');
  };

  // Saving favorites requires authentication
  const handleToggleFavorite = async (speciesId: string) => {
    if (!user) {
      showToast('Please sign in to save favorite flowers.');
      setAuthModalOpen(true);
      return;
    }
    if (!user.emailVerified) {
      showToast('Please verify your email address before saving favorites.');
      navigate('profile');
      return;
    }
    if (accountStatus === 'suspended') {
      showToast('Your account is currently suspended.');
      return;
    }

    const currentlySaved = favorites.includes(speciesId);
    const next = currentlySaved
      ? favorites.filter((id) => id !== speciesId)
      : [...favorites, speciesId];
    setFavorites(next);

    try {
      await toggleFavoriteInDb(user.uid, speciesId, currentlySaved);
      if (!currentlySaved) {
        trackAnalyticsEvent({ eventType: 'favorite', label: speciesId });
      }
      showToast(currentlySaved ? 'Removed from saved collection' : 'Saved to your collection');
    } catch {
      setFavorites(favorites);
      showToast('Could not update saved specimen right now.');
    }
  };

  const handleSubmissionCreated = (sub: FlowerSubmission) => {
    setSubmissions((prev) => [sub, ...prev.filter((item) => !item.isLocalDemo)]);
    showToast('Sighting submitted for curator review.');
  };

  const handleModerate = async (
    submissionId: string,
    nextStatus: SubmissionStatus,
    notes: string
  ) => {
    const target = submissions.find((s) => s.id === submissionId);
    if (!target || !user || !isAdmin) return;
    const trimmedNotes = notes.trim();
    const check = validateModerationDecision({
      currentStatus: target.status,
      nextStatus,
      notes: trimmedNotes,
      isAdmin,
    });
    if (!check.valid) {
      throw new Error(check.error || 'Invalid moderation decision.');
    }

    if (!target.isLocalDemo) {
      await moderateSubmissionInDb(
        submissionId,
        nextStatus,
        trimmedNotes,
        user.uid,
        user.email || undefined
      );
    }

    setSubmissions((prev) =>
      prev.map((item) =>
        item.id === submissionId
          ? {
              ...item,
              status: nextStatus,
              reviewNotes: trimmedNotes,
              reviewedBy: user.uid,
              updatedAt: new Date().toISOString(),
            }
          : item
      )
    );
    showToast(`Submission marked as ${nextStatus.replace('_', ' ')}.`);
  };

  const handleAuthSuccess = async (authedUser: User, isNewRegistration = false) => {
    const adminFlag = await checkIsAdmin(authedUser);
    setUser(authedUser);
    setIsAdmin(adminFlag);
    await loadUserScopedData(authedUser, adminFlag);

    if (isNewRegistration) {
      showToast('Account created. Check your email to verify your address.');
      navigate('profile');
      return;
    }

    if (adminFlag) {
      showToast('Signed in as verified administrator.');
      navigate('admin');
      return;
    }

    showToast('Signed in to Floraverse.');
    const returnTo = previousRouteRef.current;
    if (route === 'login' || route === 'admin') {
      navigate(returnTo === 'admin' ? 'home' : returnTo);
    }
  };

  const handleSignOut = async () => {
    await signOutAccount();
    setIsAdmin(false);
    setFavorites([]);
    showToast('Signed out of Floraverse.');
    if (route === 'admin' || route === 'profile') {
      navigate('home');
    }
  };

  const adminAccess = canAccessAdminPanel({
    signedIn: Boolean(user),
    emailVerified: Boolean(user?.emailVerified),
    isAdmin,
    accountStatus,
  });

  return (
    <ErrorBoundary>
      <div
        className="relative isolate min-h-screen flex flex-col bg-[#faf8f4] dark:bg-[#0f1311] text-[#1a1d1b] dark:text-[#f1efe9] transition-colors duration-200"
        data-theme={theme}
        data-auth-ready={authReady ? 'true' : 'false'}
      >
        <MouseGlow theme={theme} />

        <Header
          route={route}
          onNavigate={(r) => navigate(r)}
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
          user={user}
          isAdmin={adminAccess.allowed}
          onOpenAuth={() => setAuthModalOpen(true)}
          onSignOut={handleSignOut}
        />

        <main className="relative z-10 flex-1">
          {route === 'home' && (
            <HomeView
              theme={theme}
              onNavigate={(r) => navigate(r)}
              onSelectSpecies={handleSelectSpecies}
              onSelectContinent={handleSelectContinent}
            />
          )}

          {route === 'encyclopedia' && (
            <EncyclopediaView
              initialContinent={encyclopediaContinent}
              onSelectSpecies={handleSelectSpecies}
              favorites={favorites}
              onToggleFavorite={handleToggleFavorite}
            />
          )}

          {route === 'atlas' && (
            <WorldAtlasView
              initialContinent={atlasContinent}
              onSelectSpecies={handleSelectSpecies}
            />
          )}

          {route === 'detail' && (
            <FlowerDetailView
              speciesId={selectedSpeciesId}
              initialSpecies={selectedSpeciesCache}
              theme={theme}
              isSaved={favorites.includes(selectedSpeciesId)}
              onToggleFavorite={handleToggleFavorite}
              onBack={() => navigate('encyclopedia')}
              onSelectSpecies={handleSelectSpecies}
            />
          )}

          {route === 'submit' && (
            <SubmitFlowerView
              user={user}
              theme={theme}
              onOpenAuth={() => setAuthModalOpen(true)}
              onSubmissionCreated={handleSubmissionCreated}
              mySubmissions={mySubmissions}
              onNavigateProfile={() => navigate('profile')}
            />
          )}

          {route === 'login' && (
            <AuthModal
              open
              inlinePage
              onClose={() => navigate('home')}
              onSuccess={(u, isNew) => void handleAuthSuccess(u, isNew)}
            />
          )}

          {route === 'profile' && (
            <ProfileView
              user={user}
              theme={theme}
              isAdmin={adminAccess.allowed}
              favorites={favorites}
              mySubmissions={mySubmissions}
              onOpenAuth={() => setAuthModalOpen(true)}
              onToggleFavorite={handleToggleFavorite}
              onSelectSpeciesId={handleSelectSpeciesById}
              onSubmissionMutated={() => user && void loadUserScopedData(user, isAdmin)}
              onUserRefreshed={async (fresh) => {
                setUser(fresh);
                const adminFlag = await checkIsAdmin(fresh);
                setIsAdmin(adminFlag);
              }}
              onNavigateAdmin={() => navigate('admin')}
            />
          )}

          {route === 'admin' &&
            (adminAccess.allowed && user ? (
              <AdminDashboardView
                user={user}
                isAdmin={adminAccess.allowed}
                submissions={submissions}
                onModerate={handleModerate}
                onOpenAuth={() => setAuthModalOpen(true)}
                onRefreshSubmissions={() => void loadUserScopedData(user, adminAccess.allowed)}
              />
            ) : (
              <AccessDeniedView
                reason={adminAccess.reason || 'forbidden'}
                userEmail={user?.email}
                onOpenAuth={() => setAuthModalOpen(true)}
                onGoHome={() => navigate('home')}
                onResendVerification={
                  user
                    ? async () => {
                        await resendVerificationEmail(user);
                        showToast('Verification link sent to your inbox.');
                      }
                    : undefined
                }
                onRefreshSession={
                  user
                    ? async () => {
                        const fresh = await refreshUserSession(user);
                        setUser(fresh);
                        const adminFlag = await checkIsAdmin(fresh);
                        setIsAdmin(adminFlag);
                        if (adminFlag && fresh.emailVerified) {
                          await loadUserScopedData(fresh, true);
                          showToast('Verified administrator session active.');
                        } else {
                          showToast('Email verification not confirmed yet.');
                        }
                      }
                    : undefined
                }
              />
            ))}

          {(route === 'privacy' || route === 'terms' || route === 'contact') && (
            <LegalPagesView page={route} onNavigate={(r) => navigate(r)} />
          )}

          {route === 'not-found' && (
            <section className="max-w-[1280px] mx-auto px-5 sm:px-8 py-24 text-center space-y-6">
              <p className="text-xs uppercase tracking-[0.2em] text-[#68706b] dark:text-[#939d97]">
                404 · Page not found
              </p>
              <h1 className="font-serif text-4xl sm:text-5xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
                This specimen isn&apos;t in our atlas
              </h1>
              <p className="max-w-md mx-auto text-sm text-[#68706b] dark:text-[#939d97] leading-relaxed">
                The page you requested may have moved or does not exist. Return to the homepage or browse the global flower encyclopedia.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigate('home')}
                  className="px-5 py-2.5 text-sm font-medium bg-[#1f4e3d] text-white hover:bg-[#183d30] dark:bg-[#79b89f] dark:text-[#0f1311] dark:hover:bg-[#9bc0b0] transition-colors cursor-pointer"
                >
                  Return home
                </button>
                <button
                  type="button"
                  onClick={() => navigate('encyclopedia')}
                  className="px-5 py-2.5 text-sm font-medium border border-[#1a1d1b] dark:border-[#c2c8c3] text-[#1a1d1b] dark:text-[#f1efe9] hover:bg-white dark:hover:bg-[#1d2521] transition-colors cursor-pointer"
                >
                  Browse encyclopedia
                </button>
              </div>
            </section>
          )}
        </main>

        {route !== 'admin' && (
          <div className="relative z-10">
            <Footer onNavigate={(r) => navigate(r)} isAdmin={adminAccess.allowed} />
          </div>
        )}

        <AuthModal
          open={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onSuccess={(u, isNew) => void handleAuthSuccess(u, isNew)}
        />

        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-6 right-6 z-50 px-4 py-3 text-xs font-medium bg-[#1a1d1b] text-[#faf8f4] dark:bg-[#f1efe9] dark:text-[#0f1311] border border-[#2f3531] dark:border-[#d6d0c6]"
          >
            {toast}
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
