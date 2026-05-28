import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { MatchStoreProvider } from './store/MatchStore.jsx';
import { ToastProvider } from './components/Toast.jsx';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ToastProvider>
      <MatchStoreProvider>
        <App />
      </MatchStoreProvider>
    </ToastProvider>
  </React.StrictMode>,
);
