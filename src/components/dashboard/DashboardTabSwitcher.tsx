import React from 'react';
import { motion, Variants } from 'motion/react';
import { LayoutGrid, PiggyBank, BarChart3 } from 'lucide-react';
import { cn, hapticFeedback, safeStorage } from '../../utils';

export type DashboardTab = 'daily' | 'vaults' | 'insights';

interface DashboardTabSwitcherProps {
  activeDashboardTab: DashboardTab;
  setActiveDashboardTab: (tab: DashboardTab) => void;
  itemVariants?: Variants;
}

const TABS: {
  id: DashboardTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}[] = [
  { id: 'daily', label: 'نظرة عامة', shortLabel: 'النظرة العامة', icon: LayoutGrid },
  { id: 'vaults', label: 'الخزائن والحصالة', shortLabel: 'الحصالة', icon: PiggyBank },
  { id: 'insights', label: 'التحليل والأسبوع', shortLabel: 'التحليل', icon: BarChart3 },
];

export const DashboardTabSwitcher: React.FC<DashboardTabSwitcherProps> = ({
  activeDashboardTab,
  setActiveDashboardTab,
}) => {
  return (
    <div
      role="tablist"
      aria-label="أقسام الصفحة الرئيسية"
      className="inline-flex w-full sm:w-auto p-1 bg-slate-200/70 dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 select-none font-tajawal"
      dir="rtl"
    >
      {TABS.map((tab) => {
        const isActive = activeDashboardTab === tab.id;
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => {
              hapticFeedback('light');
              setActiveDashboardTab(tab.id);
              safeStorage.setItem('dashboard_active_tab', tab.id);
            }}
            className={cn(
              'flex-1 sm:flex-initial relative flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 min-h-[42px] rounded-xl text-xs font-extrabold transition-colors cursor-pointer z-10 whitespace-nowrap',
              isActive
                ? 'text-slate-900 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            )}
          >
            {isActive && (
              <motion.div
                layoutId="activeDashboardTabPill"
                className="absolute inset-0 bg-white dark:bg-slate-800 rounded-xl shadow-xs border border-slate-200/70 dark:border-slate-700/70 -z-10"
                transition={{ type: 'spring', stiffness: 400, damping: 32 }}
              />
            )}
            <Icon
              size={15}
              className={cn(
                isActive
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-400 dark:text-slate-500'
              )}
            />
            <span className="hidden sm:inline">{tab.label}</span>
            <span className="sm:hidden">{tab.shortLabel}</span>
          </button>
        );
      })}
    </div>
  );
};
