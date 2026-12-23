import React, { useEffect, Suspense, lazy } from 'react';
import { motion } from 'motion/react';
import { useSearchParams, Navigate } from 'react-router-dom';
import { cn, hapticFeedback } from '../utils';
import {
  Layers,
  Wallet,
  Database,
  Sparkles,
  UserCircle,
  ChevronLeft,
  Info,
  Loader2,
  Palette,
  Zap,
  Bell,
} from 'lucide-react';
import { useAppContext } from '../store/AppContext';
import ProfileManager from './settings/ProfileManager';
import PageHeader from '../components/ui/PageHeader';

const CategoryManager = lazy(() => import('./settings/CategoryManager'));
const AccountManager = lazy(() => import('./settings/AccountManager'));
const DataManager = lazy(() => import('./settings/DataManager'));
const AIManager = lazy(() => import('./settings/AIManager'));
const AppearanceManager = lazy(() => import('./settings/AppearanceManager'));
const QuickTemplatesManager = lazy(() => import('./settings/QuickTemplatesManager'));
const AlertsManager = lazy(() => import('./settings/AlertsManager'));

type SettingsTab = 'profile' | 'appearance' | 'categories' | 'accounts' | 'templates' | 'alerts' | 'data' | 'ai';
const VALID_TABS: SettingsTab[] = ['profile', 'appearance', 'categories', 'accounts', 'templates', 'alerts', 'data', 'ai'];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      duration: 0.35,
      staggerChildren: 0.06,
    },
  },
};

const TABS = [
  {
    id: 'profile' as const,
    name: 'الملف الشخصي والإنجازات',
    icon: UserCircle,
    description: 'الاسم، الميزانية اليومية، والتنبيهات والإنجازات',
    badgeColor: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400',
  },
  {
    id: 'appearance' as const,
    name: 'المظهر والألوان',
    icon: Palette,
    description: 'الألوان الرئيسية ودرجات الوضع المظلم',
    badgeColor: 'bg-primary-50 text-primary-600 dark:bg-primary-950/40 dark:text-primary-400',
  },
  {
    id: 'categories' as const,
    name: 'الفئات والتصنيفات',
    icon: Layers,
    description: 'تخصيص الفئات والرموز والألوان والتصنيفات الفرعية',
    badgeColor: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400',
  },
  {
    id: 'accounts' as const,
    name: 'الحسابات والأرصدة',
    icon: Wallet,
    description: 'إدارة الحسابات البنكية والمحفظة النقدية',
    badgeColor: 'bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400',
  },
  {
    id: 'templates' as const,
    name: 'القوالب السريعة',
    icon: Zap,
    description: 'إنشاء وتعديل قوالب المصاريف اليومية المعتادة',
    badgeColor: 'bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400',
  },
  {
    id: 'alerts' as const,
    name: 'التنبيهات والتذكير',
    icon: Bell,
    description: 'نسب تنبيه الميزانية وأيام التذكير بالاستحقاق',
    badgeColor: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400',
  },
  {
    id: 'data' as const,
    name: 'البيانات والنسخ الاحتياطي',
    icon: Database,
    description: 'تصدير واستيراد البيانات وخيارات الحفظ',
    badgeColor: 'bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400',
  },
  {
    id: 'ai' as const,
    name: 'المساعد الذكي',
    icon: Sparkles,
    description: 'خيارات التحليل الذكي والتنبيهات المالية',
    badgeColor: 'bg-purple-50 text-purple-600 dark:bg-purple-950/40 dark:text-purple-400',
  },
] as const;

const Settings = () => {
  const {
    userName,
    accounts,
    categories,
    offlineMode,
    user,
    login,
    logout,
    isAuthReady,
  } = useAppContext();

  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');

  const activeTab: SettingsTab =
    rawTab && VALID_TABS.includes(rawTab as SettingsTab)
      ? (rawTab as SettingsTab)
      : 'profile';

  useEffect(() => {
    const mainElement = document.querySelector('main');
    if (mainElement) {
      mainElement.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [activeTab]);

  if (rawTab === 'roundup') {
    return <Navigate to="/savings?tab=piggy" replace />;
  }

  const handleSelectTab = (tabId: SettingsTab) => {
    hapticFeedback('light');
    setSearchParams({ tab: tabId }, { replace: true });
  };

  const getTabBadge = (id: SettingsTab) => {
    switch (id) {
      case 'categories':
        return `${categories.length || 0}`;
      case 'accounts':
        return `${accounts.length || 0}`;
      case 'data':
        return offlineMode ? 'أوفلاين' : 'سحابي';
      case 'profile':
        return 'شخصي';
      case 'appearance':
        return 'مخصص';
      case 'templates':
        return 'سريع';
      case 'alerts':
        return 'تلقائي';
      default:
        return 'ذكي';
    }
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="w-full pb-24 space-y-6 font-tajawal"
    >
      <PageHeader
        title="الإعدادات"
        subtitle="تخصيص ملفك الشخصي، الفئات، الحسابات، النسخ الاحتياطي، وإعدادات المساعد الذكي."
        action={
          <div className="p-4 bg-slate-50 dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800/60 rounded-2xl flex flex-col gap-1.5 w-full md:w-auto text-right min-w-[240px] shadow-xs">
            {!isAuthReady ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] px-2 py-0.5 rounded-full font-black bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 flex items-center gap-1">
                    <Loader2 size={10} className="animate-spin" />
                    جاري التحقق...
                  </span>
                  <p className="text-[10px] font-bold text-slate-400">الحساب</p>
                </div>
                <p className="text-sm font-black text-slate-800 dark:text-white leading-tight">
                  جاري التثبت من الهوية...
                </p>
                <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
                <div className="flex items-center justify-center py-1">
                  <Loader2 size={16} className="animate-spin text-blue-500" />
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      'text-[10px] px-2 py-0.5 rounded-full font-black',
                      user
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                        : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                    )}
                  >
                    {user ? 'مزامنة سحابية نشطة' : 'حساب محلي'}
                  </span>
                  <p className="text-[10px] font-bold text-slate-400">الحساب</p>
                </div>

                <p className="text-sm font-black text-slate-800 dark:text-white leading-tight">
                  {user
                    ? user.displayName || user.email?.split('@')[0] || userName
                    : userName || 'المستخدم الحالي'}
                </p>

                {user?.email ? (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold text-right truncate" dir="ltr">
                    {user.email}
                  </p>
                ) : null}

                <div className="my-1 border-t border-slate-200 dark:border-slate-800" />

                <div className="flex items-center justify-between gap-2">
                  {user ? (
                    <button
                      type="button"
                      onClick={() => {
                        hapticFeedback('medium');
                        logout();
                      }}
                      className="text-xs text-rose-500 hover:text-rose-600 font-black underline cursor-pointer"
                    >
                      تسجيل الخروج
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        hapticFeedback('medium');
                        login();
                      }}
                      className="w-full py-1.5 px-3 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs rounded-xl shadow-xs transition-all cursor-pointer text-center"
                    >
                      تسجيل الدخول عبر Google
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="col-span-1 lg:col-span-3 space-y-4">
          <div className="hidden lg:block space-y-1 mb-2 pr-1">
            <h3 className="text-xs font-black text-slate-500 dark:text-slate-400">أقسام الإعدادات</h3>
          </div>

          <div className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-x-visible pb-2 lg:pb-0 scrollbar-none snap-x snap-mandatory bg-slate-50/60 dark:bg-slate-950/20 p-2 lg:p-2.5 rounded-2xl lg:rounded-3xl border border-slate-200/60 dark:border-slate-800">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              const Icon = tab.icon;
              return (
                <button
                  type="button"
                  key={tab.id}
                  onClick={() => handleSelectTab(tab.id)}
                  className={cn(
                    'flex lg:flex-row items-center gap-2 lg:gap-3 p-2.5 lg:p-3 rounded-xl lg:rounded-2xl transition-all text-right group relative overflow-hidden border cursor-pointer snap-center shrink-0 min-w-[140px] lg:min-w-0 flex-1 justify-center lg:justify-start',
                    isActive
                      ? 'bg-slate-900 border-slate-950 text-white dark:bg-white dark:border-white dark:text-slate-950 shadow-md'
                      : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 hover:bg-slate-100/80 dark:hover:bg-slate-800/60'
                  )}
                >
                  <div
                    className={cn(
                      'w-8 h-8 rounded-lg flex items-center justify-center transition-all shrink-0 border',
                      isActive
                        ? 'bg-white/15 border-white/15 text-white dark:bg-slate-900/10 dark:border-slate-900/15 dark:text-slate-950'
                        : 'bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 border-slate-100 dark:border-slate-800'
                    )}
                  >
                    <Icon size={16} />
                  </div>

                  <div className="text-right min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 justify-start">
                      <span
                        className={cn(
                          'text-xs font-black tracking-tight block truncate',
                          isActive ? 'text-white dark:text-slate-950' : 'text-slate-800 dark:text-slate-200'
                        )}
                      >
                        {tab.name}
                      </span>
                      <span
                        className={cn(
                          'hidden lg:inline-block text-[9px] font-black px-1.5 py-0.5 rounded-md min-w-[16px] text-center shrink-0',
                          isActive
                            ? 'bg-white/15 text-white dark:bg-slate-950/10 dark:text-slate-950'
                            : tab.badgeColor
                        )}
                      >
                        {getTabBadge(tab.id)}
                      </span>
                    </div>
                    <p
                      className={cn(
                        'hidden lg:block text-[10px] font-semibold truncate leading-normal mt-0.5',
                        isActive ? 'text-slate-300 dark:text-slate-600' : 'text-slate-400 dark:text-slate-500'
                      )}
                    >
                      {tab.description}
                    </p>
                  </div>

                  <ChevronLeft
                    size={14}
                    className={cn(
                      'hidden lg:block mr-auto transition-transform shrink-0',
                      isActive
                        ? 'text-white dark:text-slate-950'
                        : 'text-slate-300 dark:text-slate-600 group-hover:-translate-x-0.5'
                    )}
                  />
                </button>
              );
            })}
          </div>

          <div className="hidden lg:block p-4 bg-slate-50 dark:bg-slate-900/30 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-2 text-right">
            <div className="flex items-center gap-1.5 justify-start text-xs font-black text-slate-600 dark:text-slate-300">
              <Info size={13} className="text-emerald-500" />
              <span>خصوصية بياناتك</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed font-medium">
              جميع مصاريفك وحساباتك وفئاتك محفوظة محلياً وتعمل دون اتصال، مع إمكانية المزامنة السحابية عند تسجيل الدخول.
            </p>
          </div>
        </div>

        <div className="col-span-1 lg:col-span-9 w-full min-h-[480px] lg:min-h-[580px] relative flex flex-col">
          <div
            key={activeTab}
            className="bg-white dark:bg-slate-900 rounded-2xl md:rounded-[2rem] p-4 md:p-6 lg:p-8 shadow-xs border border-slate-200/70 dark:border-slate-800/80 w-full flex-1 flex flex-col min-h-[460px] lg:min-h-[560px] animate-page-enter"
          >
            <Suspense
              fallback={
                <div className="flex items-center justify-center flex-1 min-h-[240px]">
                  <Loader2 size={24} className="animate-spin text-emerald-500" />
                </div>
              }
            >
              {activeTab === 'profile' && <ProfileManager />}
              {activeTab === 'appearance' && <AppearanceManager />}
              {activeTab === 'categories' && <CategoryManager embedded />}
              {activeTab === 'accounts' && <AccountManager />}
              {activeTab === 'templates' && <QuickTemplatesManager />}
              {activeTab === 'alerts' && <AlertsManager />}
              {activeTab === 'data' && <DataManager />}
              {activeTab === 'ai' && <AIManager />}
            </Suspense>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default Settings;
