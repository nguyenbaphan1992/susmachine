// Removed unused React import
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { SiteProvider } from './contexts/SiteContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { Equipment } from './pages/Equipment';
import { EquipmentDetail } from './pages/EquipmentDetail';
import { Overdue } from './pages/Overdue';
import { ImportData } from './pages/ImportData';
import { AlertSettings } from './pages/AlertSettings';
import { AddEquipmentYCNN } from './pages/AddEquipmentYCNN';
import { ServicePortal } from './pages/declarations/ServicePortal';
import { Forms } from './pages/declarations/Forms';
import { References } from './pages/declarations/References';

import { Signup } from './pages/Signup';
import { Watermark } from './components/Watermark';

function App() {
  return (
    <AuthProvider>
      <SiteProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/dang-nhap" element={<Login />} />
            <Route path="/dang-ky" element={<Signup />} />

            <Route element={<ProtectedRoute />}>
              <Route element={<Layout />}>
                <Route path="/" element={<Navigate to="/tong-quan" replace />} />
                <Route path="/tong-quan" element={<Dashboard />} />
                <Route path="/thiet-bi" element={<Equipment />} />
                <Route path="/thiet-bi/them-ycnn" element={<AddEquipmentYCNN />} />
                <Route path="/thiet-bi/:id" element={<EquipmentDetail />} />
                <Route path="/qua-han" element={<Overdue />} />
                <Route path="/nhap-du-lieu" element={<ImportData />} />
                <Route path="/cai-dat-canh-bao" element={<AlertSettings />} />

                {/* Khai báo / Tài liệu tham khảo */}
                <Route path="/khai-bao/cong-dich-vu-cong" element={<ServicePortal />} />
                <Route path="/khai-bao/bieu-mau" element={<Forms />} />
                <Route path="/khai-bao/tai-lieu-tham-khao" element={<References />} />
              </Route>
            </Route>

            {/* Catch all route - Redirect to dashboard */}
            <Route path="*" element={<Navigate to="/tong-quan" replace />} />
          </Routes>
          <Watermark />
        </BrowserRouter>
      </SiteProvider>
    </AuthProvider>
  );
}

export default App;
