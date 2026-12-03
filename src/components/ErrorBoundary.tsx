import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Đã xảy ra lỗi không mong muốn.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendlyMsg = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage) as { error?: string };
        if (parsed?.error) {
          friendlyMsg = parsed.error.includes('Missing or insufficient permissions')
            ? 'Tài khoản hiện tại không có quyền truy cập dữ liệu Firestore hoặc chưa xác thực email hợp lệ.'
            : parsed.error;
        }
      } catch {
        // Keep raw message if not JSON
      }

      return (
        <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#DC2626] font-semibold text-sm">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span>Không thể tải dữ liệu hệ thống</span>
            </div>
            <p className="text-xs text-neutral-600 leading-relaxed">{friendlyMsg}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 px-4 bg-[#A61C3C] hover:bg-[#8C1531] text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Tải lại trang</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
