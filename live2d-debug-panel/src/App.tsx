import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import ExpressionsDebugPage from './pages/debug/ExpressionsDebugPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/debug/expressions" replace />} />
        <Route path="/debug/expressions" element={<ExpressionsDebugPage />} />
      </Routes>
    </BrowserRouter>
  );
}
