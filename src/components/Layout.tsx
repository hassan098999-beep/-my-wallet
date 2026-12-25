import React, { useEffect, useState, useRef, Suspense, useCallback } from 'react';
import { useLocation, useOutlet, useNavigate, Link } from 'react-router-dom';
import BottomNav from './BottomNav';
import Header from './Header';
import Sidebar from './Sidebar';
import AddExpenseModal from './AddExpenseModal';
import CategoryBudgetAlertWatcher from './CategoryBudgetAlertWatcher';
import { useAppContext, useAddModalState, QuickModalTemplate } from '../store/AppContext';
import { Sparkles } from 'lucide-react';
import { Expense } from '../types';

const MODAL_EXIT_DURATION_MS = 160;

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

  const [isRendered, setIsRendered] = useState(isAddModalOpen);
  const [isClosing, setIsClosing] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const lastEditRef = useRef<Expense | null>(editingExpense);
  const lastGoalIdRef = useRef<string | null>(initialGoalId);
  const lastTypeRef = useRef<'expense' | 'income' | 'transfer' | null>(initialModalType);
  const lastTemplateRef = useRef<QuickModalTemplate | null>(initialModalTemplate);

  if (isAddModalOpen) {
    lastEditRef.current = editingExpense;
    lastGoalIdRef.current = initialGoalId;
    lastTypeRef.current = initialModalType;
    lastTemplateRef.current = initialModalTemplate;
  }

  useEffect(() => {
    if (isAddModalOpen) {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      setIsClosing(false);
      setIsRendered(true);
      return;
    }

    if (isRendered) {
      setIsClosing(true);
      closeTimerRef.current = window.setTimeout(() => {
        closeTimerRef.current = null;
        setIsRendered(false);
        setIsClosing(false);
        lastEditRef.current = null;
        lastGoalIdRef.current = null;
        lastTypeRef.current = null;
        lastTemplateRef.current = null;
        setEditingExpense(null);
        setInitialGoalId(null);
        setInitialModalType(null);
        setInitialModalTemplate(null);
      }, MODAL_EXIT_DURATION_MS);
    }

    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [
    isAddModalOpen,
    isRendered,
    setEditingExpense,
    setInitialGoalId,
    setInitialModalType,
    setInitialModalTemplate,
  ]);

  const handleClose = useCallback(() => {
    setIsAddModalOpen(false);
  }, [setIsAddModalOpen]);

  if (!isRendered) return null;

  return (
    <AddExpenseModal
      isOpen={isAddModalOpen}
      isClosing={isClosing}
      onClose={handleClose}
      editExpenseData={(isClosing ? lastEditRef.current : editingExpense) || undefined}
      initialGoalId={(isClosing ? lastGoalIdRef.current : initialGoalId) || undefined}
      initialType={(isClosing ? lastTypeRef.current : initialModalType) || undefined}
      initialTemplate={(isClosing ? lastTemplateRef.current : initialModalTemplate) || undefined}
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
      <CategoryBudgetAlertWatcher />
    </div>
  );
};

export default Layout;
