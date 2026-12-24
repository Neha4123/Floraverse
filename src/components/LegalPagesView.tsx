import { AppRoute } from '../types/flower';

interface LegalPagesViewProps {
  page: 'privacy' | 'terms' | 'contact';
  onNavigate: (route: AppRoute) => void;
}

export function LegalPagesView({ page, onNavigate }: LegalPagesViewProps) {
  return (
    <article className="max-w-[820px] mx-auto px-5 sm:px-8 pt-10 sm:pt-14 pb-12 space-y-8">
      <div className="space-y-2 border-b border-[#e4dfd6] dark:border-[#28302b] pb-6">
        <p className="text-[11px] font-mono uppercase tracking-wider text-[#68706b] dark:text-[#939d97]">
          {page === 'contact' ? 'Attribution & Support' : 'Draft Policy · Review before public launch'}
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
          {page === 'privacy'
            ? 'Privacy Policy'
            : page === 'terms'
              ? 'Terms of Service'
              : 'Contact & Data Attribution'}
        </h1>
        <p className="text-xs text-[#68706b] dark:text-[#939d97]">
          Last updated: December 24, 2026
        </p>
      </div>

      {page === 'privacy' && (
        <div className="space-y-6 text-sm leading-relaxed text-[#3a403c] dark:text-[#c7cdc9]">
          <section className="space-y-2">
            <h2 className="font-serif text-xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
              Information we collect
            </h2>
            <p>
              Visitors may browse the public Floraverse catalog, world map, photographs, and 3D viewers without creating an account. When you register or sign in, Firebase Authentication processes your email address, display name, and sign-in provider details. Optional profile fields (bio, location) and saved favorites are stored in Cloud Firestore.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
              Uploaded media & submissions
            </h2>
            <p>
              Photographs and optional 3D models (.glb/.gltf) uploaded with community sightings are validated on our server and stored in Supabase Storage (or Firebase Storage if configured). Unapproved submissions remain private to the submitting account and authorized administrators until approved.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
              Analytics & local preferences
            </h2>
            <p>
              Floraverse saves your light/dark theme choice locally in your browser. Basic product analytics record anonymized event types (such as flower views or searches) without storing personal email addresses or tracking cookies.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
              Third-party services & retention
            </h2>
            <p>
              Core infrastructure relies on Google Firebase (Authentication and Firestore), Supabase (file storage), and public read-only botanical APIs from World Flora Online and GBIF. Review and customize this draft policy to match your jurisdiction (e.g., GDPR/CCPA contact details and deletion timelines) before launching publicly.
            </p>
          </section>
        </div>
      )}

      {page === 'terms' && (
        <div className="space-y-6 text-sm leading-relaxed text-[#3a403c] dark:text-[#c7cdc9]">
          <section className="space-y-2">
            <h2 className="font-serif text-xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
              Open botanical data & attributions
            </h2>
            <p>
              Species taxonomy, geographic occurrence records, and reference photographs are sourced from World Flora Online, GBIF, and Wikipedia under their respective open-data and Creative Commons licenses. Attribution is displayed alongside each species record and must be preserved when reusing content.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
              User accounts & community submissions
            </h2>
            <p>
              You are responsible for keeping your account credentials secure and ensuring that any photograph, 3D model, or field note you submit is original or properly licensed for public display. All community submissions undergo moderation before publication.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
              Acceptable use & moderation
            </h2>
            <p>
              Automated abuse, unauthorized access attempts, malicious file uploads, and misleading botanical records are prohibited. Administrators may request corrections, reject submissions, or suspend accounts that violate these terms.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
              Legal review note
            </h2>
            <p>
              This draft summarizes how Floraverse operates. Have legal counsel or the project owner review and finalize governing law, liability disclaimers, and takedown procedures prior to public launch.
            </p>
          </section>
        </div>
      )}

      {page === 'contact' && (
        <div className="space-y-6 text-sm leading-relaxed text-[#3a403c] dark:text-[#c7cdc9]">
          <section className="space-y-2">
            <h2 className="font-serif text-xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
              Report corrections or feedback
            </h2>
            <p>
              To report taxonomic corrections, broken image attributions, privacy inquiries, or technical issues, contact the project maintainer at{' '}
              <a
                href="mailto:neha.r.connect@gmail.com"
                className="text-[#1f4e3d] dark:text-[#79b89f] underline underline-offset-2"
              >
                neha.r.connect@gmail.com
              </a>
              .
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
              Primary botanical data sources
            </h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong className="text-[#1a1d1b] dark:text-[#f1efe9]">World Flora Online (WFO):</strong> Accepted flowering plant taxonomy and nomenclatural status.
              </li>
              <li>
                <strong className="text-[#1a1d1b] dark:text-[#f1efe9]">GBIF:</strong> Public biodiversity occurrence records and licensed botanical photographs.
              </li>
              <li>
                <strong className="text-[#1a1d1b] dark:text-[#f1efe9]">Wikipedia:</strong> Reference species summaries where available (linked directly on each specimen page).
              </li>
            </ul>
          </section>
        </div>
      )}

      <div className="pt-4 border-t border-[#e4dfd6] dark:border-[#28302b] flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="px-4 py-2 text-xs font-medium bg-[#1f4e3d] text-white hover:bg-[#183d30] dark:bg-[#79b89f] dark:text-[#0f1311] cursor-pointer"
        >
          Return home
        </button>
        <button
          type="button"
          onClick={() => onNavigate('encyclopedia')}
          className="px-4 py-2 text-xs font-medium border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9] hover:bg-white dark:hover:bg-[#1d2521] cursor-pointer"
        >
          Browse encyclopedia
        </button>
      </div>
    </article>
  );
}
