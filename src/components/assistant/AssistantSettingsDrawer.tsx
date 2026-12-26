import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  CheckCircle2,
  Cpu,
  Eye,
  EyeOff,
  Key,
  Loader2,
  PlugZap,
  Shield,
  Trash2,
  X,
  AlertTriangle,
} from 'lucide-react';
import { cn, formatCurrency, hapticFeedback } from '../../utils';
import { AIAutoModeSettings } from '../../utils/aiAgent';
import {
  ASSISTANT_MODEL_OPTIONS,
  AssistantModelPreference,
  ConnectionTestResult,
  testGeminiConnection,
} from '../../services/aiAssistantService';

interface AssistantSettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  customApiKey: string;
  onCustomApiKeyChange: (val: string) => void;
  onSaveApiKey: () => void;
  onClearApiKey: () => void;
  hasCustomKeySaved: boolean;
  modelPreference: AssistantModelPreference;
  onModelPreferenceChange: (pref: AssistantModelPreference) => void;
  autoMode: AIAutoModeSettings;
  onToggleAutoMode: () => void;
  autoLimitInput: string;
  onAutoLimitInputChange: (val: string) => void;
  onSaveAutoModeLimit: () => void;
  currency: string;
  onConnectionTested?: (result: ConnectionTestResult) => void;
}

const AssistantSettingsDrawer: React.FC<AssistantSettingsDrawerProps> = ({
  isOpen,
  onClose,
  customApiKey,
  onCustomApiKeyChange,
  onSaveApiKey,
  onClearApiKey,
  hasCustomKeySaved,
  modelPreference,
  onModelPreferenceChange,
  autoMode,
  onToggleAutoMode,
  autoLimitInput,
  onAutoLimitInputChange,
  onSaveAutoModeLimit,
  currency,
  onConnectionTested,
}) => {
  const [showKeyText, setShowKeyText] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<ConnectionTestResult | null>(null);

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    hapticFeedback('light');
    try {
      const keyOverride = customApiKey.trim() || undefined;
      const res = await testGeminiConnection(keyOverride, modelPreference);
      setTestResult(res);
      onConnectionTested?.(res);
      hapticFeedback(res.ok ? 'success' : 'warning');
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="overflow-hidden mb-4"
        >
          <div className="p-5 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-lg space-y-5">
            {/* Header */}
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Key size={16} className="text-violet-500" />
                إعدادات المساعد الذكي والاتصال
              </h3>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
                aria-label="إغلاق الإعدادات"
              >
                <X size={16} />
              </button>
            </div>

            {/* API Key section */}
            <div className="space-y-2.5">
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed font-medium">
                أدخل مفتاح Gemini API الخاص بك من{' '}
                <a
                  href="https://aistudio.google.com/app/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="text-violet-600 dark:text-violet-400 underline font-bold"
                >
                  Google AI Studio
                </a>{' '}
                (يُحفظ محلياً في متصفحك فقط).
              </p>

              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <input
                    type={showKeyText ? 'text' : 'password'}
                    value={customApiKey}
                    onChange={(e) => {
                      onCustomApiKeyChange(e.target.value);
                      setTestResult(null);
                    }}
                    placeholder="AIzaSy..."
                    className="w-full pl-10 pr-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-violet-500 outline-none font-sans"
                    dir="ltr"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKeyText(!showKeyText)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    aria-label={showKeyText ? 'إخفاء المفتاح' : 'إظهار المفتاح'}
                  >
                    {showKeyText ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={onSaveApiKey}
                    className="px-5 py-2.5 bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-xs font-black transition-all cursor-pointer shrink-0 shadow-md shadow-violet-500/20"
                  >
                    حفظ
                  </button>
                  {hasCustomKeySaved && (
                    <button
                      type="button"
                      onClick={() => {
                        onClearApiKey();
                        setTestResult(null);
                      }}
                      className="px-3 py-2.5 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-600 dark:text-rose-400 rounded-xl text-xs font-black transition-all cursor-pointer shrink-0"
                      title="مسح المفتاح المحفوظ"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </div>

              {/* Connection Test Button + Result */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleTestConnection}
                  disabled={isTesting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-black transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isTesting ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <PlugZap size={14} className="text-emerald-600 dark:text-emerald-400" />
                  )}
                  <span>{isTesting ? 'جاري اختبار الاتصال...' : 'اختبار الاتصال الآن'}</span>
                </button>
                <span className="text-[10px] text-slate-400 font-bold">
                  يفحص صلاحية المفتاح والنموذج المتاح ووقت الاستجابة
                </span>
              </div>

              {testResult && (
                <div
                  className={cn(
                    'p-3 rounded-2xl border text-xs flex items-start gap-2.5',
                    testResult.ok
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                      : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                  )}
                >
                  {testResult.ok ? (
                    <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle size={16} className="text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1">
                    {testResult.ok ? (
                      <>
                        <p className="font-black">
                          الاتصال ناجح! النموذج النشط:{' '}
                          <span className="font-mono" dir="ltr">
                            {testResult.model}
                          </span>
                        </p>
                        <p className="text-[11px] opacity-80 font-bold">
                          زمن الاستجابة: {testResult.latencyMs} مللي ثانية
                          {testResult.discoveredCount ? ` • تم اكتشاف ${testResult.discoveredCount} نموذج متاح` : ''}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="font-black">{testResult.error?.userMessage}</p>
                        <p className="text-[11px] opacity-90">{testResult.error?.suggestion}</p>
                        {testResult.error?.technicalDetail && (
                          <p
                            className="text-[10px] font-mono opacity-75 break-all bg-black/5 dark:bg-white/5 px-2 py-1 rounded-lg"
                            dir="ltr"
                          >
                            {testResult.error.technicalDetail}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Model Selector */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center gap-2">
                <Cpu size={15} className="text-indigo-500" />
                <h4 className="text-xs font-black text-slate-900 dark:text-white">
                  نموذج الذكاء الاصطناعي
                </h4>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ASSISTANT_MODEL_OPTIONS.map((opt) => {
                  const selected = modelPreference === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        hapticFeedback('light');
                        onModelPreferenceChange(opt.value);
                        setTestResult(null);
                      }}
                      className={cn(
                        'p-3 rounded-2xl border text-right transition-all cursor-pointer',
                        selected
                          ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-400 dark:border-indigo-700'
                          : 'bg-slate-50/70 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-slate-900 dark:text-white">
                          {opt.label}
                        </span>
                        {selected && <CheckCircle2 size={14} className="text-indigo-600 dark:text-indigo-400" />}
                      </div>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                        {opt.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Phase 4: Optional Auto-Save Mode (OFF by default) */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Shield size={16} className="text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                  <div>
                    <h4 className="text-xs font-black text-slate-900 dark:text-white">
                      الوضع التلقائي الاختياري للمصاريف الصغيرة
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      معطّل افتراضياً. عند تفعيله تُحفظ فقط المصاريف الأقل من الحد المحدد تلقائياً مع زر تراجع. بقية العمليات تحتاج تأكيداً دائماً.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={autoMode.enabled}
                  onClick={onToggleAutoMode}
                  className={cn(
                    'w-12 h-7 rounded-full transition-colors relative shrink-0 cursor-pointer p-0.5',
                    autoMode.enabled ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
                  )}
                >
                  <span
                    className={cn(
                      'block w-6 h-6 rounded-full bg-white shadow-xs transition-transform',
                      autoMode.enabled ? '-translate-x-5' : 'translate-x-0'
                    )}
                  />
                </button>
              </div>

              {autoMode.enabled && (
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 shrink-0">
                    الحد الأقصى للمصروف ({currency}):
                  </label>
                  <input
                    type="number"
                    min="0.1"
                    step="any"
                    dir="ltr"
                    value={autoLimitInput}
                    onChange={(e) => onAutoLimitInputChange(e.target.value)}
                    className="w-28 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={onSaveAutoModeLimit}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
                  >
                    حفظ الحد
                  </button>
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                    الحد الحالي: {formatCurrency(autoMode.maxExpenseAmount, currency)}
                  </span>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default AssistantSettingsDrawer;
