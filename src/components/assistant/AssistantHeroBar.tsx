import React from 'react';
import {
  Activity,
  BarChart3,
  Flame,
  History,
  MessageSquare,
  Shield,
  Sparkles,
  Wifi,
  WifiOff,
  AlertTriangle,
} from 'lucide-react';
import { cn, formatCurrency, hapticFeedback } from '../../utils';

export type AssistantTab = 'chat' | 'habits' | 'activity';

interface AssistantHeroBarProps {
  activeTab: AssistantTab;
  onTabChange: (tab: AssistantTab) => void;
  totalBalance: number;
  currentMonthTotalSpend: number;
  budgetAmount?: number;
  topCategory?: { categoryName: string; sharePercent: number };
  currency: string;
  habitsScore?: number;
  activeAiOperationsCount: number;
  isLoading: boolean;
  onAuditClick: () => void;
  isOnline: boolean;
  apiKeyMissing: boolean;
  autoModeEnabled: boolean;
  autoModeLimit: number;
  lastWorkingModel: string | null;
  onOpenSettings: () => void;
}

const AssistantHeroBar: React.FC<AssistantHeroBarProps> = ({
  activeTab,
  onTabChange,
  totalBalance,
  currentMonthTotalSpend,
  budgetAmount,
  topCategory,
  currency,
  habitsScore,
  activeAiOperationsCount,
  isLoading,
  onAuditClick,
  isOnline,
  apiKeyMissing,
  autoModeEnabled,
  autoModeLimit,
  lastWorkingModel,
  onOpenSettings,
}) => {
  return (
    <div className="space-y-3 mb-4">
      {/* Status & Quick Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            hapticFeedback('light');
            onOpenSettings();
          }}
          className={cn(
            'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-black border transition-colors cursor-pointer',
            !isOnline
              ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
              : apiKeyMissing
              ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
              : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
          )}
        >
          {!isOnline ? (
            <>
              <WifiOff size={13} />
              <span>غير متصل بالإنترنت</span>
            </>
          ) : apiKeyMissing ? (
            <>
              <AlertTriangle size={13} />
              <span>مفتاح API مطلوب — اضغط للإعداد</span>
            </>
          ) : (
            <>
              <Wifi size={13} />
              <span>متصل وجاهز</span>
              {lastWorkingModel && (
                <span className="font-mono text-[10px] opacity-80 mr-1" dir="ltr">
                  {lastWorkingModel}
                </span>
              )}
            </>
          )}
        </button>

        {autoModeEnabled && (
          <button
            type="button"
            onClick={() => {
              hapticFeedback('light');
              onOpenSettings();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-black bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 cursor-pointer"
          >
            <Shield size={12} />
            <span>حفظ تلقائي للمصاريف ≤ {formatCurrency(autoModeLimit, currency)}</span>
          </button>
        )}

        <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
          <Sparkles size={11} className="text-violet-500" />
          <span>يدعم الدارجة التونسية، العربية، والفرنسية</span>
        </span>
      </div>

      {/* Live Financial Context Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs">
          <span className="text-[10px] text-slate-400 font-bold block">إجمالي الرصيد</span>
          <span className="text-sm font-black text-slate-900 dark:text-white font-sans">
            {formatCurrency(totalBalance, currency)}
          </span>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs">
          <span className="text-[10px] text-slate-400 font-bold block">مصاريف هذا الشهر</span>
          <span className="text-sm font-black text-rose-600 dark:text-rose-400 font-sans">
            {formatCurrency(currentMonthTotalSpend, currency)}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            hapticFeedback('light');
            onTabChange('habits');
          }}
          className="p-3.5 bg-white dark:bg-slate-900 hover:border-amber-400/60 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs text-right transition-colors cursor-pointer"
        >
          <span className="text-[10px] text-slate-400 font-bold flex items-center gap-1">
            <Flame size={11} className="text-amber-500" />
            أعلى فئة هذا الشهر
          </span>
          <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate block">
            {topCategory
              ? `${topCategory.categoryName} (${topCategory.sharePercent}%)`
              : budgetAmount
              ? `ميزانية: ${formatCurrency(budgetAmount, currency)}`
              : 'لا توجد مصاريف'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            onTabChange('chat');
            onAuditClick();
          }}
          disabled={isLoading}
          className="p-3.5 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white rounded-2xl shadow-md shadow-indigo-500/15 flex items-center justify-between transition-all cursor-pointer active:scale-95 text-right disabled:opacity-50"
        >
          <div>
            <span className="text-[10px] text-violet-200 font-bold block">فحص فوري</span>
            <span className="text-xs font-black">العافية المالية</span>
          </div>
          <Activity size={18} className="shrink-0" />
        </button>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="p-1.5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={() => {
            hapticFeedback('light');
            onTabChange('chat');
          }}
          className={cn(
            'py-2.5 px-2 sm:px-4 rounded-xl text-[11px] sm:text-sm font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer',
            activeTab === 'chat'
              ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          )}
        >
          <MessageSquare size={15} />
          <span>المحادثة الذكية</span>
        </button>

        <button
          type="button"
          onClick={() => {
            hapticFeedback('light');
            onTabChange('habits');
          }}
          className={cn(
            'py-2.5 px-2 sm:px-4 rounded-xl text-[11px] sm:text-sm font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer',
            activeTab === 'habits'
              ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          )}
        >
          <BarChart3 size={15} />
          <span>العادات والتوفير</span>
          {typeof habitsScore === 'number' && (
            <span
              className={cn(
                'hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-sans font-black',
                activeTab === 'habits'
                  ? 'bg-white/20 text-white'
                  : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
              )}
            >
              {habitsScore}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            hapticFeedback('light');
            onTabChange('activity');
          }}
          className={cn(
            'py-2.5 px-2 sm:px-4 rounded-xl text-[11px] sm:text-sm font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer',
            activeTab === 'activity'
              ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          )}
        >
          <History size={15} />
          <span>سجل الذكاء</span>
          {activeAiOperationsCount > 0 && (
            <span
              className={cn(
                'px-1.5 py-0.5 rounded-full text-[10px] font-sans font-black',
                activeTab === 'activity'
                  ? 'bg-white/20 text-white'
                  : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
              )}
            >
              {activeAiOperationsCount}
            </span>
          )}
        </button>
      </div>
    </div>
  );
};

export default AssistantHeroBar;
