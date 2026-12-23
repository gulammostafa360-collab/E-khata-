import React from 'react';
import { RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'অপ্রত্যাশিত সমস্যা হয়েছে।',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('App ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6 text-center">
          <div className="w-14 h-14 rounded-2xl bg-[#FDF1F1] text-[#B4151D] flex items-center justify-center mb-4">
            <RefreshCw className="w-7 h-7" />
          </div>
          <h1 className="text-[19px] font-bold text-[#111827]">
            অ্যাপটি লোড করতে সমস্যা হয়েছে
          </h1>
          <p className="text-[14px] text-[#6B7280] mt-2 max-w-sm leading-relaxed">
            আপনার সংরক্ষিত ডাটা নিরাপদ আছে। নিচের বাটনে ট্যাপ করে পুনরায় চেষ্টা করুন।
          </p>
          <button
            onClick={() => window.location.reload()}
            className="mt-5 h-11 px-6 rounded-full bg-[#B4151D] hover:bg-[#941118] text-white text-[15px] font-semibold"
          >
            পুনরায় লোড করুন
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
