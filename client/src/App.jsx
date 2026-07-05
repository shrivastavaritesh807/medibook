import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Protected, useAuth, homeFor } from './auth.jsx';
import Navbar from './components/Navbar.jsx';
import Landing from './pages/Landing.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Profile from './pages/Profile.jsx';
import DoctorList from './pages/patient/DoctorList.jsx';
import DoctorDetail from './pages/patient/DoctorDetail.jsx';
import MyAppointments from './pages/patient/MyAppointments.jsx';
import DoctorDashboard from './pages/doctor/DoctorDashboard.jsx';
import Availability from './pages/doctor/Availability.jsx';
import AdminDashboard from './pages/admin/AdminDashboard.jsx';
import AdminDoctors from './pages/admin/AdminDoctors.jsx';
import AdminAppointments from './pages/admin/AdminAppointments.jsx';
import AdminPatients from './pages/admin/AdminPatients.jsx';

function Home() {
  const { user, loading } = useAuth();
  if (loading) return <div className="page-loading">Loading…</div>;
  if (!user) return <Landing />;
  if (user.role === 'patient') return <DoctorList />;
  return <Navigate to={homeFor(user)} replace />;
}

export default function App() {
  const { user } = useAuth();
  const location = useLocation();
  return (
    <>
      <Navbar />
      <main className="container route-fade" key={location.pathname}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={user ? <Navigate to={homeFor(user)} replace /> : <Login />} />
          <Route path="/register" element={user ? <Navigate to={homeFor(user)} replace /> : <Register />} />
          <Route path="/profile" element={<Protected><Profile /></Protected>} />

          <Route path="/doctors/:id" element={<Protected roles={['patient']}><DoctorDetail /></Protected>} />
          <Route path="/appointments" element={<Protected roles={['patient']}><MyAppointments /></Protected>} />

          <Route path="/doctor" element={<Protected roles={['doctor']}><DoctorDashboard /></Protected>} />
          <Route path="/doctor/availability" element={<Protected roles={['doctor']}><Availability /></Protected>} />

          <Route path="/admin" element={<Protected roles={['admin']}><AdminDashboard /></Protected>} />
          <Route path="/admin/doctors" element={<Protected roles={['admin']}><AdminDoctors /></Protected>} />
          <Route path="/admin/appointments" element={<Protected roles={['admin']}><AdminAppointments /></Protected>} />
          <Route path="/admin/patients" element={<Protected roles={['admin']}><AdminPatients /></Protected>} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}
