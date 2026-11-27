import { Navigate, Route, Routes } from 'react-router-dom';

import { AboutPage } from './pages/AboutPage';
import { BenchPage } from './pages/BenchPage';
import { CutListPage } from './pages/CutListPage';
import { HomePage } from './pages/HomePage';
import { KilnPage } from './pages/KilnPage';
import { LightMeterPage } from './pages/LightMeterPage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/bench" element={<BenchPage />} />
      <Route path="/cut-list" element={<CutListPage />} />
      <Route path="/kiln" element={<KilnPage />} />
      <Route path="/light-meter" element={<LightMeterPage />} />
      <Route path="/about" element={<AboutPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
