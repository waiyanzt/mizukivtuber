import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import ExpressionsDebugPage from './pages/debug/ExpressionsDebugPage';

export default function App() {
  return (
    <BrowserRouter basename="/debug">
      <Routes>
        <Route path="/" element={<Navigate to="/expressions" replace />} />
        <Route path="/expressions" element={<ExpressionsDebugPage />} />
      </Routes>
    </BrowserRouter>
  );
}
