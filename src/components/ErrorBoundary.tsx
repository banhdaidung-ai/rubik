import React from 'react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): State {
    const msg =
      error instanceof Error ? error.message : String(error ?? 'Lỗi không xác định');
    return { hasError: true, errorMessage: msg };
  }

  componentDidCatch(error: unknown) {
    console.error('Rubik Nhi ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-sky-50">
          <div className="max-w-md w-full bg-white border-2 border-slate-200 rounded-3xl p-6 text-center shadow-lg">
            <div className="text-5xl mb-3">🧊</div>
            <h1 className="font-display font-bold text-xl text-slate-800 mb-2">
              Ôi! Rubik Nhí gặp trục trặc nhỏ
            </h1>
            <p className="text-sm font-semibold text-slate-600 mb-4">
              Trình duyệt vừa báo lỗi khi hiển thị. Bạn hãy bấm nút bên dưới để tải lại nhé!
            </p>
            <div className="text-xs font-mono bg-slate-100 text-rose-700 p-3 rounded-xl mb-4 break-words text-left">
              {this.state.errorMessage}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="toy-btn bg-sky-500 text-white border-2 border-sky-700 rounded-2xl px-5 py-2.5 font-extrabold text-sm cursor-pointer"
            >
              Tải Lại Trang
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
