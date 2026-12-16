import './utils/fxBoot';
import { Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import SpecialistsHub from './components/SpecialistsHub';
import { FloatingDockManager } from './components/FloatingDock';
import './index.css';
import { ErrorBoundary, lazyWithReload } from './utils/lazyRetry';
import { getInitialLanguage } from './لغات/i18n';
import { loadAiPack } from './لغات/aiPackLoader';
import { FreshBuild } from './components/FreshBuild';

// The management dashboard is a separate lazily-loaded bundle reachable at #admin.
const AdminApp = lazyWithReload(() => import('./admin/AdminApp.tsx'));
const isAdminRoute = () => window.location.hash.replace(/^#\/?/, '').startsWith('admin');
// «خريطة التشغيل» (#admin/ops, the old #ops too) is for the management only: its own code gate, which works on the
// static Pages site without a server (src/admin/OpsMapGate.tsx).
const OpsMapGate = lazyWithReload(() => import('./admin/OpsMapGate.tsx'));
const isOpsRoute = () => /^#\/?(?:admin\/)?ops(?:$|[/?])/.test(window.location.hash);
// «جناح صاحب الموقع» (#owner): the owner's own management structure and his private room with Shaheen.
const OwnerSuite = lazyWithReload(() => import('./admin/OwnerSuite.tsx'));
const isOwnerRoute = () => /^#\/?owner(?:$|[/?])/.test(window.location.hash);

function Root() {
  const [admin, setAdmin] = useState(isAdminRoute);
  const [ops, setOps] = useState(isOpsRoute);
  const [owner, setOwner] = useState(isOwnerRoute);
  useEffect(() => {
    const sync = () => { setAdmin(isAdminRoute()); setOps(isOpsRoute()); setOwner(isOwnerRoute()); };
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  if (admin || ops || owner) {
    return (
      <div className="sham-7lol-canvas min-h-screen bg-[#0b0907] text-[#f4ece2]">
        <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-[#0b0907] text-[#a69684]">…</div>}>
          {owner ? <OwnerSuite /> : ops ? <OpsMapGate /> : <AdminApp />}
          {/* «مجلس المتخصصين»: استشاريّو أقسام الموقع — يشتغل من متصفح الإدارة بدون سيرفر */}
          <SpecialistsHub section="admin_panel" lang={getInitialLanguage()} />
          <FloatingDockManager lang={getInitialLanguage()} />
        </Suspense>
      </div>
    );
  }
  return <App />;
}

// Never a blank page: a crash anywhere shows a message with a reload button instead.
// «فيه نسخة جديدة من الموقع» sits above everything: a page left open for hours still hears that the site moved on.
const render = () => createRoot(document.getElementById('root')!).render(
  <ErrorBoundary area="site"><Root /><FreshBuild /></ErrorBoundary>,
);
// The visitor's language pack from the language agent first (at most 700 ms), so the first paint is already translated.
let started = false;
const start = () => { if (!started) { started = true; render(); } };
void loadAiPack(getInitialLanguage()).finally(start);
setTimeout(start, 700);
