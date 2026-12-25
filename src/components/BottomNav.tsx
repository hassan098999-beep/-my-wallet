import React, { useState, useEffect } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  History,
  ChartPie,
  MoreHorizontal,
  Plus,
  PiggyBank,
  RefreshCcw,
  BarChart3,
  FileText,
  HeartPulse,
  Sparkles,
  SlidersHorizontal,
  Sliders,
  Calendar,
  X,
  ChevronLeft,
} from 'lucide-react';
import { cn, hapticFeedback } from '../utils';
import { motion, AnimatePresence } from 'motion/react';

interface NavTabItem {
  path: string;
  name: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
}

const leftNavItems: NavTabItem[] = [
  { path: '/', name: 'الرئيسية', icon: Home },
  { path: '/transactions', name: 'العمليات', icon: History },
];

const budgetNavItem: NavTabItem = {
  path: '/budget',
  name: 'الميزانية',
  icon: ChartPie,
};

interface MoreLinkItem {
  path: string;
  name: string;
  description: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  iconBg: string;
  iconColor: string;
}

const moreItems: MoreLinkItem[] = [
  {
    path: '/budget/setup',
    name: 'ضبط وتوزيع الميزانية',
    description: 'تحديد السقف وتوزيعه على الفئات',
    icon: Sliders,
    iconBg: 'bg-teal-50 dark:bg-teal-950/50',
    iconColor: 'text-teal-600 dark:text-teal-400',
  },
  {
    path: '/savings',
    name: 'الادخار والحصالة',
    description: 'أهدافك وحصالة الفكة',
    icon: PiggyBank,
    iconBg: 'bg-emerald-50 dark:bg-emerald-950/50',
    iconColor: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    path: '/recurring?tab=calendar',
    name: 'تقويم الالتزامات',
    description: 'الفواتير والديون والجمعيات باليوم',
    icon: Calendar,
    iconBg: 'bg-sky-50 dark:bg-sky-950/50',
    iconColor: 'text-sky-600 dark:text-sky-400',
  },
  {
    path: '/recurring',
    name: 'الالتزامات والديون',
    description: 'الفواتير، الديون والجمعية',
    icon: RefreshCcw,
    iconBg: 'bg-amber-50 dark:bg-amber-950/50',
    iconColor: 'text-amber-600 dark:text-amber-400',
  },
  {
    path: '/analytics',
    name: 'التحليلات',
    description: 'اتجاهات الإنفاق والمقارنات',
    icon: BarChart3,
    iconBg: 'bg-sky-50 dark:bg-sky-950/50',
    iconColor: 'text-sky-600 dark:text-sky-400',
  },
  {
    path: '/monthly-report',
    name: 'التقرير الشهري',
    description: 'ملخص شامل قابل للمشاركة',
    icon: FileText,
    iconBg: 'bg-indigo-50 dark:bg-indigo-950/50',
    iconColor: 'text-indigo-600 dark:text-indigo-400',
  },
  {
    path: '/financial-health',
    name: 'الصحة المالية',
    description: 'مؤشر الأمان والجاهزية',
    icon: HeartPulse,
    iconBg: 'bg-rose-50 dark:bg-rose-950/50',
    iconColor: 'text-rose-600 dark:text-rose-400',
  },
  {
    path: '/assistant',
    name: 'المساعد الذكي',
    description: 'تحليل ونصائح مالية فورية',
    icon: Sparkles,
    iconBg: 'bg-violet-50 dark:bg-violet-950/50',
    iconColor: 'text-violet-600 dark:text-violet-400',
  },
  {
    path: '/settings',
    name: 'الإعدادات',
    description: 'الحسابات، الفئات والنسخ',
    icon: SlidersHorizontal,
    iconBg: 'bg-slate-100 dark:bg-slate-800',
    iconColor: 'text-slate-600 dark:text-slate-300',
  },
];

const SECONDARY_PATHS = new Set(moreItems.map((i) => i.path));

interface BottomNavProps {
  onAddClick: () => void;
}

const BottomNav: React.FC<BottomNavProps> = ({ onAddClick }) => {
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const isMoreRouteActive =
    SECONDARY_PATHS.has(location.pathname) ||
    ['/debts', '/savings-indicators', '/family', '/categories', '/profile'].includes(
      location.pathname
    );

  // Close sheet automatically on route change
  useEffect(() => {
    setIsMoreOpen(false);
  }, [location.pathname]);

  // Close sheet on Escape key
  useEffect(() => {
    if (!isMoreOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMoreOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isMoreOpen]);

  const handleAddClick = () => {
    hapticFeedback('medium');
    setIsMoreOpen(false);
    onAddClick();
  };

  return (
    <>
      {/* Bottom Sheet for Secondary Pages ("المزيد") */}
      <AnimatePresence>
        {isMoreOpen && (
          <div
            className="md:hidden fixed inset-0 z-[60] flex items-end justify-center font-tajawal"
            dir="rtl"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setIsMoreOpen(false)}
              className="absolute inset-0 bg-slate-950/45 backdrop-blur-[2px]"
            />

            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="المزيد من الصفحات"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 360 }}
              className="relative z-10 w-full max-w-md bg-white dark:bg-surface-dark-0 rounded-t-3xl border-t border-x border-slate-200/80 dark:border-slate-800 shadow-2xl px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] max-h-[82dvh] flex flex-col"
            >
              {/* Drag handle */}
              <div className="w-10 h-1 rounded-full bg-slate-300/80 dark:bg-slate-700 mx-auto mb-3 shrink-0" />

              <div className="flex items-center justify-between mb-3 px-1 shrink-0">
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    المزيد من الأدوات
                  </h3>
                  <p className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                    وصول سريع لكل أقسام مصاريفي
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="إغلاق القائمة"
                  onClick={() => {
                    hapticFeedback('light');
                    setIsMoreOpen(false);
                  }}
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X size={19} />
                </button>
              </div>

              <div className="overflow-y-auto custom-scrollbar grid grid-cols-2 gap-2.5 pb-1">
                {moreItems.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    location.pathname === item.path ||
                    (item.path === '/recurring' && location.pathname === '/debts') ||
                    (item.path === '/settings' &&
                      (location.pathname === '/categories' || location.pathname === '/profile')) ||
                    (item.path === '/monthly-report' && location.pathname === '/family') ||
                    (item.path === '/financial-health' &&
                      location.pathname === '/savings-indicators');

                  return (
                    <button
                      key={item.path}
                      type="button"
                      onClick={() => {
                        hapticFeedback('light');
                        setIsMoreOpen(false);
                        navigate(item.path);
                      }}
                      className={cn(
                        'flex flex-col items-start gap-2 p-3 rounded-2xl border text-right transition-all cursor-pointer active:scale-[0.98]',
                        item.path === '/settings' && 'col-span-2 flex-row items-center justify-between',
                        isActive
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/35 border-emerald-300 dark:border-emerald-800'
                          : 'bg-slate-50/80 dark:bg-slate-900/70 border-slate-200/70 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      )}
                    >
                      <div
                        className={cn(
                          'flex items-center gap-2.5 min-w-0',
                          item.path === '/settings' ? 'flex-row' : 'w-full justify-between'
                        )}
                      >
                        <span
                          className={cn(
                            'w-9 h-9 rounded-xl flex items-center justify-center shrink-0',
                            item.iconBg,
                            item.iconColor
                          )}
                        >
                          <Icon size={18} />
                        </span>
                        {item.path === '/settings' ? (
                          <div className="min-w-0">
                            <span className="block text-xs font-black text-slate-900 dark:text-white truncate">
                              {item.name}
                            </span>
                            <span className="block text-[10px] font-semibold text-slate-400 dark:text-slate-500 truncate">
                              {item.description}
                            </span>
                          </div>
                        ) : (
                          isActive && (
                            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                          )
                        )}
                      </div>

                      {item.path !== '/settings' ? (
                        <div className="min-w-0 w-full">
                          <span className="block text-xs font-black text-slate-900 dark:text-white truncate">
                            {item.name}
                          </span>
                          <span className="block text-[10px] font-semibold text-slate-400 dark:text-slate-500 truncate mt-0.5">
                            {item.description}
                          </span>
                        </div>
                      ) : (
                        <ChevronLeft size={16} className="text-slate-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Mobile Bottom Navigation Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 pointer-events-none flex justify-center font-tajawal">
        <div className="w-full max-w-[26rem] pointer-events-auto">
          <nav className="relative flex items-center justify-between px-3 pb-[calc(0.45rem+env(safe-area-inset-bottom))] pt-1.5 bg-white/95 dark:bg-surface-dark-0/95 border-t border-x border-slate-200/80 dark:border-slate-800/80 rounded-t-3xl shadow-[0_-8px_30px_rgba(0,0,0,0.08)] dark:shadow-[0_-8px_30px_rgba(0,0,0,0.35)]">
            {/* First two primary tabs (Right side in RTL) */}
            <div className="flex items-center gap-1 flex-1 justify-around">
              {leftNavItems.map((item) => (
                <NavItem key={item.path} item={item} />
              ))}
            </div>

            {/* Central Add Button */}
            <div className="relative -top-5 px-2 flex items-center">
              <motion.button
                type="button"
                aria-label="إضافة عملية جديدة"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.94 }}
                onClick={handleAddClick}
                style={{ backgroundImage: 'linear-gradient(to top left, var(--color-primary-600), var(--color-accent-end))' }}
                className="w-13 h-13 rounded-full text-white shadow-lg shadow-primary-600/30 flex items-center justify-center border-4 border-white dark:border-surface-dark-0 transition-all cursor-pointer"
              >
                <Plus size={24} strokeWidth={2.75} />
              </motion.button>
            </div>

            {/* Budget + More Sheet Button (Left side in RTL) */}
            <div className="flex items-center gap-1 flex-1 justify-around">
              <NavItem item={budgetNavItem} />

              <button
                type="button"
                aria-label="المزيد"
                aria-expanded={isMoreOpen}
                aria-haspopup="dialog"
                onClick={() => {
                  hapticFeedback('light');
                  setIsMoreOpen((prev) => !prev);
                }}
                className={cn(
                  'relative flex flex-col items-center justify-center p-1.5 min-w-[3.5rem] h-12 transition-all duration-300 cursor-pointer',
                  isMoreOpen || isMoreRouteActive
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-400 hover:text-slate-800 dark:text-slate-500 dark:hover:text-slate-300'
                )}
              >
                {(isMoreOpen || isMoreRouteActive) && (
                  <motion.div
                    layoutId="activeNavBg"
                    className="absolute inset-0 bg-emerald-50/90 dark:bg-emerald-500/15 rounded-2xl -z-10 border border-emerald-100/50 dark:border-emerald-500/20"
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{
                      opacity: 1,
                      scale: 1,
                      boxShadow: '0 4px 16px -4px rgba(16, 185, 129, 0.35)',
                    }}
                    transition={springConfig}
                  />
                )}
                <motion.div
                  initial={false}
                  animate={
                    isMoreOpen || isMoreRouteActive
                      ? { scale: 1.1, y: -2 }
                      : { scale: 1, y: 0 }
                  }
                  whileTap={{ scale: 0.9 }}
                  transition={springConfig}
                  className="flex flex-col items-center justify-center gap-0.5"
                >
                  <MoreHorizontal
                    size={isMoreOpen || isMoreRouteActive ? 22 : 21}
                    strokeWidth={isMoreOpen || isMoreRouteActive ? 2.5 : 2}
                  />
                  <span
                    className={cn(
                      'text-[10px] font-semibold leading-tight',
                      isMoreOpen || isMoreRouteActive
                        ? 'opacity-100 text-emerald-700 dark:text-emerald-300'
                        : 'opacity-75'
                    )}
                  >
                    المزيد
                  </span>
                </motion.div>
              </button>
            </div>
          </nav>
        </div>
      </div>
    </>
  );
};

const springConfig = { type: 'spring' as const, stiffness: 320, damping: 26, mass: 0.8 };

const NavItem = ({ item }: { item: NavTabItem }) => {
  const handleNavClick = () => {
    hapticFeedback('light');
  };

  return (
    <NavLink
      to={item.path}
      end={item.path === '/' || item.path === '/budget'}
      aria-label={item.name}
      onClick={handleNavClick}
      className={({ isActive }) =>
        cn(
          'relative flex flex-col items-center justify-center p-1.5 min-w-[3.5rem] h-12 transition-all duration-300',
          isActive
            ? 'text-emerald-600 dark:text-emerald-400'
            : 'text-slate-400 hover:text-slate-800 dark:text-slate-500 dark:hover:text-slate-300'
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.div
              layoutId="activeNavBg"
              className="absolute inset-0 bg-emerald-50/90 dark:bg-emerald-500/15 rounded-2xl -z-10 border border-emerald-100/50 dark:border-emerald-500/20"
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{
                opacity: 1,
                scale: 1,
                boxShadow: '0 4px 16px -4px rgba(16, 185, 129, 0.35)',
              }}
              transition={springConfig}
            />
          )}
          <motion.div
            initial={false}
            animate={isActive ? { scale: 1.1, y: -2 } : { scale: 1, y: 0 }}
            whileTap={{ scale: 0.9 }}
            transition={springConfig}
            className="flex flex-col items-center justify-center gap-0.5"
          >
            <item.icon
              size={isActive ? 22 : 20}
              strokeWidth={isActive ? 2.5 : 2}
              className={cn(
                'transition-all duration-300',
                isActive
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-400 dark:text-slate-500'
              )}
            />
            <span
              className={cn(
                'text-[10px] font-semibold leading-tight transition-all duration-300',
                isActive
                  ? 'opacity-100 text-emerald-700 dark:text-emerald-300'
                  : 'opacity-75'
              )}
            >
              {item.name}
            </span>
          </motion.div>
        </>
      )}
    </NavLink>
  );
};

export default BottomNav;
