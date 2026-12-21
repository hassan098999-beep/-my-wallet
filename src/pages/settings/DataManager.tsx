import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useAppContext } from '../../store/AppContext';
import { DownloadCloud, UploadCloud, Smartphone, Trash, TriangleAlert, X, Save, Clock, Cloud, Database, WifiOff, FileText, FileSpreadsheet, Loader2, CalendarSync, Sparkles } from 'lucide-react';
import { ExportReportModal } from '../../components/ExportReportModal';
import { ImportPreviewModal, ImportCounts, ImportMode } from '../../components/settings/ImportPreviewModal';
import { cn, hapticFeedback, removeUndefinedFields } from '../../utils';
import { motion, AnimatePresence } from 'motion/react';
import { getBackupsFromDB, saveBackupToDB, deleteBackupFromDB, clearBackupsFromDB } from '../../utils/indexedDB';
import { collection, doc, setDoc as fsSetDoc, deleteDoc, getDocs, writeBatch } from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { deleteUser } from 'firebase/auth';

const setDoc = (ref: any, data: any, options?: any) => {
  return fsSetDoc(ref, removeUndefinedFields(data), options);
};

import { BackupRecord } from '../../types';
import { format } from 'date-fns';
import { ar } from 'date-fns/locale';

const DataManager = () => {
  const { 
    exportData, importData, resetData, user, login, logout, isAuthReady,
    expenses, recurringExpenses, categories, accounts, budgets, debts, gamaeyaList,
    dailyBudget, rollingBudgetEnabled, theme, currency, achievements,
    goals, income, notifications, hasCompletedOnboarding, userName,
    firstDayOfMonth, bestStreak, offlineMode, toggleOfflineMode,
    isPinSet, setAppPin, lockApp, autoLockMinutes, setAutoLockMinutes, lastBackupAt, recordBackupNow, migrateAugustDataToSeptember
  } = useAppContext();
  const cloudUid = user?.uid || auth.currentUser?.uid;
  
  const [deferredPrompt, setDeferredPrompt] = useState<any>(window.deferredPrompt || null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [clearBackupsOnReset, setClearBackupsOnReset] = useState(false);
  const [clearCloudOnReset, setClearCloudOnReset] = useState(true);
  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [isCreatingBackup, setIsCreatingBackup] = useState(false);
  const [backupToDelete, setBackupToDelete] = useState<string | null>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [pendingImport, setPendingImport] = useState<{
    fileName: string;
    jsonString: string;
    parsed: Record<string, any>;
  } | null>(null);
  
  const [showPinSetupModal, setShowPinSetupModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinConfirmInput, setPinConfirmInput] = useState('');

  const [showDeleteAccountConfirm, setShowDeleteAccountConfirm] = useState(false);
  const [confirmDisablePin, setConfirmDisablePin] = useState(false);
  const [pwaStatusInfo, setPwaStatusInfo] = useState<string[] | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  useEffect(() => {
    const handleInstallPrompt = () => {
      setDeferredPrompt(window.deferredPrompt);
    };
    window.addEventListener('pwa-install-prompt', handleInstallPrompt);

    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      window.deferredPrompt = e;
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('pwa-install-prompt', handleInstallPrompt);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const loadBackups = async () => {
    try {
      let localList = await getBackupsFromDB();
      if (cloudUid && !offlineMode) {
        try {
          const snap = await getDocs(collection(db, 'users', cloudUid, 'backups'));
          const cloudList = snap.docs.map(doc => doc.data() as BackupRecord);
          const mergedMap = new Map();
          localList.forEach(b => mergedMap.set(b.id, b));
          cloudList.forEach(b => mergedMap.set(b.id, b));
          localList = Array.from(mergedMap.values()).sort((a,b) => b.createdAt.localeCompare(a.createdAt));
        } catch(err) {
          console.error("Failed to load cloud backups", err);
        }
      }
      setBackups(localList);
    } catch(err) {
      console.error("Failed to load local backups", err);
    }
  };

  useEffect(() => {
    loadBackups();
  }, [user]);

  const handleCreateBackup = async () => {
    setIsCreatingBackup(true);
    hapticFeedback('medium');
    const currentData = {
      expenses, recurringExpenses, categories, accounts, budgets,
      dailyBudget, rollingBudgetEnabled, theme, currency, achievements,
      goals, income, notifications, hasCompletedOnboarding, userName,
      firstDayOfMonth, bestStreak
    };
    
    const newBackup: BackupRecord = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      name: `نسخة ${format(new Date(), 'd MMMM yyyy HH:mm', { locale: ar })}`,
      version: '1.0',
      data: JSON.stringify(currentData),
    };
    
    try {
      await saveBackupToDB(newBackup);
      if (cloudUid && !offlineMode) {
        await setDoc(doc(db, 'users', cloudUid, 'backups', newBackup.id), newBackup);
      }
      recordBackupNow();
      toast.success('تم إنشاء نسخة احتياطية بنجاح!');
      await loadBackups();
    } catch(err) {
      console.error(err);
      toast.error('حدث عطل في حفظ النسخة الاحتياطية');
    } finally {
      setIsCreatingBackup(false);
    }
  };

  const currentCounts: ImportCounts = useMemo(() => ({
    expenses: expenses.length,
    income: income.length,
    categories: categories.length,
    accounts: accounts.length,
    budgets: budgets.length,
    goals: goals.length,
    debts: debts.length,
    gamaeyaList: gamaeyaList.length,
    recurringExpenses: recurringExpenses.length,
  }), [expenses.length, income.length, categories.length, accounts.length, budgets.length, goals.length, debts.length, gamaeyaList.length, recurringExpenses.length]);

  const newCounts: Partial<ImportCounts> | undefined = useMemo(() => {
    const parsed = pendingImport?.parsed;
    if (!parsed) return undefined;
    const countNew = (existing: any[], incoming: unknown, keyField = 'id') => {
      if (!Array.isArray(incoming)) return 0;
      const seen = new Set(existing.map((item) => item?.[keyField]).filter(Boolean));
      let added = 0;
      for (const item of incoming) {
        const key = item?.[keyField];
        if (!key) {
          added++;
        } else if (!seen.has(key)) {
          seen.add(key);
          added++;
        }
      }
      return added;
    };
    const incomingGamaeya = Array.isArray(parsed.gamaeyaList)
      ? parsed.gamaeyaList
      : Array.isArray(parsed.gamaeyas)
      ? parsed.gamaeyas
      : [];
    return {
      expenses: countNew(expenses, parsed.expenses),
      income: countNew(income, parsed.income),
      categories: countNew(categories, parsed.categories),
      accounts: countNew(accounts, parsed.accounts),
      budgets: countNew(budgets, parsed.budgets, 'month'),
      goals: countNew(goals, parsed.goals),
      debts: countNew(debts, parsed.debts),
      gamaeyaList: countNew(gamaeyaList, incomingGamaeya),
      recurringExpenses: countNew(recurringExpenses, parsed.recurringExpenses),
    };
  }, [pendingImport, expenses, income, categories, accounts, budgets, goals, debts, gamaeyaList, recurringExpenses]);

  const openImportPreview = (fileName: string, jsonString: string) => {
    try {
      const parsed = JSON.parse(jsonString);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        toast.error('ملف النسخة الاحتياطية غير صالح');
        return;
      }
      setPendingImport({ fileName, jsonString, parsed });
    } catch {
      toast.error('تعذر قراءة ملف JSON، تأكد من صلاحية الملف');
    }
  };

  const handleRestoreBackup = (record: BackupRecord) => {
    hapticFeedback('light');
    openImportPreview(record.name, record.data);
  };

  const handleConfirmImport = (mode: ImportMode) => {
    if (!pendingImport) return;
    const ok = importData(pendingImport.jsonString, { mode });
    if (ok) {
      setPendingImport(null);
    }
  };

  const handleDeleteBackup = (id: string) => {
    setBackupToDelete(id);
  };

  const confirmDeleteBackup = async () => {
    if (backupToDelete) {
      hapticFeedback('medium');
      try {
        await deleteBackupFromDB(backupToDelete);
        if (cloudUid && !offlineMode) {
          await deleteDoc(doc(db, 'users', cloudUid, 'backups', backupToDelete));
        }
        toast.success('تم حذف النسخة الاحتياطية');
        await loadBackups();
      } catch(err) {
        toast.error('لم نتمكن من حذف النسخة');
      } finally {
        setBackupToDelete(null);
      }
    }
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) {
      return;
    }
    hapticFeedback('medium');
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
      window.deferredPrompt = null;
    }
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      hapticFeedback('medium');
      const fileName = file.name;
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target?.result;
        if (typeof content === 'string') {
          openImportPreview(fileName, content);
        } else {
          toast.error('تعذر قراءة محتوى الملف');
        }
      };
      reader.onerror = () => {
        toast.error('حدث خطأ أثناء قراءة الملف');
      };
      reader.readAsText(file);
    }
    e.target.value = '';
  };

  const handleExport = (format: 'json' | 'csv') => {
    hapticFeedback('medium');
    exportData(format);
  };

  const handleExportPDF = () => {
    hapticFeedback('medium');
    setShowExportModal(true);
  };

  const checkPwaStatus = async () => {
    hapticFeedback('light');
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone;
    let swLabel = 'غير مدعوم';
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      swLabel = registrations.length > 0 ? 'مسجل ويعمل' : 'غير مسجل';
    }
    const inFrame = window.self !== window.top;
    setPwaStatusInfo([
      `وضع التثبيت المستقل: ${isStandalone ? 'مفعّل' : 'غير مفعّل'}`,
      `Service Worker: ${swLabel}`,
      `إمكانية التثبيت المباشر: ${window.deferredPrompt ? 'متاحة' : 'غير متاحة حالياً'}`,
      `داخل إطار معاينة: ${inFrame ? 'نعم' : 'لا'}`,
    ]);
    toast.success('تم فحص حالة التثبيت');
  };

  const deleteCloudSubcollections = async (uid: string, subcollections: string[]): Promise<boolean> => {
    let allSucceeded = true;
    for (const colName of subcollections) {
      try {
        const snap = await getDocs(collection(db, 'users', uid, colName));
        if (snap.empty) continue;
        // Commit deletions in chunks of 400 to stay safely within Firestore batch limits
        for (let i = 0; i < snap.docs.length; i += 400) {
          const batch = writeBatch(db);
          snap.docs.slice(i, i + 400).forEach((docSnap) => {
            batch.delete(doc(db, 'users', uid, colName, docSnap.id));
          });
          await batch.commit();
        }
      } catch (err) {
        console.error(`Failed to clear cloud subcollection ${colName}:`, err);
        allSucceeded = false;
      }
    }
    return allSucceeded;
  };

  const handleReset = async () => {
    if (isResetting) return;
    setIsResetting(true);
    hapticFeedback('error');

    try {
      const shouldClearCloud = Boolean(cloudUid && !offlineMode && clearCloudOnReset);
      let cloudFullyCleared = true;

      if (shouldClearCloud && cloudUid) {
        const cols = [
          'expenses', 'income', 'categories', 'accounts',
          'goals', 'recurringExpenses', 'budgets', 'achievements', 'gamaeyas',
        ];
        if (clearBackupsOnReset) {
          cols.push('backups');
        }
        cloudFullyCleared = await deleteCloudSubcollections(cloudUid, cols);
      }

      if (clearBackupsOnReset) {
        try {
          await clearBackupsFromDB();
        } catch (err) {
          console.error('Failed to clear local backups:', err);
        }
      }

      resetData({ silent: true });
      await loadBackups();

      if (shouldClearCloud) {
        if (cloudFullyCleared) {
          toast.success('تم تصفير جميع البيانات المحلية والسحابية والأرصدة بنجاح');
        } else {
          toast.success('تم تصفير البيانات المحلية، وتعذر مسح بعض السجلات السحابية');
        }
      } else {
        toast.success('تم تصفير جميع البيانات والأرصدة بنجاح');
      }

      setShowResetConfirm(false);
      setClearBackupsOnReset(false);
    } catch (err) {
      console.error('Failed to reset data:', err);
      toast.error('حدث خطأ أثناء تصفير البيانات، يرجى المحاولة مرة أخرى');
    } finally {
      setIsResetting(false);
    }
  };

  const handleDeleteAccountPermanently = async () => {
    if (deleteConfirmText !== "حذف") {
      toast.error("يرجى كتابة كلمة 'حذف' بشكل صحيح لتأكيد الإجراء");
      return;
    }

    if (!user) {
      toast.error("لم يتم العثور على مستخدم مسجّل");
      return;
    }

    setIsDeletingAccount(true);
    hapticFeedback('error');

    try {
      const uid = cloudUid;
      if (uid) {
        const subcollections = [
          'expenses', 'income', 'categories', 'accounts',
          'goals', 'recurringExpenses', 'budgets', 'achievements', 'gamaeyas', 'backups'
        ];

        // 1. Delete all subcollection documents
        await deleteCloudSubcollections(uid, subcollections);

        // 2. Delete the main user doc
        await deleteDoc(doc(db, 'users', uid));
      }

      try {
        await clearBackupsFromDB();
      } catch (err) {
        console.error('Failed to clear local backups during account deletion:', err);
      }
      resetData({ silent: true });
      setBackups([]);
      logout();

      // 3. Delete the Auth user
      const currentUser = auth.currentUser;
      if (currentUser) {
        try {
          await deleteUser(currentUser);
          toast.success("تم حذف حسابك وجميع بياناتك نهائياً وبنجاح!");
        } catch (authError: any) {
          console.error("Auth user deletion failed", authError);
          if (authError.code === "auth/requires-recent-login") {
            toast.error("يرجى إعادة تسجيل الدخول أولاً ثم المحاولة مرة أخرى لأسباب أمنية.");
            await auth.signOut();
            return;
          } else {
            toast.error(`حدث خطأ أثناء حذف الحساب: ${authError.message}`);
          }
        }
      } else {
        toast.success("تم تصفير البيانات وحذف الملف الشخصي");
      }

      setShowDeleteAccountConfirm(false);
      setDeleteConfirmText('');
    } catch (err: any) {
      console.error("Failed to delete account", err);
      toast.error(`فشلت عملية الحذف: ${err.message}`);
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const inIframe = window.self !== window.top;
  const daysSinceBackup = lastBackupAt
    ? Math.max(0, Math.floor((Date.now() - new Date(lastBackupAt).getTime()) / (1000 * 60 * 60 * 24)))
    : null;
  const isBackupOverdue = daysSinceBackup === null || daysSinceBackup >= 7;

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Smart Backup Reminder Banner */}
      <div
        className={cn(
          'p-4 rounded-2xl md:rounded-3xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-right',
          isBackupOverdue
            ? 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-200/80 dark:border-amber-800/60'
            : 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200/70 dark:border-emerald-800/50'
        )}
      >
        <div className="flex items-start gap-2.5">
          <div
            className={cn(
              'w-9 h-9 rounded-xl flex items-center justify-center shrink-0',
              isBackupOverdue
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
            )}
          >
            {isBackupOverdue ? <TriangleAlert size={18} /> : <Clock size={18} />}
          </div>
          <div>
            <h3 className="text-xs md:text-sm font-black text-slate-900 dark:text-white">
              {daysSinceBackup === null
                ? 'تذكير: لم تقم بأخذ نسخة احتياطية بعد'
                : daysSinceBackup === 0
                ? 'تم تحديث نسختك الاحتياطية اليوم'
                : isBackupOverdue
                ? `مرّ ${daysSinceBackup} يوماً منذ آخر نسخة احتياطية`
                : `آخر نسخة احتياطية منذ ${daysSinceBackup} يوم`}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold mt-0.5">
              {isBackupOverdue
                ? 'ننصح بحفظ نسخة JSON أسبوعياً لحماية سجل مصاريفك وأهدافك.'
                : 'بياناتك مؤمّنة بنسخة حديثة ويمكنك استعادتها في أي وقت.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => handleExport('json')}
          className={cn(
            'px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer shrink-0 whitespace-nowrap',
            isBackupOverdue
              ? 'bg-amber-600 hover:bg-amber-500 text-white shadow-xs'
              : 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
          )}
        >
          تصدير نسخة الآن
        </button>
      </div>
      {/* Cloud Sync & Data Recovery Help Box */}
      <div className="p-4 md:p-5 rounded-2xl md:rounded-3xl bg-gradient-to-br from-indigo-500/10 via-blue-500/5 to-transparent border border-indigo-500/20 space-y-4 shadow-sm text-right">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-indigo-500/20">
            <Cloud className="size-5" />
          </div>
          <div className="flex-1">
            <h3 className="text-xs md:text-sm font-black text-slate-900 dark:text-white">
              طريقة استرجاع البيانات المفقودة والمزامنة السحابية 🔄
            </h3>
            <p className="text-[10px] md:text-xs text-slate-500 dark:text-slate-400 font-bold leading-relaxed mt-1">
              عند مسح بيانات المتصفح (Clear Cache)، تُحذف البيانات المحلية المؤقتة. يمكنك استعادة جميع بياناتك بدقة عبر الخيارين التاليين:
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          {/* Option 1: Google Sign-in */}
          <div className="p-3.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 dark:border-slate-800 space-y-2">
            <div className="flex items-center gap-2 font-black text-xs text-slate-900 dark:text-white">
              <span className="w-5 h-5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center text-[10px] shrink-0">1</span>
              <span>تسجيل الدخول مع Google (المزامنة السحابية)</span>
            </div>
            <p className="text-[10px] text-slate-400 font-bold leading-normal">
              إذا كنت قد استخدمت المزامنة سابقاً، اضغط هنا لتسجيل الدخول وسيقوم التطبيق بجلب كل مصاريفك وحساباتك من السحاب تلقائياً.
            </p>
            {!isAuthReady ? (
              <div className="flex items-center justify-center gap-2 p-2.5 bg-slate-100 dark:bg-slate-800 rounded-xl text-slate-500 dark:text-slate-400 text-xs font-black">
                <Loader2 size={16} className="animate-spin text-blue-500" />
                <span>جاري التحقق من الهوية...</span>
              </div>
            ) : user ? (
              <div className="flex items-center justify-between p-2.5 bg-emerald-50 dark:bg-emerald-950/30 rounded-xl border border-emerald-200/50 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 text-xs font-black">
                <span className="truncate">متصل: {user.email}</span>
                <button onClick={() => { hapticFeedback('medium'); logout(); }} className="text-[10px] underline text-rose-500 font-bold cursor-pointer shrink-0">
                  خروج
                </button>
              </div>
            ) : (
              <button
                onClick={() => { hapticFeedback('medium'); login(); }}
                className="w-full py-2.5 px-3 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs rounded-xl shadow-md shadow-blue-500/20 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Cloud size={16} />
                تسجيل الدخول مع Google للاستعادة
              </button>
            )}
          </div>

          {/* Option 2: Restore JSON Backup */}
          <div className="p-3.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 dark:border-slate-800 space-y-2">
            <div className="flex items-center gap-2 font-black text-xs text-slate-900 dark:text-white">
              <span className="w-5 h-5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center text-[10px] shrink-0">2</span>
              <span>استيراد نسخة احتياطية (JSON)</span>
            </div>
            <p className="text-[10px] text-slate-400 font-bold leading-normal">
              إذا قمت بتنزيل ملف نسخة احتياطية على جهازك سابقاً، يمكنك اختياره لإعادة كل البيانات فوراً.
            </p>
            <label className="w-full py-2.5 px-3 bg-amber-500 hover:bg-amber-600 text-white font-black text-xs rounded-xl shadow-md shadow-amber-500/20 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer text-center">
              <UploadCloud size={16} />
              اختر ملف JSON للرفع والاستعادة
              <input type="file" accept=".json" onChange={handleImport} className="hidden" />
            </label>
          </div>
        </div>
      </div>

      <div className="glass-card p-4 md:p-6 rounded-2xl md:rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 md:gap-4">
          <button onClick={() => handleExport('json')} className="flex flex-col items-center justify-center gap-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white px-4 py-4 rounded-xl font-black transition-all border border-slate-100 dark:border-slate-800 text-xs uppercase tracking-widest shadow-sm hover:shadow-md hover:scale-[1.02] cursor-pointer">
            <DownloadCloud className="text-primary-500 size-5" />
            تصدير JSON
          </button>

          <button onClick={() => handleExport('csv')} className="flex flex-col items-center justify-center gap-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white px-4 py-4 rounded-xl font-black transition-all border border-slate-100 dark:border-slate-800 text-xs uppercase tracking-widest shadow-sm hover:shadow-md hover:scale-[1.02] cursor-pointer">
            <DownloadCloud className="text-emerald-500 size-5" />
            تصدير CSV
          </button>

          <button type="button" onClick={handleExportPDF} className="flex flex-col items-center justify-center gap-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white px-4 py-4 rounded-xl font-black transition-all border border-slate-100 dark:border-slate-800 text-xs shadow-sm hover:shadow-md hover:scale-[1.02] cursor-pointer">
            <span className="flex items-center gap-1.5">
              <FileText className="text-rose-500 size-5" />
              <FileSpreadsheet className="text-emerald-600 size-5" />
            </span>
            تصدير PDF / Excel
          </button>
          
          <label className="flex flex-col items-center justify-center gap-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white px-4 py-4 rounded-xl font-black transition-all border border-slate-100 dark:border-slate-800 text-xs uppercase tracking-widest shadow-sm hover:shadow-md hover:scale-[1.02] cursor-pointer">
            <UploadCloud className="text-primary-500 size-5" />
            استيراد JSON
            <input type="file" accept=".json" onChange={handleImport} className="hidden" />
          </label>
        </div>

        {/* Date Repair & Migration Tool */}
        <div className="mt-6 pt-6 md:mt-8 md:pt-8 border-t border-slate-100 dark:border-slate-800">
          <div className="p-4 md:p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 shrink-0">
                  <CalendarSync size={20} />
                </div>
                <div>
                  <h4 className="text-xs md:text-sm font-black text-slate-900 dark:text-white">
                    أداة تصحيح ومزامنة التواريخ (أوت ⭢ سبتمبر الحالي)
                  </h4>
                  <p className="text-[10px] md:text-xs text-slate-500 dark:text-slate-400 font-bold">
                    إعادة ونقل العمليات التي تحولت بالخطأ لشهر أوت إلى شهر سبتمبر الحالي (2026-09).
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={async () => {
                    hapticFeedback('medium');
                    if (migrateAugustDataToSeptember) {
                      await migrateAugustDataToSeptember(false);
                    }
                  }}
                  className="px-4 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white text-[11px] font-black rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Sparkles size={14} />
                  <span>⚡ تصحيح ونقل لسبتمبر الحالي</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 pt-6 md:mt-8 md:pt-8 border-t border-slate-100 dark:border-slate-800">
          <div className="flex justify-between items-center mb-4 md:mb-6">
            <h3 className="text-[10px] md:text-xs font-black text-slate-900 dark:text-white uppercase tracking-widest flex items-center gap-2">
              <Database className="w-4 h-4 text-emerald-500" />
              النسخ الاحتياطية
            </h3>
            <button 
              onClick={handleCreateBackup}
              disabled={isCreatingBackup}
              className="px-3 py-2 bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] uppercase font-black tracking-widest rounded-xl transition-all flex items-center gap-2 disabled:opacity-50"
            >
              <Save size={14} />
              {isCreatingBackup ? 'جاري الحفظ...' : 'حفظ نسخة جديدة'}
            </button>
          </div>

          <div className="space-y-3">
            {backups.length === 0 ? (
              <div className="text-center py-6 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
                <p className="text-xs font-bold text-slate-400">لا توجد نسخ احتياطية محفوظة حالياً</p>
              </div>
            ) : (
              backups.map(backup => (
                <div key={backup.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-xl shadow-sm gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-slate-500">
                      <Clock size={20} />
                    </div>
                    <div>
                      <h4 className="text-xs font-black text-slate-900 dark:text-white">{backup.name}</h4>
                      <p className="text-[10px] text-slate-400 mt-1 flex items-center gap-1 font-bold text-right">
                        {user ? <Cloud size={10} className="text-indigo-400 inline" /> : <Database size={10} className="text-slate-400 inline" />}
                        {' '}{format(new Date(backup.createdAt), 'dd MMM yyyy, HH:mm')} - {(new Blob([backup.data]).size / 1024).toFixed(1)} KB
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => handleRestoreBackup(backup)}
                      className="px-4 py-2 bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all hover:bg-primary-200 dark:hover:bg-primary-900/50 flex-1 sm:flex-none text-center"
                    >
                      استعادة
                    </button>
                    <button 
                      onClick={() => handleDeleteBackup(backup.id)}
                      className="p-2 bg-rose-50 dark:bg-rose-900/20 text-rose-500 rounded-lg transition-all hover:bg-rose-100 dark:hover:bg-rose-900/40"
                    >
                      <Trash size={16} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="mt-6 pt-6 md:mt-8 md:pt-8 border-t border-slate-100 dark:border-slate-800">

          <div className="flex justify-between items-center mb-4 md:mb-6">
            <h3 className="text-[10px] md:text-xs font-black text-slate-900 dark:text-white uppercase tracking-widest">تثبيت التطبيق</h3>
            <button onClick={checkPwaStatus} className="text-[10px] text-slate-500 underline cursor-pointer">فحص حالة التثبيت</button>
          </div>

          {pwaStatusInfo && (
            <div className="mb-4 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 space-y-1.5 text-right">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-800 dark:text-slate-200">تقرير حالة PWA</span>
                <button
                  type="button"
                  onClick={() => setPwaStatusInfo(null)}
                  className="text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label="إغلاق التقرير"
                >
                  <X size={14} />
                </button>
              </div>
              {pwaStatusInfo.map((line, i) => (
                <p key={i} className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  • {line}
                </p>
              ))}
            </div>
          )}
          
          {inIframe ? (
            <div className="flex flex-col gap-3">
              <div className="p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/50 rounded-xl text-amber-800 dark:text-amber-400 text-sm font-bold text-center">
                لا يمكن تثبيت التطبيق من داخل نافذة العرض الحالية. يرجى فتح التطبيق في نافذة مستقلة لتتمكن من تثبيته.
              </div>
              <button 
                onClick={() => window.open(window.location.href, '_blank')}
                className="w-full flex items-center justify-center gap-2 md:gap-3 px-4 py-4 md:px-6 md:py-6 rounded-xl md:rounded-2xl font-black transition-all border text-sm md:text-base uppercase tracking-widest shadow-lg hover:scale-[1.01] bg-primary-600 text-white border-primary-500 shadow-primary-500/20"
              >
                <Smartphone className="size-5 md:size-6 text-white" />
                فتح في نافذة مستقلة للتثبيت
              </button>
            </div>
          ) : (
            <button 
              onClick={handleInstallClick}
              className={cn(
                "w-full flex items-center justify-center gap-2 md:gap-3 px-4 py-4 md:px-6 md:py-6 rounded-xl md:rounded-2xl font-black transition-all border text-sm md:text-base uppercase tracking-widest shadow-lg hover:scale-[1.01]",
                deferredPrompt 
                  ? "bg-primary-600 text-white border-primary-500 shadow-primary-500/20" 
                  : "bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700 opacity-60"
              )}
            >
              <Smartphone className={cn("size-5 md:size-6", deferredPrompt ? "text-white" : "text-slate-400")} />
              {deferredPrompt ? "تثبيت التطبيق على الهاتف" : "التطبيق مثبت بالفعل"}
            </button>
          )}
        </div>

        <div className="mt-6 md:mt-8 p-4 md:p-6 rounded-xl md:rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-700 text-center shadow-inner">
          <p className="text-[10px] md:text-xs text-slate-500 dark:text-slate-400 font-bold leading-relaxed uppercase tracking-widest">
            يتم حفظ بياناتك محلياً في متصفحك. ننصح بأخذ نسخة احتياطية بشكل دوري لضمان عدم فقدان بياناتك.
          </p>
        </div>

        <div className="mt-6 pt-6 md:mt-8 md:pt-8 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-400">
                <WifiOff size={20} />
              </div>
              <div className="space-y-0.5">
                <h3 className="text-sm font-black text-slate-900 dark:text-white tracking-tight">وضع عدم الاتصال</h3>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium leading-relaxed max-w-[200px]">
                  إيقاف المزامنة السحابية والعمل محلياً بالكامل.
                </p>
              </div>
            </div>
            <button
              onClick={() => {
                hapticFeedback('medium');
                toggleOfflineMode(!offlineMode);
              }}
              className={cn(
                "relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2",
                offlineMode ? "bg-primary-600" : "bg-slate-300 dark:bg-slate-700"
              )}
            >
              <span
                className={cn(
                  "inline-block h-4 w-4 transform rounded-full bg-white transition-transform",
                  offlineMode ? "translate-x-6" : "translate-x-1"
                )}
              />
            </button>
          </div>
        </div>

        {/* PIN Lock Management Card */}
        <div className="mt-6 pt-6 md:mt-8 md:pt-8 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3 text-right">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isPinSet ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/30 dark:text-emerald-400' : 'bg-slate-200 text-slate-500 dark:bg-slate-750 dark:text-slate-400'}`}>
                <Smartphone size={20} />
              </div>
              <div className="space-y-0.5">
                <h3 className="text-sm font-black text-slate-900 dark:text-white tracking-tight">حماية التطبيق برمز PIN</h3>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium leading-relaxed max-w-[200px]">
                  تأمين البيانات وعرض شاشة قفل قبل الولوج للحساب المالي.
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              {isPinSet ? (
                confirmDisablePin ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      id="btn_confirm_disable_pin"
                      onClick={async () => {
                        hapticFeedback('medium');
                        await setAppPin(null);
                        setConfirmDisablePin(false);
                        toast.success('تم إلغاء تفعيل رمز PIN');
                      }}
                      className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-black rounded-xl transition-all cursor-pointer"
                    >
                      تأكيد الإلغاء
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDisablePin(false)}
                      className="px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold rounded-xl cursor-pointer"
                    >
                      تراجع
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    id="btn_disable_pin"
                    onClick={() => {
                      hapticFeedback('light');
                      setConfirmDisablePin(true);
                    }}
                    className="px-3.5 py-1.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 dark:hover:bg-rose-950/50 text-rose-600 dark:text-rose-400 text-[10px] font-black rounded-xl transition-all border border-rose-100 dark:border-rose-905/40 cursor-pointer"
                  >
                    تعطيل رمز PIN
                  </button>
                )
              ) : (
                <button
                  type="button"
                  id="btn_enable_pin"
                  onClick={() => {
                    hapticFeedback('medium');
                    setShowPinSetupModal(true);
                  }}
                  className="px-3.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/30 dark:hover:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 text-[10px] font-black rounded-xl transition-all border border-emerald-100 dark:border-emerald-905/40 cursor-pointer"
                >
                  تفعيل رمز PIN
                </button>
              )}
            </div>
          </div>

          {isPinSet && (
            <div className="mt-3 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 space-y-3 text-right">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-black text-slate-900 dark:text-white">القفل التلقائي عند الخمول</h4>
                  <p className="text-[10px] text-slate-400 font-semibold mt-0.5">
                    يُقفل التطبيق تلقائياً بعد فترة من عدم التفاعل أو مغادرة الشاشة
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    hapticFeedback('medium');
                    lockApp();
                  }}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-900 text-[10px] font-black cursor-pointer shrink-0"
                >
                  قفل الآن
                </button>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { value: 0, label: 'معطل' },
                  { value: 1, label: 'دقيقة' },
                  { value: 5, label: '5 دقائق' },
                  { value: 15, label: '15 دقيقة' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      hapticFeedback('light');
                      setAutoLockMinutes(opt.value);
                      toast.success(
                        opt.value === 0
                          ? 'تم إيقاف القفل التلقائي'
                          : `سيُقفل التطبيق تلقائياً بعد ${opt.label}`
                      );
                    }}
                    className={cn(
                      'py-2 rounded-xl text-[11px] font-black border transition-all cursor-pointer',
                      autoLockMinutes === opt.value
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-slate-700 hover:bg-slate-100'
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="mt-8 pt-8 border-t border-rose-100 dark:border-rose-900/30 space-y-3">
          <h3 className="text-xs font-black text-rose-600 dark:text-rose-400 mb-4">منطقة الخطر</h3>
          <button 
            type="button"
            onClick={() => {
              setClearBackupsOnReset(false);
              setClearCloudOnReset(true);
              setShowResetConfirm(true);
            }}
            className="w-full flex items-center justify-center gap-2 md:gap-3 px-4 py-4 md:px-6 md:py-5 rounded-xl md:rounded-2xl font-black transition-all border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 text-sm md:text-base shadow-sm hover:bg-rose-100 dark:hover:bg-rose-900/40 cursor-pointer"
          >
            <Trash className="size-5 md:size-6" />
            تصفير جميع البيانات
          </button>

          {user && (
            <button 
              type="button"
              onClick={() => {
                hapticFeedback('error');
                setShowDeleteAccountConfirm(true);
              }}
              className="w-full flex items-center justify-center gap-2 md:gap-3 px-4 py-4 md:px-6 md:py-5 rounded-xl md:rounded-2xl font-black transition-all bg-rose-600 hover:bg-rose-700 text-white text-sm md:text-base shadow-lg shadow-rose-600/20 cursor-pointer"
            >
              <Trash className="size-5 md:size-6" />
              حذف الحساب والبيانات السحابية نهائياً
            </button>
          )}
        </div>
      </div>

      {typeof document !== 'undefined' && createPortal(
      <AnimatePresence>
        {showResetConfirm && (
          <div
            key="reset-confirm-modal"
            onClick={() => { if (!isResetting) setShowResetConfirm(false); }}
            className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in font-tajawal"
            dir="rtl"
          >
            <motion.div 
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl p-6 md:p-8 shadow-2xl border border-slate-100 dark:border-slate-800 text-right"
            >
              <div className="flex justify-between items-center mb-5">
                <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-900/30 flex items-center justify-center text-rose-600 dark:text-rose-400">
                  <TriangleAlert size={24} />
                </div>
                <button
                  type="button"
                  disabled={isResetting}
                  onClick={() => setShowResetConfirm(false)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <X size={24} />
                </button>
              </div>
              
              <h3 className="text-xl font-black text-slate-900 dark:text-white mb-2">تأكيد تصفير البيانات</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 font-bold mb-5 leading-relaxed">
                سيتم حذف جميع المصاريف، الدخل، الميزانيات، الأهداف، الديون، والجمعيات، وتصفير أرصدة الحسابات إلى <span dir="ltr" className="font-mono tabular-nums font-black text-slate-800 dark:text-slate-200">0.000</span> وإعادة الفئات للافتراضية. لا يمكن التراجع عن هذا الإجراء.
              </p>

              <div className="space-y-2.5 mb-6">
                {cloudUid && !offlineMode && (
                  <label className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={clearCloudOnReset}
                      disabled={isResetting}
                      onChange={(e) => setClearCloudOnReset(e.target.checked)}
                      className="size-4 rounded accent-rose-600 cursor-pointer"
                    />
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      حذف البيانات السحابية المتزامنة أيضاً
                    </span>
                  </label>
                )}

                {backups.length > 0 && (
                  <label className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={clearBackupsOnReset}
                      disabled={isResetting}
                      onChange={(e) => setClearBackupsOnReset(e.target.checked)}
                      className="size-4 rounded accent-rose-600 cursor-pointer"
                    />
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      حذف النسخ الاحتياطية المحفوظة ({backups.length}) أيضاً
                    </span>
                  </label>
                )}
              </div>
              
              <div className="grid grid-cols-2 gap-3">
                <button 
                  type="button"
                  disabled={isResetting}
                  onClick={() => setShowResetConfirm(false)}
                  className="py-3.5 rounded-2xl font-black text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all text-sm cursor-pointer disabled:opacity-50"
                >
                  إلغاء
                </button>
                <button 
                  type="button"
                  disabled={isResetting}
                  onClick={handleReset}
                  className="py-3.5 rounded-2xl font-black bg-rose-600 text-white shadow-lg shadow-rose-600/20 hover:bg-rose-700 transition-all text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {isResetting ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>جاري التصفير...</span>
                    </>
                  ) : (
                    <span>نعم، صفّر الكل</span>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {backupToDelete && (
          <div key="delete-backup-modal" className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in font-tajawal" dir="rtl">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl p-6 md:p-8 shadow-md border border-slate-100 dark:border-slate-800"
            >
              <div className="flex justify-between items-center mb-6">
                <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-900/30 flex items-center justify-center text-rose-600 dark:text-rose-400">
                  <TriangleAlert size={24} />
                </div>
                <button onClick={() => setBackupToDelete(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors">
                  <X size={24} />
                </button>
              </div>
              
              <h3 className="text-xl font-black text-slate-900 dark:text-white mb-2">حذف نسخة احتياطية</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 font-bold mb-8 leading-relaxed">
                هل أنت متأكد من حذف هذه النسخة الاحتياطية نهائياً؟ ستختفي البيانات ولن تتمكن من استعادتها مرة أخرى.
              </p>
              
              <div className="grid grid-cols-2 gap-4">
                <button 
                  onClick={() => setBackupToDelete(null)}
                  className="py-4 rounded-2xl font-black text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all text-sm uppercase tracking-widest"
                >
                  إلغاء
                </button>
                <button 
                  onClick={confirmDeleteBackup}
                  className="py-4 rounded-2xl font-black bg-rose-600 text-white shadow-lg shadow-rose-600/20 hover:bg-rose-700 transition-all text-sm uppercase tracking-widest"
                >
                  حذف نهائي
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {showPinSetupModal && (
          <div key="pin-setup-modal" className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in font-tajawal" dir="rtl">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-3xl p-6 md:p-8 shadow-md border border-slate-100 dark:border-slate-800 text-right z-50"
            >
              <div className="flex justify-between items-center mb-6">
                <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                  <Smartphone size={24} />
                </div>
                <button onClick={() => { setShowPinSetupModal(false); setPinInput(''); setPinConfirmInput(''); }} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer">
                  <X size={24} />
                </button>
              </div>
              
              <h3 className="text-xl font-black text-slate-900 dark:text-white mb-2">ضبط رمز PIN السري</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-bold mb-6 leading-relaxed">
                رمز PIN يتكون من 4 أرقام لمنع أي شخص ممسك بهاتفك من معاينة معاملاتك المالية.
              </p>

              <div className="space-y-4 mb-6">
                <div>
                  <label className="block text-xs font-black text-slate-500 dark:text-slate-400 mb-2">رمز PIN الجديد:</label>
                  <input 
                    type="password" 
                    maxLength={4}
                    pattern="[0-9]*"
                    inputMode="numeric"
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••"
                    className="w-full text-center text-2xl font-black tracking-widest py-3 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                
                <div>
                  <label className="block text-xs font-black text-slate-500 dark:text-slate-400 mb-2">تأكيد رمز PIN الجديد:</label>
                  <input 
                    type="password" 
                    maxLength={4}
                    pattern="[0-9]*"
                    inputMode="numeric"
                    value={pinConfirmInput}
                    onChange={(e) => setPinConfirmInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••"
                    className="w-full text-center text-2xl font-black tracking-widest py-3 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <button 
                  onClick={() => { setShowPinSetupModal(false); setPinInput(''); setPinConfirmInput(''); }}
                  className="py-3 rounded-xl font-black text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all text-xs cursor-pointer"
                >
                  إلغاء
                </button>
                <button 
                  onClick={async () => {
                    hapticFeedback('medium');
                    if (pinInput.length !== 4) {
                      toast.error('يجب أن يتكون رمز PIN من 4 أرقام بالضبط');
                      return;
                    }
                    if (pinInput !== pinConfirmInput) {
                      toast.error('الرمزين غير متطابقين، يرجى التحقق');
                      return;
                    }
                    const ok = await setAppPin(pinInput);
                    if (ok) {
                      toast.success('تم تفعيل رمز PIN الجديد بنجاح!');
                      setShowPinSetupModal(false);
                      setPinInput('');
                      setPinConfirmInput('');
                    }
                  }}
                  className="py-3 rounded-xl font-black bg-emerald-600 text-white shadow-lg shadow-emerald-600/20 hover:bg-emerald-700 transition-all text-xs cursor-pointer"
                >
                  حفظ الرمز السري
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {showDeleteAccountConfirm && (
          <div key="delete-account-modal" className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in text-right font-tajawal" dir="rtl">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-3xl p-6 md:p-8 shadow-md border border-slate-100 dark:border-slate-800 z-50"
            >
              <div className="flex justify-between items-center mb-6">
                <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-905/30 flex items-center justify-center text-rose-600 dark:text-rose-450">
                  <TriangleAlert size={24} />
                </div>
                <button 
                  onClick={() => { setShowDeleteAccountConfirm(false); setDeleteConfirmText(''); }} 
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
                >
                  <X size={24} />
                </button>
              </div>
              
              <h3 className="text-xl font-black text-rose-600 dark:text-rose-400 mb-2">حذف الحساب نهائياً؟</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-bold mb-6 leading-relaxed">
                سيتم مسح كافة سجلات المصاريف والمستندات المحفوظة سحابياً، وحذف وثيقة حسابك بالكامل من مزود الخدمة. هذا الإجراء غير قابل للتراجع.
              </p>

              <div className="space-y-4 mb-6">
                <div>
                  <label className="block text-[10px] font-black text-rose-500 dark:text-rose-400 mb-2 uppercase tracking-wider">
                    اكتب كلمة "<span className="underline font-black">حذف</span>" لتأكيد رغبتك:
                  </label>
                  <input 
                    type="text" 
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder="حذف"
                    className="w-full text-center text-lg font-black py-2.5 px-4 rounded-xl border border-rose-200 dark:border-rose-909/30 bg-rose-50/30 dark:bg-rose-950/10 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <button 
                  type="button"
                  onClick={() => { setShowDeleteAccountConfirm(false); setDeleteConfirmText(''); }}
                  className="py-3 rounded-xl font-black text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all text-xs cursor-pointer"
                  disabled={isDeletingAccount}
                >
                  إلغاء
                </button>
                <button 
                  type="button"
                  onClick={handleDeleteAccountPermanently}
                  disabled={isDeletingAccount || deleteConfirmText !== 'حذف'}
                  className="py-3 rounded-xl font-black bg-rose-600 hover:bg-rose-700 text-white shadow-lg shadow-rose-600/20 transition-all text-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isDeletingAccount ? "جاري الحذف..." : "حذف نهائي"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>,
      document.body
      )}

      <ExportReportModal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
      />

      <ImportPreviewModal
        isOpen={Boolean(pendingImport)}
        fileName={pendingImport?.fileName || ''}
        parsed={pendingImport?.parsed || null}
        currentCounts={currentCounts}
        newCounts={newCounts}
        onClose={() => setPendingImport(null)}
        onConfirm={handleConfirmImport}
      />
    </div>
  );
};

export default DataManager;
