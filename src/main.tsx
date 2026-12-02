import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {AppErrorBoundary} from './components/AppErrorBoundary';
import {ReviewSummaryProvider} from './context/ReviewSummaryContext';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <ReviewSummaryProvider>
      <App />
    </ReviewSummaryProvider>
  </AppErrorBoundary>
);
