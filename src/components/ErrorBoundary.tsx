import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let displayMessage = 'حدث خطأ غير متوقع أثناء تشغيل التطبيق.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; path?: string };
      if (parsed && typeof parsed.error === 'string') {
        displayMessage = parsed.error.includes('Missing or insufficient permissions')
          ? 'تعذر الوصول إلى البيانات بسبب صلاحيات الأمان في قاعدة البيانات.'
          : parsed.error;
      }
    } catch {
      if (error.message) {
        displayMessage = error.message;
      }
    }

    return {
      hasError: true,
      message: displayMessage,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen w-full bg-white text-black flex items-center justify-center px-4 py-12">
          <div className="w-full max-w-md border border-black rounded-2xl p-6 sm:p-8 text-center space-y-5">
            <h1 className="text-lg sm:text-xl font-bold text-black">تعذر عرض الصفحة</h1>
            <p className="text-sm text-neutral-700 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="min-h-[44px] px-5 py-2.5 text-sm font-medium text-white bg-black hover:bg-neutral-800 rounded-lg transition-colors cursor-pointer"
            >
              إعادة المحاولة
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
