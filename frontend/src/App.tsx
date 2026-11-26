import { useState, useEffect } from "react";
import { Dashboard } from './pages/Dashboard';
import { AuthPage } from './pages/AuthPage';
import { crmApi } from './services/api';

export function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return Boolean(localStorage.getItem("token"));
  });

  const handleLogout = () => {
    crmApi.logout();
    setIsAuthenticated(false);
  };

  const handleAuthSuccess = () => {
    setIsAuthenticated(true);
  };

  return (
      <>
        {isAuthenticated ? (
            <Dashboard onLogout={handleLogout} />
        ) : (
            <AuthPage onAuthSuccess={handleAuthSuccess} />
        )}
      </>
  );
}

export default App;



















