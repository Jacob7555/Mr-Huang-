import {Component, type ErrorInfo, type ReactNode} from 'react';
import {RefreshCw, ShieldAlert} from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  scopeName?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || '页面遇到偶发异常',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[ErrorBoundary:${this.props.scopeName || 'app'}]`, error, info.componentStack);
  }

  private handleRecover = (): void => {
    this.setState({hasError: false, errorMessage: ''});
  };

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="my-6 rounded-3xl border border-[#F5C2CC] bg-white p-6 text-center shadow-sm space-y-4 max-w-lg mx-auto">
        <div className="w-12 h-12 rounded-2xl bg-[#FFF0F3] text-[#C93E5B] flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h2 className="font-display text-lg font-black text-[#3B2823]">
            {this.props.scopeName ? `${this.props.scopeName}已自动保护恢复` : '页面已触发安全防闪退保护'}
          </h2>
          <p className="text-xs text-[#7A5C52] leading-relaxed">
            你的学习进度、星星和大富翁金币都安全保存着，点击下方按钮即可无缝恢复继续学习。
          </p>
        </div>
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={this.handleRecover}
            className="h-10 px-5 rounded-2xl bg-[#C93E5B] hover:bg-[#B1304C] text-white text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>立即恢复界面</span>
          </button>
        </div>
      </div>
    );
  }
}
