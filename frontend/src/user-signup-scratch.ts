Building the **User Sign-In and Registration View (Wireframe 1)** eliminates all reliance on browser console commands, delivering a complete end-to-end user session flow.

Here is the plan:
1. **API Service Extension (`src/services/api.ts`)**: Add explicit `login`, `register`, `getCurrentUser`, and `logout` helpers.
2. **Auth Page Component (`src/pages/AuthPage.tsx`)**: Build the focused, tabbed interface matching **Wireframe 1** (Sign In vs. Create Account, required field markers, and inline validation banners).
3. **Dashboard Navigation Update (`src/pages/Dashboard.tsx`)**: Add a user avatar badge and a **Sign Out** button in the top navigation bar.
4. **App Routing & State (`src/App.tsx`)**: Render `AuthPage` when unauthenticated and `Dashboard` when a valid session exists.

---

### Step 1: Update `src/services/api.ts`

Open **`src/services/api.ts`** and add the authentication methods to `crmApi`:

```typescript
  // 9. User Authentication - Login
  async login(payload: { email: string; password: string }): Promise<{ access_token: string; user: any }> {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: payload.email.trim().toLowerCase(),
        password: payload.password,
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Invalid email or password.');
    }
    const data = await res.json();
    localStorage.setItem('token', data.access_token);
    return data;
  },

  // 10. User Authentication - Registration
  async register(payload: { email: string; full_name: string; password: string }): Promise<{ access_token: string; user: any }> {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: payload.email.trim().toLowerCase(),
        full_name: payload.full_name.trim(),
        password: payload.password,
        role: 'seeker',
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Failed to create account.');
    }
    const data = await res.json();
    localStorage.setItem('token', data.access_token);
    return data;
  },

  // 11. Fetch current profile
  async getCurrentUser(): Promise<any> {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error('Session expired');
    return res.json();
  },

  // 12. Logout
  logout(): void {
    localStorage.removeItem('token');
  },
```

---

### Step 2: Build `src/pages/AuthPage.tsx` (Wireframe 1)

Create **`src/pages/AuthPage.tsx`**:

```tsx
import React, { useState } from 'react';
import { crmApi } from '../services/api';
import { Lock, Mail, User, AlertCircle, ArrowRight, CheckCircle2 } from 'lucide-react';

interface AuthPageProps {
  onAuthSuccess: () => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onAuthSuccess }) => {
  const [tab, setTab] = useState<'signin' | 'register'>('signin');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Frontend validations
    if (!email.trim() || !password) {
      setErrorMessage('Please fill in all required fields.');
      return;
    }

    if (tab === 'register') {
      if (!fullName.trim()) {
        setErrorMessage('Full name is required.');
        return;
      }
      if (password.length < 8) {
        setErrorMessage('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage('Passwords do not match.');
        return;
      }
    }

    try {
      setIsLoading(true);
      if (tab === 'signin') {
        await crmApi.login({ email, password });
      } else {
        await crmApi.register({ email, full_name: fullName, password });
      }
      onAuthSuccess();
    } catch (err: any) {
      setErrorMessage(err.message || 'Authentication failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      {/* Brand Header */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex p-3 rounded-2xl bg-blue-600 text-white font-black text-xl shadow-md mb-3">
          CRM
        </div>
        <h2 className="text-2xl font-black text-slate-900 tracking-tight">
          Job Search CRM
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Application Tracking & Optimization Engine
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-xl rounded-2xl border border-slate-200 sm:px-8">
          {/* Tabs: Sign In vs Create Account */}
          <div className="flex border-b border-slate-200 mb-6">
            <button
              type="button"
              onClick={() => {
                setTab('signin');
                setErrorMessage(null);
              }}
              className={`flex-1 pb-3 text-xs font-bold transition text-center border-b-2 ${
                tab === 'signin'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-400 hover:text-slate-700'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setErrorMessage(null);
              }}
              className={`flex-1 pb-3 text-xs font-bold transition text-center border-b-2 ${
                tab === 'register'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-400 hover:text-slate-700'
              }`}
            >
              Create Account
            </button>
          </div>

          {/* Inline Validation Banner */}
          {errorMessage && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                  <User className="w-3.5 h-3.5 text-slate-400" />
                  <span>Full Name <span className="text-rose-500">*</span></span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Alex Rivera"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                <span>Email Address <span className="text-rose-500">*</span></span>
              </label>
              <input
                type="email"
                required
                placeholder="applicant@university.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <Lock className="w-3.5 h-3.5 text-slate-400" />
                <span>Password <span className="text-rose-500">*</span></span>
              </label>
              <input
                type="password"
                required
                placeholder={tab === 'register' ? 'Minimum 8 characters' : '••••••••'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {tab === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-slate-400" />
                  <span>Confirm Password <span className="text-rose-500">*</span></span>
                </label>
                <input
                  type="password"
                  required
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-2 py-2.5 px-4 border border-transparent rounded-lg shadow-xs text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 focus:outline-hidden focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <span>{isLoading ? 'Processing...' : tab === 'signin' ? 'Sign In to Dashboard' : 'Create Seeker Account'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
```

---

### Step 3: Add "Sign Out" to `src/pages/Dashboard.tsx`

Open **`src/pages/Dashboard.tsx`**:

1. Add `onLogout` to `DashboardProps`:
   ```tsx
   interface DashboardProps {
     onLogout?: () => void;
   }

   export const Dashboard: React.FC<DashboardProps> = ({ onLogout }) => {
   
2. Import `LogOut` from `'lucide-react'`:
   
   import { LogOut } from 'lucide-react';
  


   {/* Logout Button */}
   {onLogout && (
     <button
       onClick={onLogout}
       className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg transition"
       title="Sign out of your session"
     >
       <LogOut className="w-3.5 h-3.5" />
       <span>Sign Out</span>
     </button>
   )}


// src/App.tsx

// src/App.tsx  so that it inspects whether a token exists on startup:

import { useState, useEffect } from 'react';
import { Dashboard } from './pages/Dashboard';
import { AuthPage } from './pages/AuthPage';
import { crmApi } from './services/api';

export function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return Boolean(localStorage.getItem('token'));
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
