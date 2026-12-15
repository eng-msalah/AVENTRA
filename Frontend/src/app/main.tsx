import React from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-redux';
import App from './App';
import { store } from '../shared/store/store';
import { ErrorBoundary } from '../shared/components/ErrorBoundary';
import { ThemeProvider } from '../features/theme/ThemeProvider';
import { loadLanguage } from '../shared/i18n';
import './index.css';

const root = ReactDOM.createRoot(document.getElementById('root')!);

// Load the active language dictionary before first render so the initial
// paint never shows raw translation keys. The session-restore and route
// loaders (RequireAuth / Suspense) handle their own loading states, so no
// separate boot spinner is needed here.
void loadLanguage(store.getState().settings.lang).then(() => {
  root.render(
    <React.StrictMode>
      <Provider store={store}>
        <ThemeProvider>
          <ErrorBoundary>
            <App />
          </ErrorBoundary>
        </ThemeProvider>
      </Provider>
    </React.StrictMode>,
  );
});
