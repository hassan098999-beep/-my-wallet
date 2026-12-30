import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw, Home, ChevronDown } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  errorStack: string;
  showDetails: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
    errorStack: '',
    showDetails: false,
  };

  public static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.message || 'خطأ غير معروف في عرض الواجهة',
      errorStack: error?.stack || '',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('ErrorBoundary caught runtime error:', error, errorInfo);
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  private handleGoHome = (): void => {
    this.setState({ hasError: false, errorMessage: '', errorStack: '', showDetails: false });
    if (window.location.hash !== '#/' && window.location.hash !== '') {
      window.location.hash = '#/';
    }
  };

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        dir="rtl"
        className="min-h-screen w-full flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4 font-tajawal"
      >
        <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-6 text-center space-y-5">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center">
            <AlertTriangle size={28} />
          </div>

          <div className="space-y-2">
            <h1 className="text-lg font-black text-slate-900 dark:text-white">
              حدث خطأ غير متوقع
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              توقفت هذه الشاشة مؤقتاً لحماية التطبيق، لكن بياناتك محفوظة بأمان على جهازك.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={this.handleGoHome}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition-colors cursor-pointer"
            >
              <Home size={16} />
              <span>العودة للرئيسية</span>
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-bold transition-colors cursor-pointer"
            >
              <RotateCcw size={16} />
              <span>إعادة تحميل التطبيق</span>
            </button>
          </div>

          {this.state.errorMessage && (
            <div className="text-right pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => this.setState((prev) => ({ showDetails: !prev.showDetails }))}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
              >
                <ChevronDown
                  size={14}
                  className={this.state.showDetails ? 'rotate-180 transition-transform' : 'transition-transform'}
                />
                <span>عرض التفاصيل التقنية</span>
              </button>
              {this.state.showDetails && (
                <pre
                  dir="ltr"
                  className="mt-2 p-3 rounded-xl bg-slate-100 dark:bg-slate-800/80 text-[11px] text-slate-700 dark:text-slate-300 overflow-x-auto max-h-40 whitespace-pre-wrap break-words text-left font-mono"
                >
                  {this.state.errorMessage}
                  {this.state.errorStack ? `\n${this.state.errorStack.split('\n').slice(0, 6).join('\n')}` : ''}
                </pre>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }
}

interface WidgetErrorBoundaryProps {
  label?: string;
  children: ReactNode;
}

interface WidgetErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class WidgetErrorBoundary extends Component<
  WidgetErrorBoundaryProps,
  WidgetErrorBoundaryState
> {
  public state: WidgetErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): WidgetErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'خطأ غير معروف',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error(`WidgetErrorBoundary (${this.props.label || 'widget'}):`, error, errorInfo);
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        dir="rtl"
        className="rounded-3xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 p-4 flex flex-wrap items-center justify-between gap-3 font-tajawal text-right"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <AlertTriangle size={18} />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-black text-slate-900 dark:text-white">
              {this.props.label
                ? `تعذر عرض قسم "${this.props.label}" مؤقتاً`
                : 'تعذر عرض هذا القسم مؤقتاً'}
            </p>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
              {this.state.errorMessage}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={this.handleRetry}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-[11px] font-extrabold cursor-pointer shrink-0"
        >
          <RotateCcw size={13} />
          <span>إعادة المحاولة</span>
        </button>
      </div>
    );
  }
}

export default ErrorBoundary;
