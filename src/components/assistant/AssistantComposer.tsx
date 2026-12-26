import React, { useRef, useEffect } from 'react';
import { motion } from 'motion/react';
import { ImagePlus, Mic, MicOff, Send, X } from 'lucide-react';
import { cn } from '../../utils';

interface QuickPromptChip {
  label: string;
  prompt: string;
  action?: 'habits' | 'audit' | 'prompt';
}

interface AssistantComposerProps {
  query: string;
  onQueryChange: (val: string) => void;
  selectedImage: string | null;
  onClearImage: () => void;
  onImageSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  isLoading: boolean;
  isRecording: boolean;
  onToggleVoice: () => void;
  onSubmit: () => void;
  quickPrompts: QuickPromptChip[];
  onQuickPromptClick: (chip: QuickPromptChip) => void;
}

const SAMPLE_OPERATION_CHIPS: string[] = [
  'صرفت 5.5 دينار قهوة من الكاش اليوم',
  'حوّلت 100 دينار من البنك للكاش',
  'سلّفت أحمد 50 دينار',
];

const AssistantComposer: React.FC<AssistantComposerProps> = ({
  query,
  onQueryChange,
  selectedImage,
  onClearImage,
  onImageSelect,
  isLoading,
  isRecording,
  onToggleVoice,
  onSubmit,
  quickPrompts,
  onQuickPromptClick,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if ((query.trim() || selectedImage) && !isLoading) {
        onSubmit();
      }
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800">
      {/* Quick example pills */}
      <div className="px-4 md:px-5 pt-2.5 pb-1 flex items-center gap-1.5 overflow-x-auto scrollbar-hide">
        <span className="text-[10px] font-black text-slate-400 shrink-0">سجّل بسرعة:</span>
        {SAMPLE_OPERATION_CHIPS.map((example) => (
          <button
            key={example}
            type="button"
            onClick={() => onQueryChange(example)}
            className="px-2.5 py-1 rounded-full bg-violet-50/80 dark:bg-violet-950/30 hover:bg-violet-100 dark:hover:bg-violet-950/60 text-violet-700 dark:text-violet-300 border border-violet-200/70 dark:border-violet-800/60 text-[10px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            {example}
          </button>
        ))}
        {quickPrompts.slice(0, 2).map((chip, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => onQuickPromptClick(chip)}
            disabled={isLoading}
            className="px-2.5 py-1 rounded-full bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-[10px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors disabled:opacity-50"
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Input form */}
      <div className="p-3 md:p-4 relative max-w-4xl mx-auto">
        {selectedImage && (
          <div className="mb-3 p-2.5 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <img
                src={selectedImage}
                alt="معاينة الإيصال"
                className="h-14 w-14 rounded-xl object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="text-right">
                <span className="text-xs font-black text-slate-800 dark:text-slate-200 block">
                  فاتورة / إيصال جاهز
                </span>
                <span className="text-[10px] text-slate-400 font-medium">
                  اضغط إرسال لقراءة البيانات (تُعامل كبيانات فقط بأمان)
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClearImage}
              className="w-8 h-8 bg-rose-500 text-white rounded-full flex items-center justify-center shadow-sm hover:bg-rose-600 transition-colors cursor-pointer shrink-0"
              aria-label="إزالة الصورة"
            >
              <X size={14} />
            </button>
          </div>
        )}

        <input
          type="file"
          accept="image/*"
          className="hidden"
          ref={fileInputRef}
          onChange={onImageSelect}
        />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if ((query.trim() || selectedImage) && !isLoading) {
              onSubmit();
            }
          }}
          className="flex items-end gap-2"
        >
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isLoading}
            className="w-11 h-11 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-all disabled:opacity-50 shrink-0 cursor-pointer"
            title="إرفاق صورة فاتورة أو إيصال"
            aria-label="إرفاق صورة"
          >
            <ImagePlus size={19} />
          </button>

          <button
            type="button"
            onClick={onToggleVoice}
            disabled={isLoading}
            className={cn(
              'w-11 h-11 rounded-2xl flex items-center justify-center transition-all shrink-0 cursor-pointer',
              isRecording
                ? 'bg-rose-500 text-white animate-pulse'
                : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300'
            )}
            title={isRecording ? 'إيقاف التسجيل' : 'تحدث بالصوت'}
            aria-label={isRecording ? 'إيقاف التسجيل الصوتي' : 'بدء التسجيل الصوتي'}
          >
            {isRecording ? <MicOff size={19} /> : <Mic size={19} />}
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              isRecording
                ? 'جاري الاستماع إليك...'
                : 'اكتب بالدارجة، العربية أو الفرنسية... (Enter للإرسال)'
            }
            className="flex-1 px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs md:text-sm outline-none focus:ring-2 focus:ring-violet-500 font-bold transition-all resize-none max-h-[132px] leading-relaxed"
            disabled={isLoading}
          />

          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            type="submit"
            disabled={(!query.trim() && !selectedImage) || isLoading}
            className="w-11 h-11 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white flex items-center justify-center transition-all disabled:opacity-40 shrink-0 cursor-pointer shadow-md shadow-indigo-500/20"
            aria-label="إرسال الرسالة"
          >
            <Send size={18} className="rotate-180" />
          </motion.button>
        </form>
      </div>
    </div>
  );
};

export default AssistantComposer;
