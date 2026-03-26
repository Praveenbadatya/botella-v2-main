import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import ChatPage from './pages/ChatPage';

function ProtectedRoute({ children }) {
  const token = localStorage.getItem('botella_token');
  if (!token) return <Navigate to="/login" replace />;
  return children;
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/chat" element={
        <ProtectedRoute>
          <div className="app-chat-layout">
            <ChatPage />
          </div>
        </ProtectedRoute>
      } />
    </Routes>
  );
}

export default App;
