import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AdminDashboard } from './admin/AdminDashboard';
import { AdminGuard } from './admin/AdminGuard';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  LanguageShell,
  RootLanguageRedirect,
} from './components/LanguageRouter';
import './i18n';
import { testConnection } from './lib/firebase';
import { ThemeProvider } from './lib/theme';
import { AboutPage } from './pages/AboutPage';
import { BlogArticlePage } from './pages/BlogArticlePage';
import { BlogPage } from './pages/BlogPage';
import { CareersPage } from './pages/CareersPage';
import { ContactPage } from './pages/ContactPage';
import { FleetPage } from './pages/FleetPage';
import { HomePage } from './pages/HomePage';
import { MediaPage } from './pages/MediaPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ServicesPage } from './pages/ServicesPage';
import { SheqPage } from './pages/SheqPage';

export default function App() {
  const { t } = useTranslation();
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    void testConnection();
  }, []);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () =>
      window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  return (
    <ThemeProvider>
    <ErrorBoundary>
      {mapsQuotaExceeded && (
        <div
          role="alert"
          className="sticky top-0 z-[100] bg-amber-950/95 border-b border-amber-500/60 px-4 py-2 text-xs text-amber-100 flex items-center justify-between gap-4"
        >
          <span>
            {t('map.quotaNotice')}{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-[var(--accent-gold)]"
            >
              {t('map.switchKeyLink')}
            </a>{' '}
            {t('map.quotaSuffix')}
          </span>
          <button
            type="button"
            onClick={() => setMapsQuotaExceeded(false)}
            className="text-amber-200 hover:text-white underline cursor-pointer shrink-0"
          >
            {t('common.dismiss')}
          </button>
        </div>
      )}

      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RootLanguageRedirect />} />
          <Route
            path="/admin/*"
            element={
              <AdminGuard
                renderDashboard={(ctx) => <AdminDashboard ctx={ctx} />}
              />
            }
          />
          <Route path="/:lang" element={<LanguageShell />}>
            <Route index element={<HomePage />} />
            <Route path="about" element={<AboutPage />} />
            <Route path="fleet" element={<FleetPage />} />
            <Route path="services" element={<ServicesPage />} />
            <Route path="projects" element={<ProjectsPage />} />
            <Route path="sheq" element={<SheqPage />} />
            <Route path="media" element={<MediaPage />} />
            <Route path="blog" element={<BlogPage />} />
            <Route path="blog/:slug" element={<BlogArticlePage />} />
            <Route path="careers" element={<CareersPage />} />
            <Route path="contact" element={<ContactPage />} />
            <Route path="*" element={<HomePage />} />
          </Route>
          <Route path="*" element={<RootLanguageRedirect />} />
        </Routes>
      </BrowserRouter>
    </ErrorBoundary>
    </ThemeProvider>
  );
}
