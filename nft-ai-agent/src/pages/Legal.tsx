// Privacy Policy & Terms of Service — public routes (/privacy, /terms).
// Written for this educational workspace: no financial services, no keys,
// demo data labelling, Supabase as the processor.

import React from 'react';
import { Link } from 'react-router-dom';
import { Card, Button } from '../components/ui';

function LegalShell({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-ink-950 px-4 py-10 text-white">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 flex items-center justify-between gap-3">
          <Link to="/" className="font-display text-lg font-bold text-white">
            NFT AI AGENT
          </Link>
          <Link to="/auth" className="text-[13px] font-semibold text-electric hover:underline">
            ← Back to app
          </Link>
        </div>
        <Card className="p-6 sm:p-8">
          <h1 className="font-display text-2xl font-bold">{title}</h1>
          <p className="mt-1 text-[12px] text-white/40">Last updated: {updated}</p>
          <div className="prose-in mt-5 space-y-4 text-[14px] leading-relaxed text-white/70">{children}</div>
        </Card>
      </div>
    </div>
  );
}

export function PrivacyPolicy() {
  return (
    <LegalShell title="Privacy Policy" updated="24 December 2026">
      <h2 className="text-base font-bold text-white">What we collect</h2>
      <ul className="list-disc space-y-1.5 pl-5">
        <li>
          <strong>Account data:</strong> email address and display name, stored in Supabase Auth when you register.
          In local demo mode nothing leaves your browser.
        </li>
        <li>
          <strong>Content you create:</strong> conversations, NFT projects, collections, artworks, watchlist entries,
          notes and reports — stored in your own rows, visible only to you (enforced by database Row Level Security).
        </li>
        <li>
          <strong>Usage counters:</strong> daily request counts per feature, used only to enforce fair-use limits.
        </li>
        <li>
          <strong>Push tokens (optional):</strong> if you enable notifications in the mobile app, an Expo push token
          is stored so reports can reach your device. You can ask us to delete it at any time.
        </li>
      </ul>

      <h2 className="text-base font-bold text-white">What we never collect</h2>
      <ul className="list-disc space-y-1.5 pl-5">
        <li>Private keys, seed phrases, wallet addresses for custody, or any payment credentials.</li>
        <li>Location, contacts, microphone, camera or health data.</li>
        <li>Real financial transactions — the platform performs none.</li>
      </ul>

      <h2 className="text-base font-bold text-white">Who processes your data</h2>
      <p>
        Hosting and authentication are provided by Supabase (database, storage, auth, edge functions). AI and image
        providers receive only the prompt text needed to answer your request — never your account credentials. Static
        hosting is provided by your chosen deploy target (e.g. Vercel or Netlify).
      </p>

      <h2 className="text-base font-bold text-white">Demo & synthetic data</h2>
      <p>
        Market figures shown in this application are synthetic demo data, clearly labelled as such. They are not real
        market prices and are not derived from your personal activity.
      </p>

      <h2 className="text-base font-bold text-white">Retention & deletion</h2>
      <p>
        Your records live until you delete them or close the account. Deleting an account removes personal rows via
        cascade; anonymous aggregates may remain in usage counters. Contact the address in Settings → Website settings
        to request deletion.
      </p>

      <h2 className="text-base font-bold text-white">Children</h2>
      <p>The service is intended for users aged 16+ and is educational in nature — not an investment service.</p>

      <h2 className="text-base font-bold text-white">Changes</h2>
      <p>We will update this page when behaviour changes; the date above shows the latest revision.</p>

      <div className="pt-2">
        <Link to="/terms">
          <Button variant="ghost" size="sm">Read the Terms of Service →</Button>
        </Link>
      </div>
    </LegalShell>
  );
}

export function TermsOfService() {
  return (
    <LegalShell title="Terms of Service" updated="24 December 2026">
      <h2 className="text-base font-bold text-white">1. Nature of the service</h2>
      <p>
        NFT AI AGENT is an <strong>educational and research workspace</strong> for organising NFT-related ideas,
        prompts, collections and market research. It is not an exchange, marketplace, wallet, custodian, broker or
        investment adviser, and it does not execute blockchain transactions.
      </p>

      <h2 className="text-base font-bold text-white">2. No financial activity</h2>
      <ul className="list-disc space-y-1.5 pl-5">
        <li>No buys, sales, bids, royalties or payments occur through this platform.</li>
        <li>We never ask for private keys, seed phrases or wallet signing.</li>
        <li>Nothing on the platform is financial advice or a price prediction; demo figures are labelled synthetic.</li>
      </ul>

      <h2 className="text-base font-bold text-white">3. Your account</h2>
      <p>
        You are responsible for keeping your password confidential and for activity under your account. One person may
        not impersonate others or attempt to gain administrative access; roles are assigned by administrators only.
      </p>

      <h2 className="text-base font-bold text-white">4. Acceptable use</h2>
      <p>
        Do not use the service to infringe copyrights, generate unlawful content, harass others, probe the
        infrastructure, or upload malware. Generated artwork prompts must remain original — do not imitate specific
        copyrighted works or characters.
      </p>

      <h2 className="text-base font-bold text-white">5. Your content</h2>
      <p>
        You keep ownership of what you create. You grant us only the technical permission needed to store and display
        it back to you within the service.
      </p>

      <h2 className="text-base font-bold text-white">6. AI outputs</h2>
      <p>
        AI replies may be imperfect and are labelled with their source (live model vs demo). Verify anything important
        independently; you remain responsible for how you use outputs.
      </p>

      <h2 className="text-base font-bold text-white">7. Availability</h2>
      <p>
        The service is provided “as is” without warranties. We may change, suspend or discontinue features; demo data
        may be reset at any time.
      </p>

      <h2 className="text-base font-bold text-white">8. Limitation of liability</h2>
      <p>
        To the maximum extent permitted by law, the operators are not liable for losses arising from reliance on demo
        or AI-generated content, service interruptions, or third-party providers.
      </p>

      <h2 className="text-base font-bold text-white">9. Contact</h2>
      <p>Questions: use the contact email shown in Settings → Website settings.</p>

      <div className="pt-2">
        <Link to="/privacy">
          <Button variant="ghost" size="sm">← Read the Privacy Policy</Button>
        </Link>
      </div>
    </LegalShell>
  );
}
