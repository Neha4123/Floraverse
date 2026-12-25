import { AppRoute } from '../types/flower';
import { FlowerLogo } from './FlowerLogo';

interface FooterProps {
  onNavigate: (route: AppRoute) => void;
  isAdmin?: boolean;
}

export function Footer({ onNavigate, isAdmin = false }: FooterProps) {
  return (
    <footer className="border-t border-[#e4dfd6] dark:border-[#28302b] bg-[#f5f2ec] dark:bg-[#121714] mt-20">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-12 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-8">
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="inline-flex items-center gap-2 font-serif text-xl font-semibold text-[#1a1d1b] dark:text-[#f1efe9] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f4e3d]"
          >
            <FlowerLogo size={22} />
            <span>Floraverse</span>
          </button>
          <p className="text-xs text-[#68706b] dark:text-[#939d97] max-w-sm">
            An archival botanical encyclopedia and interactive world atlas for documenting global flora.
          </p>
        </div>

        <nav className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-[#4c534f] dark:text-[#c2c8c3]" aria-label="Footer navigation">
          <button type="button" onClick={() => onNavigate('home')} className="hover:text-[#1a1d1b] dark:hover:text-[#f1efe9] cursor-pointer">
            Home
          </button>
          <button type="button" onClick={() => onNavigate('encyclopedia')} className="hover:text-[#1a1d1b] dark:hover:text-[#f1efe9] cursor-pointer">
            Encyclopedia
          </button>
          <button type="button" onClick={() => onNavigate('atlas')} className="hover:text-[#1a1d1b] dark:hover:text-[#f1efe9] cursor-pointer">
            World Atlas
          </button>
          <button type="button" onClick={() => onNavigate('submit')} className="hover:text-[#1a1d1b] dark:hover:text-[#f1efe9] cursor-pointer">
            Submit Specimen
          </button>
          <button type="button" onClick={() => onNavigate('privacy')} className="hover:text-[#1a1d1b] dark:hover:text-[#f1efe9] cursor-pointer">
            Privacy
          </button>
          <button type="button" onClick={() => onNavigate('terms')} className="hover:text-[#1a1d1b] dark:hover:text-[#f1efe9] cursor-pointer">
            Terms
          </button>
          <button type="button" onClick={() => onNavigate('contact')} className="hover:text-[#1a1d1b] dark:hover:text-[#f1efe9] cursor-pointer">
            Contact
          </button>
          {isAdmin && (
            <button type="button" onClick={() => onNavigate('admin')} className="hover:text-[#1a1d1b] dark:hover:text-[#f1efe9] cursor-pointer">
              Admin Review
            </button>
          )}
        </nav>
      </div>
    </footer>
  );
}
