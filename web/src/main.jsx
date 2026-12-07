import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import TokenGate from './components/TokenGate.jsx';
import './index.css';
import Control from './pages/Control.jsx';
import Display from './pages/Display.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <TokenGate>
      <BrowserRouter>
        <Routes>
          <Route path="/display" element={<Display />} />
          <Route path="/control/*" element={<Control />} />
          <Route path="*" element={<Navigate to="/display" replace />} />
        </Routes>
      </BrowserRouter>
    </TokenGate>
  </StrictMode>,
);
