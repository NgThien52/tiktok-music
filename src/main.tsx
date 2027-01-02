import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { initOtaUpdater } from './ota';

initOtaUpdater();

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Lỗi không xác định' };
  }

  componentDidCatch(error: Error) {
    console.error('[App ErrorBoundary]', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100dvh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            backgroundColor: '#181C23',
            color: '#F1F5F9',
            textAlign: 'center',
            gap: '12px',
          }}
        >
          <div style={{ fontSize: '16px', fontWeight: 700 }}>Ứng dụng vừa gặp lỗi hiển thị</div>
          <div style={{ fontSize: '12px', color: '#94A3B8', maxWidth: '320px' }}>{this.state.message}</div>
          <button
            onClick={() => window.location.reload()}
            style={{
              padding: '10px 20px',
              borderRadius: '12px',
              backgroundColor: '#E2E8F0',
              color: '#0F172A',
              fontWeight: 700,
              fontSize: '13px',
              border: 'none',
            }}
          >
            Tải lại ứng dụng
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);
