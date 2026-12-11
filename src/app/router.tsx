import { lazy, Suspense } from 'react';
import { createBrowserRouter, type RouteObject } from 'react-router';
import { MemberLayout } from './MemberLayout';
import { RedirectIfAuthenticated, RequireAdmin, RequireAuth } from './guards';
import { LoadingState } from '@/components/ui/States';
import Login from '@/routes/Login';
import ForgotPassword from '@/routes/ForgotPassword';
import ResetPassword from '@/routes/ResetPassword';
import AcceptInvitation from '@/routes/AcceptInvitation';
import Home from '@/routes/member/Home';
import Cases from '@/routes/member/Cases';
import CaseDetail from '@/routes/member/CaseDetail';
import DeclareContribution from '@/routes/member/DeclareContribution';
import Contributions from '@/routes/member/Contributions';
import Profile from '@/routes/member/Profile';

/* The admin console is lazy so a plain member never downloads it. This is a
   payload optimisation only — authorisation is enforced server-side. */
const AdminLayout = lazy(() =>
  import('./AdminLayout').then((m) => ({ default: m.AdminLayout })),
);
const AdminDashboard = lazy(() => import('@/routes/admin/Dashboard'));
const AdminValidation = lazy(() => import('@/routes/admin/ValidationQueue'));
const AdminCases = lazy(() => import('@/routes/admin/Cases'));
const AdminOpenCase = lazy(() => import('@/routes/admin/OpenCase'));
const AdminCaseRoster = lazy(() => import('@/routes/admin/CaseRoster'));
const AdminMembers = lazy(() => import('@/routes/admin/Members'));
const AdminMemberDetail = lazy(() => import('@/routes/admin/MemberDetail'));
const AdminInvitations = lazy(() => import('@/routes/admin/Invitations'));
const AdminFinances = lazy(() => import('@/routes/admin/Finances'));
const AdminExports = lazy(() => import('@/routes/admin/Exports'));
const AdminEmails = lazy(() => import('@/routes/admin/Emails'));
const AdminAuditLog = lazy(() => import('@/routes/admin/AuditLog'));
const AdminPrivacy = lazy(() => import('@/routes/admin/Privacy'));
const AdminSettings = lazy(() => import('@/routes/admin/Settings'));

function lazyBoundary(node: React.ReactNode) {
  return <Suspense fallback={<LoadingState />}>{node}</Suspense>;
}

const routes: RouteObject[] = [
  {
    element: <RedirectIfAuthenticated />,
    children: [
      { path: '/connexion', element: <Login /> },
      { path: '/mot-de-passe-oublie', element: <ForgotPassword /> },
      { path: '/reinitialiser/:token', element: <ResetPassword /> },
      { path: '/activer/:token', element: <ResetPassword activation /> },
    ],
  },
  // Unguarded on purpose: it explains itself to a signed-in visitor instead of silently redirecting.
  { path: '/invitation/:token', element: <AcceptInvitation /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <MemberLayout />,
        children: [
          { path: '/', element: <Home /> },
          { path: '/cas', element: <Cases /> },
          { path: '/cas/:caseId', element: <CaseDetail /> },
          { path: '/cas/:caseId/declarer', element: <DeclareContribution /> },
          { path: '/contributions', element: <Contributions /> },
          { path: '/profil', element: <Profile /> },
        ],
      },
      {
        element: <RequireAdmin />,
        children: [
          {
            path: '/admin',
            element: lazyBoundary(<AdminLayout />),
            children: [
              { index: true, element: lazyBoundary(<AdminDashboard />) },
              { path: 'validation', element: lazyBoundary(<AdminValidation />) },
              { path: 'cas', element: lazyBoundary(<AdminCases />) },
              { path: 'cas/nouveau', element: lazyBoundary(<AdminOpenCase />) },
              { path: 'cas/:caseId', element: lazyBoundary(<AdminCaseRoster />) },
              { path: 'membres', element: lazyBoundary(<AdminMembers />) },
              { path: 'membres/:memberId', element: lazyBoundary(<AdminMemberDetail />) },
              { path: 'invitations', element: lazyBoundary(<AdminInvitations />) },
              { path: 'finances', element: lazyBoundary(<AdminFinances />) },
              { path: 'exports', element: lazyBoundary(<AdminExports />) },
              { path: 'courriels', element: lazyBoundary(<AdminEmails />) },
              { path: 'journal', element: lazyBoundary(<AdminAuditLog />) },
              { path: 'confidentialite', element: lazyBoundary(<AdminPrivacy />) },
              { path: 'parametres', element: lazyBoundary(<AdminSettings />) },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFound /> },
];

function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center bg-surface-sunken px-4 text-center">
      <div>
        <h1 className="font-display text-2xl font-bold text-ink">Page introuvable</h1>
        <p className="mt-2 text-sm text-ink-muted">Cette adresse ne correspond à aucun écran.</p>
        <a href="/" className="mt-4 inline-block text-sm font-extrabold text-accent hover:underline">
          Retour à l'accueil
        </a>
      </div>
    </div>
  );
}

export const router = createBrowserRouter(routes);
