import { Header, Footer } from '@/components/layout';
import { SiteSettingsProvider } from '@/contexts/SiteSettingsContext';
import { getSiteSettings } from '@/services/site-settings.service';
import { notFound } from 'next/navigation';
import { isValidLanguage, supportedLanguages } from '@/lib/lang';
import type { Language } from '@/lib';

// ISR: every page under /[lang] is rendered once and served from cache.
// It is re-rendered at most once per hour, or immediately when Sanity
// calls /api/revalidate after a publish (see src/app/api/revalidate/route.ts).
export const revalidate = 3600;

export function generateStaticParams() {
  return supportedLanguages.map((lang) => ({ lang }));
}

export default async function LangLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const resolvedParams = await params;
  // Unknown first segment (/wp-login.php, /.env, /xyz ...) is a 404, not the
  // homepage in the default language. Scanners probing such paths used to
  // trigger a full homepage render (11+ Sanity queries) for every hit.
  if (!isValidLanguage(resolvedParams.lang)) notFound();
  const lang: Language = resolvedParams.lang;
  const siteSettings = await getSiteSettings(lang);

  return (
    <SiteSettingsProvider value={siteSettings}>
      <Header />
      <main className="pt-28">{children}</main>
      <Footer lang={lang} />
    </SiteSettingsProvider>
  );
}
