import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createNotesApi } from './api/client.ts';
import { App } from './App.tsx';
import './styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('missing #root element');

createRoot(root).render(
  <StrictMode>
    <App api={createNotesApi()} />
  </StrictMode>,
);
