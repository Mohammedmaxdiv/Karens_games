import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';

interface StudioErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
  onBack?: () => void;
}

interface StudioErrorBoundaryState {
  hasError: boolean;
}

export class StudioErrorBoundary extends Component<
  StudioErrorBoundaryProps,
  StudioErrorBoundaryState
> {
  state: StudioErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): StudioErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Error handled gracefully by fallback UI
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-[#050b0e] p-6 text-center text-white"
        >
          <div className="max-w-sm space-y-2 rounded-xl border border-[#08eaa0]/35 bg-[#081317] p-5 shadow-2xl">
            <h2 className="text-base font-bold text-[#08eaa0]">
              {this.props.fallbackTitle ?? 'حدث خطأ أثناء عرض المشهد ثلاثي الأبعاد'}
            </h2>
            <p className="text-xs leading-relaxed text-white/70">
              قد يكون سياق الرسوميات (WebGL) مشغولاً مؤقتاً. أعد المحاولة أو ارجع إلى قائمة الشخصيات.
            </p>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false })}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#08eaa0] px-3.5 py-2 text-xs font-extrabold text-[#04100d]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>إعادة المحاولة</span>
              </button>
              {this.props.onBack && (
                <button
                  type="button"
                  onClick={() => {
                    this.setState({ hasError: false });
                    this.props.onBack?.();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-[#0a1418] px-3.5 py-2 text-xs font-bold text-white"
                >
                  <ArrowRight className="h-3.5 w-3.5 text-[#08eaa0]" aria-hidden="true" />
                  <span>رجوع</span>
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
