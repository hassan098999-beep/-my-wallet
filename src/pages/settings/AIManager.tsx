import React, { useState, useEffect } from 'react';
import {
  Key,
  Save,
  CircleCheck,
  Eye,
  EyeOff,
  PlugZap,
  Loader2,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { cn, safeStorage } from '../../utils';
import {
  ConnectionTestResult,
  testGeminiConnection,
} from '../../services/aiAssistantService';

const AIManager = () => {
  const [apiKey, setApiKey] = useState('');
  const [isSaved, setIsSaved] = useState(false);
  const [showKeyText, setShowKeyText] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<ConnectionTestResult | null>(null);

  useEffect(() => {
    const savedKey = safeStorage.getItem('gemini_api_key');
    if (savedKey) {
      setApiKey(savedKey);
      setIsSaved(true);
    }
  }, []);

  const handleSave = () => {
    if (apiKey.trim()) {
      safeStorage.setItem('gemini_api_key', apiKey.trim());
      setIsSaved(true);
      toast.success('تم حفظ مفتاح API بنجاح');
    } else {
      safeStorage.removeItem('gemini_api_key');
      setIsSaved(false);
      setTestResult(null);
      toast.success('تم إزالة مفتاح API');
    }
  };

  const handleTest = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      const res = await testGeminiConnection(apiKey.trim() || undefined);
      setTestResult(res);
      if (res.ok) {
        toast.success(`الاتصال ناجح (${res.model})`);
      } else {
        toast.error('فشل اختبار الاتصال');
      }
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="space-y-4 md:space-y-6">
      <div className="glass-card p-4 md:p-6 rounded-2xl md:rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 rounded-xl">
            <Key className="size-5 md:size-6" />
          </div>
          <div>
            <h2 className="text-sm md:text-base font-black text-slate-900 dark:text-white">
              إعدادات المساعد الذكي
            </h2>
            <p className="text-[10px] md:text-xs text-slate-500 dark:text-slate-400 font-medium">
              أدخل مفتاح Gemini API الخاص بك لتفعيل المساعد الذكي واختبر الاتصال مباشرة.
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
              مفتاح Gemini API
            </label>
            <div className="relative">
              <input
                type={showKeyText ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => {
                  setApiKey(e.target.value);
                  setIsSaved(false);
                  setTestResult(null);
                }}
                placeholder="AIzaSy..."
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl pl-12 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/50 transition-all dark:text-white font-sans"
                dir="ltr"
              />
              <button
                type="button"
                onClick={() => setShowKeyText(!showKeyText)}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                aria-label={showKeyText ? 'إخفاء المفتاح' : 'إظهار المفتاح'}
              >
                {showKeyText ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleTest}
              disabled={isTesting}
              className="flex items-center gap-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 px-4 py-2.5 rounded-xl text-xs font-black transition-colors cursor-pointer disabled:opacity-50"
            >
              {isTesting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <PlugZap className="size-4 text-emerald-600 dark:text-emerald-400" />
              )}
              <span>{isTesting ? 'جاري الاختبار...' : 'اختبار الاتصال'}</span>
            </button>

            <button
              type="button"
              onClick={handleSave}
              className="flex items-center gap-2 bg-primary-500 text-white px-6 py-2.5 rounded-xl text-xs font-black hover:bg-primary-600 transition-colors shadow-lg shadow-primary-500/20 cursor-pointer"
            >
              {isSaved ? <CircleCheck className="size-4" /> : <Save className="size-4" />}
              {isSaved ? 'تم الحفظ' : 'حفظ المفتاح'}
            </button>
          </div>

          {testResult && (
            <div
              className={cn(
                'p-3.5 rounded-2xl border text-xs flex items-start gap-2.5',
                testResult.ok
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                  : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
              )}
            >
              {testResult.ok ? (
                <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="size-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                {testResult.ok ? (
                  <>
                    <p className="font-black">
                      الاتصال ناجح — النموذج النشط:{' '}
                      <span className="font-mono" dir="ltr">
                        {testResult.model}
                      </span>
                    </p>
                    <p className="text-[11px] opacity-80">
                      زمن الاستجابة: {testResult.latencyMs} مللي ثانية
                      {testResult.discoveredCount ? ` • تم اكتشاف ${testResult.discoveredCount} نموذج متاح` : ''}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-black">{testResult.error?.userMessage}</p>
                    <p className="text-[11px] opacity-90">{testResult.error?.suggestion}</p>
                    {testResult.error?.technicalDetail && (
                      <p className="text-[10px] font-mono opacity-75 break-all" dir="ltr">
                        {testResult.error.technicalDetail}
                      </p>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 p-4 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800/30">
          <h3 className="text-xs font-bold text-blue-800 dark:text-blue-300 mb-2">
            كيف أحصل على مفتاح API؟
          </h3>
          <ol className="text-[10px] md:text-xs text-blue-700 dark:text-blue-400 space-y-2 list-decimal list-inside">
            <li>
              اذهب إلى موقع{' '}
              <a
                href="https://aistudio.google.com/app/apikey"
                target="_blank"
                rel="noreferrer"
                className="underline font-bold"
              >
                Google AI Studio
              </a>
            </li>
            <li>قم بتسجيل الدخول بحساب Google الخاص بك</li>
            <li>اضغط على "Create API key"</li>
            <li>انسخ المفتاح والصقه في الحقل أعلاه ثم اضغط «اختبار الاتصال»</li>
          </ol>
          <p className="text-[10px] text-blue-600 dark:text-blue-500 mt-3 font-medium">
            ملاحظة: يتم حفظ المفتاح محلياً في متصفحك فقط ولا يتم إرساله لأي جهة خارجية سوى خوادم
            Google لتشغيل الذكاء الاصطناعي.
          </p>
        </div>
      </div>
    </div>
  );
};

export default AIManager;
