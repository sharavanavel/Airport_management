import React, { useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { clearAuthSession, getStoredUser } from "./api";
import Navbar from "./components/Navbar";
import ContactModal from "./components/ContactModal";
import MainDashboard from "./pages/MainDashboard";
import LoginPage from "./pages/LoginPage";
import FlightStatusPage from "./pages/FlightStatusPage";
import PassengerDashboard from "./pages/PassengerDashboard";
import EmployeeDashboard from "./pages/EmployeeDashboard";
import AdminDashboard from "./pages/AdminDashboard";

function ProtectedRoute({ roles, user, children }) {
  if (!user) return <Navigate to="/login/passenger" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  const [user, setUser] = useState(getStoredUser());
  const [contactOpen, setContactOpen] = useState(false);

  const handleLogout = () => {
    clearAuthSession();
    setUser(null);
  };

  return (
    <>
      <Navbar user={user} onLogout={handleLogout} onOpenContact={() => setContactOpen(true)} />
      <Routes>
        <Route path="/" element={<MainDashboard user={user} onOpenContact={() => setContactOpen(true)} />} />
        <Route path="/flights" element={<FlightStatusPage />} />
        <Route path="/login/:role" element={<LoginPage onAuth={setUser} />} />
        <Route path="/signup" element={<LoginPage mode="signup" onAuth={setUser} />} />
        <Route
          path="/passenger"
          element={
            <ProtectedRoute roles={["passenger"]} user={user}>
              <PassengerDashboard user={user} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/employee"
          element={
            <ProtectedRoute roles={["staff", "admin"]} user={user}>
              <EmployeeDashboard user={user} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute roles={["admin"]} user={user}>
              <AdminDashboard user={user} />
            </ProtectedRoute>
          }
        />
      </Routes>
      <ContactModal open={contactOpen} onClose={() => setContactOpen(false)} />
    </>
  );
}
