import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Key,
  RotateCcw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Target,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Account,
  AISavingPlan,
  AISpendingHabitsReport,
  Category,
  Debt,
  FinancialHealthAssessment,
} from '../../types';
import { AgentOperationPayload, PendingAgentOperation } from '../../utils/aiAgent';
import { cn, formatCurrency } from '../../utils';
import FormattedText from './FormattedText';
import HabitsReportCard from './HabitsReportCard';
import AgentActionCard from './AgentActionCard';

export interface AssistantChatErrorMeta {
  code: string;
  suggestion: string;
  technicalDetail?: string;
  retryPrompt?: string;
}

export interface ChatMessage {
  id?: string;
  role: 'user' | 'assistant';
  content: string;
  image?: string;
  modelUsed?: string;
  isKeyError?: boolean;
  errorMeta?: AssistantChatErrorMeta;
  chart?: { type: string; title: string; data: any[] };
  healthAssessment?: FinancialHealthAssessment;
  savingPlan?: AISavingPlan;
  habitsReport?: AISpendingHabitsReport;
  pendingActions?: PendingAgentOperation[];
}

interface AssistantChatMessageProps {
  message: ChatMessage;
  index: number;
  accounts: Account[];
  categories: Category[];
  debts: Debt[];
  currency: string;
  isSpeaking: boolean;
  onToggleSpeak: (text: string, idx: number) => void;
  onConfirmAction: (opId: string, updated?: AgentOperationPayload) => void;
  onCancelAction: (opId: string) => void;
  onUndoActivity: (entryId: string, opId?: string) => void;
  onOpenHabitsReport: (report: AISpendingHabitsReport) => void;
  onApplyBudgetCap: (categoryId: string, categoryName: string, cap: number) => void;
  onOpenSettings: () => void;
  onRetry?: (prompt: string) => void;
}

const CHART_COLORS = ['#10b981', '#6366f1', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];

const AssistantChatMessage: React.FC<AssistantChatMessageProps> = ({
  message: msg,
  index,
  accounts,
  categories,
  debts,
  currency,
  isSpeaking,
  onToggleSpeak,
  onConfirmAction,
  onCancelAction,
  onUndoActivity,
  onOpenHabitsReport,
  onApplyBudgetCap,
  onOpenSettings,
  onRetry,
}) => {
  const [copied, setCopied] = useState(false);
  const [showTechDetail, setShowTechDetail] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn('flex w-full', msg.role === 'user' ? 'justify-end' : 'justify-start')}
    >
      <div
        className={cn(
          'max-w-[92%] md:max-w-[82%] p-4 md:p-5 rounded-3xl shadow-sm relative',
          msg.role === 'user'
            ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white rounded-tr-none shadow-indigo-500/15'
            : msg.errorMeta
            ? 'bg-rose-50/80 dark:bg-rose-950/25 text-slate-800 dark:text-slate-100 rounded-tl-none border border-rose-200 dark:border-rose-800/60'
            : 'bg-slate-50 dark:bg-slate-800/90 text-slate-800 dark:text-slate-100 rounded-tl-none border border-slate-200/80 dark:border-slate-700'
        )}
      >
        {msg.role === 'assistant' ? (
          <div className="space-y-3.5">
            {msg.errorMeta ? (
              <div className="space-y-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle size={18} className="text-rose-500 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-sm font-black text-rose-700 dark:text-rose-300 leading-relaxed">
                      {msg.content}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
                      {msg.errorMeta.suggestion}
                    </p>
                  </div>
                </div>

                {msg.errorMeta.technicalDetail && (
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowTechDetail((v) => !v)}
                      className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500 hover:text-slate-700 dark:text-slate-400 cursor-pointer"
                    >
                      <ChevronDown
                        size={12}
                        className={cn('transition-transform', showTechDetail && 'rotate-180')}
                      />
                      <span>عرض التفاصيل التقنية</span>
                    </button>
                    {showTechDetail && (
                      <pre
                        dir="ltr"
                        className="mt-1.5 p-2.5 rounded-xl bg-black/5 dark:bg-black/30 text-[10px] font-mono text-slate-600 dark:text-slate-300 whitespace-pre-wrap break-all"
                      >
                        [{msg.errorMeta.code}] {msg.errorMeta.technicalDetail}
                      </pre>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {msg.errorMeta.retryPrompt && onRetry && (
                    <button
                      type="button"
                      onClick={() => onRetry(msg.errorMeta!.retryPrompt!)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-black transition-colors cursor-pointer"
                    >
                      <RotateCcw size={13} />
                      <span>إعادة المحاولة</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-black transition-colors cursor-pointer"
                  >
                    <Settings size={13} />
                    <span>إعدادات الاتصال</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="max-w-none font-medium leading-relaxed">
                <FormattedText content={msg.content} />
              </div>
            )}

            {/* Utility Bar */}
            {!msg.errorMeta && (
              <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 dark:border-slate-700/60 gap-2">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleSpeak(msg.content, index)}
                    className="flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-violet-600 dark:text-slate-400 dark:hover:text-violet-400 transition-colors cursor-pointer"
                  >
                    {isSpeaking ? (
                      <>
                        <VolumeX size={14} className="text-rose-500" />
                        <span className="text-rose-500">إيقاف</span>
                      </>
                    ) : (
                      <>
                        <Volume2 size={14} />
                        <span>استمع</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-violet-600 dark:text-slate-400 dark:hover:text-violet-400 transition-colors cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check size={13} className="text-emerald-500" />
                        <span className="text-emerald-600 dark:text-emerald-400">تم النسخ</span>
                      </>
                    ) : (
                      <>
                        <Copy size={13} />
                        <span>نسخ</span>
                      </>
                    )}
                  </button>
                </div>

                <span className="text-[9px] font-black text-slate-400 flex items-center gap-1.5">
                  {msg.modelUsed && (
                    <span className="font-mono opacity-80" dir="ltr">
                      {msg.modelUsed}
                    </span>
                  )}
                  <span>المستشار المالي</span>
                </span>
              </div>
            )}

            {/* Confirmation / Auto-saved Undo Cards */}
            {msg.pendingActions && msg.pendingActions.length > 0 && (
              <div className="space-y-2.5">
                {msg.pendingActions.map((op) => (
                  <AgentActionCard
                    key={op.id}
                    operation={op}
                    accounts={accounts}
                    categories={categories}
                    debts={debts}
                    currency={currency}
                    onConfirm={onConfirmAction}
                    onCancel={onCancelAction}
                    onUndo={onUndoActivity}
                  />
                ))}
              </div>
            )}

            {/* Embedded Habits Report Card */}
            {msg.habitsReport && (
              <HabitsReportCard
                report={msg.habitsReport}
                currency={currency}
                onOpenFullReport={() => onOpenHabitsReport(msg.habitsReport!)}
                onApplyBudgetCap={onApplyBudgetCap}
              />
            )}

            {/* Embedded Health Assessment Card */}
            {msg.healthAssessment && (
              <div className="mt-2 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-md space-y-4 text-right">
                <div className="flex items-center justify-between">
                  <span className="px-3 py-1 rounded-full text-xs font-black bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                    درجة العافية: {msg.healthAssessment.grade}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-400">مؤشر الصحة:</span>
                    <span className="text-2xl font-black text-indigo-600 dark:text-indigo-400 font-sans">
                      {msg.healthAssessment.score}/100
                    </span>
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-semibold">
                  {msg.healthAssessment.summary}
                </p>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="p-2.5 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700">
                    <span className="text-[9px] text-slate-400 font-bold block">معدل الادخار</span>
                    <span className="text-xs font-black text-slate-800 dark:text-white font-sans">
                      {msg.healthAssessment.metrics.savingsRatePercent}%
                    </span>
                  </div>
                  <div className="p-2.5 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700">
                    <span className="text-[9px] text-slate-400 font-bold block">صندوق الطوارئ</span>
                    <span className="text-xs font-black text-slate-800 dark:text-white font-sans">
                      {msg.healthAssessment.metrics.emergencyFundMonths} أشهر نفقات
                    </span>
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <ShieldCheck size={13} /> نقاط القوة:
                  </span>
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                    {msg.healthAssessment.strengths.map((s, i) => (
                      <li key={i} className="flex items-center gap-1.5">
                        <CheckCircle2 size={12} className="text-emerald-500 shrink-0" />
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>

                  <span className="text-[10px] font-black text-amber-600 dark:text-amber-400 flex items-center gap-1 pt-1">
                    <ShieldAlert size={13} /> فرص التحسين والتسرب:
                  </span>
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                    {msg.healthAssessment.vulnerabilities.map((v, i) => (
                      <li key={i} className="flex items-center gap-1.5">
                        <ChevronRight size={12} className="text-amber-500 shrink-0" />
                        <span>{v}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {msg.healthAssessment.actionPlan && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    <span className="text-[10px] font-black text-violet-600 dark:text-violet-400 block">
                      خطة العمل المقترحة:
                    </span>
                    {msg.healthAssessment.actionPlan.map((act, i) => (
                      <div
                        key={i}
                        className="p-2.5 bg-violet-500/5 rounded-xl border border-violet-500/15"
                      >
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{act.title}</p>
                        <p className="text-[10px] text-violet-600 dark:text-violet-400 font-semibold">
                          {act.impact}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Embedded Saving Plan Card */}
            {msg.savingPlan && (
              <div className="mt-2 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-md space-y-4 text-right">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-3 py-1 rounded-full text-xs font-black bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                    واقعية الخطة: {msg.savingPlan.feasibilityRating}
                  </span>
                  <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Target size={16} className="text-emerald-500" />
                    {msg.savingPlan.goalName}
                  </h4>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                    <span className="text-[10px] text-slate-400 font-bold block">المبلغ المستهدف</span>
                    <span className="text-xs font-black text-emerald-600 font-sans">
                      {formatCurrency(msg.savingPlan.targetAmount, currency)}
                    </span>
                  </div>
                  <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                    <span className="text-[10px] text-slate-400 font-bold block">الادخار الشهري</span>
                    <span className="text-xs font-black text-indigo-600 font-sans">
                      {formatCurrency(msg.savingPlan.monthlySavingsRequired, currency)} / شهر
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-[10px] font-black text-slate-500 block">مقترحات تقليص المصاريف:</span>
                  {msg.savingPlan.categoryReductions.map((red, i) => (
                    <div
                      key={i}
                      className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-100 dark:border-slate-700/60 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-emerald-600 font-sans">
                          توفير: {formatCurrency(red.suggestedReduction, currency)}
                        </span>
                        <span className="text-slate-800 dark:text-slate-200">{red.category}</span>
                      </div>
                      <ul className="text-[11px] text-slate-500 space-y-1">
                        {red.tips.map((t, idx) => (
                          <li key={idx} className="flex items-center gap-1">
                            <ChevronRight size={11} className="text-slate-400" />
                            <span>{t}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Embedded Charts */}
            {msg.chart && Array.isArray(msg.chart.data) && msg.chart.data.length > 0 && (
              <div className="mt-2 w-full h-64 bg-white dark:bg-slate-900 rounded-2xl p-4 shadow-inner border border-slate-200 dark:border-slate-700 overflow-hidden">
                <h4 className="text-xs font-bold text-center mb-3 text-slate-700 dark:text-slate-300">
                  {msg.chart.title}
                </h4>
                <ResponsiveContainer width="100%" height="85%">
                  {msg.chart.type === 'pie' ? (
                    <PieChart>
                      <Pie
                        data={msg.chart.data}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={60}
                        label
                      >
                        {msg.chart.data.map((_, i) => (
                          <Cell key={`cell-${i}`} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val) => formatCurrency(val as number, currency)} />
                      <Legend />
                    </PieChart>
                  ) : msg.chart.type === 'bar' ? (
                    <BarChart data={msg.chart.data}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(val) => formatCurrency(val as number, currency)} />
                      <Bar dataKey="value" fill="#6366f1" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  ) : (
                    <LineChart data={msg.chart.data}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(val) => formatCurrency(val as number, currency)} />
                      <Line type="monotone" dataKey="value" stroke="#10b981" strokeWidth={3} dot={{ r: 4 }} />
                    </LineChart>
                  )}
                </ResponsiveContainer>
              </div>
            )}

            {/* Key prompt shortcut if non-errorMeta legacy flag */}
            {msg.isKeyError && !msg.errorMeta && (
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 space-y-2 text-right">
                <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
                  <Key size={16} />
                  <span className="text-xs font-black">إضافة مفتاح API خاص بك:</span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  يمكنك الحصول على مفتاح مجاني من Google AI Studio واختباره مباشرة من الإعدادات.
                </p>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-xs font-black transition-all cursor-pointer"
                >
                  فتح إعدادات المفتاح
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {msg.image && (
              <img
                src={msg.image}
                alt="فاتورة أو إيصال مرفق"
                className="max-w-full h-auto max-h-56 rounded-2xl object-contain bg-black/20 shadow-sm"
                referrerPolicy="no-referrer"
              />
            )}
            {msg.content && (
              <p className="text-sm font-bold leading-relaxed whitespace-pre-wrap">{msg.content}</p>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
};

export default AssistantChatMessage;
