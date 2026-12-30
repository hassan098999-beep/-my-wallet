import React, { useEffect, Suspense, lazy } from 'react';
import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AppProvider, useAppContext } from './store/AppContext';
import Layout from './components/Layout';
import OnboardingModal from './OnboardingModal';
import LoadingScreen from './components/LoadingScreen';
import PwaInstallPrompt from './components/PwaInstallPrompt';
import LockScreen from './components/LockScreen';
import ErrorBoundary from './components/ErrorBoundary';

import Dashboard from './pages/Dashboard';

const Transactions = lazy(() => import('./pages/Transactions'));
const Analytics = lazy(() => import('./pages/Analytics'));
const Settings = lazy(() => import('./pages/Settings'));
const Assistant = lazy(() => import('./pages/Assistant'));
const ShareAdd = lazy(() => import('./pages/ShareAdd'));
const BudgetPage = lazy(() => import('./pages/Budget'));
const BudgetSetup = lazy(() => import('./pages/BudgetSetup'));
const RecurringExpenses = lazy(() => import('./pages/RecurringExpenses'));
const SavingsPage = lazy(() => import('./pages/Savings'));
const FinancialHealthPage = lazy(() => import('./pages/FinancialHealth'));
const MonthlyReport = lazy(() => import('./pages/MonthlyReport'));

function AppContent() {
  const { isLocked, isPinSet, autoLockMinutes, lockApp } = useAppContext();

  useEffect(() => {
    if (!isPinSet || isLocked || autoLockMinutes <= 0) return;

    const timeoutMs = autoLockMinutes * 60 * 1000;
    let lastActivity = Date.now();
    let timerId: number;

    const resetTimer = () => {
      lastActivity = Date.now();
      window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        lockApp();
      }, timeoutMs);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (Date.now() - lastActivity >= timeoutMs) {
          lockApp();
        } else {
          resetTimer();
        }
      }
    };

    resetTimer();
    const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'touchstart', 'scroll'];
    events.forEach((evt) => window.addEventListener(evt, resetTimer, { passive: true }));
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearTimeout(timerId);
      events.forEach((evt) => window.removeEventListener(evt, resetTimer));
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isPinSet, isLocked, autoLockMinutes, lockApp]);

  if (isLocked) {
    return <LockScreen />;
  }

  return (
    <>
      <PwaInstallPrompt />
      <OnboardingModal />
      <Router>
        <ErrorBoundary>
          <Suspense fallback={<LoadingScreen />}>
            <Routes>
              <Route path="/" element={<Layout />}>
                <Route index element={<Dashboard />} />
                <Route path="transactions" element={<Transactions />} />
                <Route path="analytics" element={<Analytics />} />
                <Route path="budget" element={<BudgetPage />} />
                <Route path="budget/setup" element={<BudgetSetup />} />
                <Route path="budget-setup" element={<Navigate to="/budget/setup" replace />} />
                <Route path="recurring" element={<RecurringExpenses />} />
                <Route path="calendar" element={<Navigate to="/recurring?tab=calendar" replace />} />
                <Route path="debts" element={<Navigate to="/recurring?tab=debts" replace />} />
                <Route path="income" element={<Navigate to="/transactions?tab=income" replace />} />
                <Route path="savings" element={<SavingsPage />} />
                <Route path="savings-indicators" element={<Navigate to="/financial-health" replace />} />
                <Route path="financial-health" element={<FinancialHealthPage />} />
                <Route path="monthly-report" element={<MonthlyReport />} />
                <Route path="family" element={<Navigate to="/monthly-report" replace />} />
                <Route path="categories" element={<Navigate to="/settings?tab=categories" replace />} />
                <Route path="profile" element={<Navigate to="/settings?tab=profile" replace />} />
                <Route path="settings" element={<Settings />} />
                <Route path="assistant" element={<Assistant />} />
                <Route path="share-add" element={<ShareAdd />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </Router>
    </>
  );
}

export default function App() {
  useEffect(() => {
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches;
    console.log('PWA Standalone Mode:', isStandalone);

    try {
      if ('Notification' in window && Notification.permission === 'default' && typeof Notification.requestPermission === 'function') {
        Promise.resolve(Notification.requestPermission()).catch(() => {});
      }
    } catch {
      // Ignore Notification API restrictions on WebViews
    }
  }, []);

  return (
    <ErrorBoundary>
      <AppProvider>
        <Toaster position="top-center" toastOptions={{
          duration: 3000,
          success: { duration: 3000 },
          error: { duration: 3000 },
          className: 'font-tajawal font-bold',
          style: {
            background: '#333',
            color: '#fff',
            borderRadius: '1rem',
            pointerEvents: 'none',
          }
        }} />
        
        <AppContent />
      </AppProvider>
    </ErrorBoundary>
  );
}
