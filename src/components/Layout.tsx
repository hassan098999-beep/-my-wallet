import React, { useEffect, Suspense, useCallback } from 'react';
import { useLocation, useOutlet, useNavigate, Link } from 'react-router-dom';
import BottomNav from './BottomNav';
import Header from './Header';
import Sidebar from './Sidebar';
import AddExpenseModal from './AddExpenseModal';
import CategoryBudgetAlertWatcher from './CategoryBudgetAlertWatcher';
import { useAppContext, useAddModalState } from '../store/AppContext';
import { Sparkles } from 'lucide-react';
import { WidgetErrorBoundary } from './ErrorBoundary';

const AddExpenseModalHost = React.memo(() => {
  const {
    isAddModalOpen,
    setIsAddModalOpen,
    editingExpense,
    setEditingExpense,
    initialGoalId,
    setInitialGoalId,
    initialModalType,
    setInitialModalType,
    initialModalTemplate,
    setInitialModalTemplate,
  } = useAddModalState();

  useEffect(() => {
    if (!isAddModalOpen) {
      setEditingExpense(null);
      setInitialGoalId(null);
      setInitialModalType(null);
      setInitialModalTemplate(null);
    }
  }, [
    isAddModalOpen,
    setEditingExpense,
    setInitialGoalId,
    setInitialModalType,
    setInitialModalTemplate,
  ]);

  const handleClose = useCallback(() => {
    setIsAddModalOpen(false);
  }, [setIsAddModalOpen]);

  if (!isAddModalOpen) return null;

  return (
    <AddExpenseModal
      isOpen={isAddModalOpen}
      isClosing={false}
      onClose={handleClose}
      editExpenseData={editingExpense || undefined}
      initialGoalId={initialGoalId || undefined}
      initialType={initialModalType || undefined}
      initialTemplate={initialModalTemplate || undefined}
    />
  );
});

AddExpenseModalHost.displayName = 'AddExpenseModalHost';

const Layout = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const currentOutlet = useOutlet();
  const { setIsAddModalOpen } = useAppContext();

  const handleOpenAdd = useCallback(() => {
    setIsAddModalOpen(true);
  }, [setIsAddModalOpen]);

  useEffect(() => {
    const mainElement = document.querySelector('main');
    if (mainElement) {
      mainElement.scrollTo({ top: 0, behavior: 'auto' });
    }

    if (location.search) {
      const params = new URLSearchParams(location.search);
      const action = params.get('action');
      if (action === 'add' || action === 'add-expense') {
        setIsAddModalOpen(true);
        navigate(location.pathname, { replace: true });
      }
    }
  }, [location.pathname, location.search, setIsAddModalOpen, navigate]);

  return (
    <div className="flex flex-col md:flex-row h-screen overflow-hidden relative z-0 bg-slate-50 dark:bg-slate-950 font-tajawal">
      {/* Lightweight Static Atmospheric Background */}
      <div
        aria-hidden="true"
        className="absolute inset-0 overflow-hidden pointer-events-none -z-10"
        style={{
          backgroundImage:
            'radial-gradient(circle at 10% 5%, rgba(16, 185, 129, 0.08), transparent 40%), radial-gradient(circle at 90% 25%, rgba(99, 102, 241, 0.06), transparent 36%), radial-gradient(circle at 25% 95%, rgba(16, 185, 129, 0.06), transparent 38%)',
        }}
      />

      <Sidebar onAddClick={handleOpenAdd} />

      <div className="flex-1 flex flex-col h-full overflow-hidden w-full relative">
        <Header />

        <main className="flex-1 overflow-y-auto p-3.5 sm:p-5 md:p-6 lg:p-8 pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:pb-8 overflow-x-hidden relative custom-scrollbar">
          <div
            key={location.pathname}
            className="min-h-full w-full max-w-7xl mx-auto flex flex-col animate-page-enter"
          >
            <Suspense
              fallback={
                <div className="flex items-center justify-center min-h-[50vh]">
                  <div className="w-8 h-8 border-4 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin" />
                </div>
              }
            >
              {currentOutlet}
            </Suspense>
          </div>
        </main>

        {/* Floating AI Assistant Button (Mobile Only) */}
        {location.pathname !== '/assistant' && (
          <div className="md:hidden fixed bottom-[calc(5.1rem+env(safe-area-inset-bottom))] left-3 z-40">
            <Link to="/assistant" aria-label="المساعد الذكي">
              <button
                type="button"
                className="w-11 h-11 rounded-full bg-indigo-600/95 text-white shadow-lg shadow-indigo-500/30 flex items-center justify-center border-2 border-white dark:border-slate-900 cursor-pointer active:scale-95 transition-transform"
              >
                <Sparkles size={19} />
              </button>
            </Link>
          </div>
        )}

        <div className="md:hidden">
          <BottomNav onAddClick={handleOpenAdd} />
        </div>
      </div>

      <AddExpenseModalHost />
      <WidgetErrorBoundary label="مراقب التنبيهات">
        <CategoryBudgetAlertWatcher />
      </WidgetErrorBoundary>
    </div>
  );
};

export default Layout;
