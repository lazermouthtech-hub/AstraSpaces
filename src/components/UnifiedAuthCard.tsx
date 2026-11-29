import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { setCurrentUser } from '../utils/authManager';
import {
  authenticateAdminByGoogleEmail,
  authenticateAdminWithCredentials,
  findDirectoryUserByEmail,
  isAdminRole,
  PRIMARY_OWNER_EMAIL,
  RUNTIME_OWNER_EMAIL,
} from '../utils/userDirectory';

interface UnifiedAuthCardProps {
  showFooterLinks?: boolean;
  onCustomerAuthenticated?: () => void;
}

export const UnifiedAuthCard: React.FC<UnifiedAuthCardProps> = ({
  showFooterLinks = true,
  onCustomerAuthenticated,
}) => {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const navigate = useNavigate();
  const { signInWithGoogle, loginWithEmail, registerWithEmail } = useAuth();

  const getRedirectTarget = (isStaffAccount: boolean) => {
    const param = new URLSearchParams(window.location.search).get('redirect');
    if (param) return param;
    return isStaffAccount ? '/dashboard' : '/user-dashboard';
  };

  const completeCustomerLogin = () => {
    if (onCustomerAuthenticated) {
      onCustomerAuthenticated();
    } else {
      navigate(getRedirectTarget(false));
    }
  };

  const handleGoogleSignIn = async () => {
    setFormError(null);
    setIsSubmitting(true);
    const res = await signInWithGoogle();
    setIsSubmitting(false);

    if (!res.success || !res.user) {
      setFormError(res.error || 'Google sign-in was cancelled or could not complete.');
      return;
    }

    const signedEmail = res.user.email.trim().toLowerCase();
    const dirRecord = findDirectoryUserByEmail(signedEmail);
    const isStaff =
      signedEmail === PRIMARY_OWNER_EMAIL ||
      signedEmail === RUNTIME_OWNER_EMAIL ||
      isAdminRole(dirRecord?.role) ||
      isAdminRole(res.user.role);

    if (isStaff) {
      const adminAuth = authenticateAdminByGoogleEmail(
        res.user.email,
        res.user.id,
        res.user.fullName
      );
      if (!adminAuth.success) {
        setFormError(adminAuth.error || 'This account does not have active access.');
        return;
      }
      navigate(getRedirectTarget(true));
      return;
    }

    completeCustomerLogin();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setFormError('Please enter your email address.');
      return;
    }

    if (authMode === 'register') {
      if (!fullName.trim()) {
        setFormError('Please enter your full name.');
        return;
      }
      setIsSubmitting(true);
      const res = await registerWithEmail(fullName, normalizedEmail, password);
      setIsSubmitting(false);
      if (!res.success) {
        if ((res as any).code === 'auth/email-already-in-use') {
          setAuthMode('login');
          setFormError('This email is already registered. Please sign in with your password.');
        } else {
          setFormError(res.error || 'Registration failed.');
        }
        return;
      }
      completeCustomerLogin();
      return;
    }

    const dirRecord = findDirectoryUserByEmail(normalizedEmail);
    if (dirRecord?.status === 'suspended') {
      setFormError('This account has been suspended by an administrator. Contact support.');
      return;
    }

    const isStaffAccount =
      normalizedEmail === PRIMARY_OWNER_EMAIL || isAdminRole(dirRecord?.role);

    if (isStaffAccount) {
      const adminRes = authenticateAdminWithCredentials(normalizedEmail, password);
      if (adminRes.success) {
        navigate(getRedirectTarget(true));
        return;
      }

      setIsSubmitting(true);
      const fbRes = await loginWithEmail(normalizedEmail, password);
      setIsSubmitting(false);
      if (fbRes.success && fbRes.user) {
        const adminCheck = authenticateAdminByGoogleEmail(
          fbRes.user.email,
          fbRes.user.id,
          fbRes.user.fullName
        );
        if (adminCheck.success) {
          navigate(getRedirectTarget(true));
          return;
        }
      }

      setFormError(adminRes.error || 'Incorrect email or password.');
      return;
    }

    setIsSubmitting(true);
    const fbLogin = await loginWithEmail(normalizedEmail, password);
    setIsSubmitting(false);

    if (fbLogin.success) {
      completeCustomerLogin();
      return;
    }

    if (
      dirRecord &&
      dirRecord.role === 'customer' &&
      dirRecord.portalPasskey &&
      dirRecord.portalPasskey === password
    ) {
      setCurrentUser({
        id: dirRecord.uid || dirRecord.id,
        fullName: dirRecord.fullName,
        email: dirRecord.email,
        phone: dirRecord.phone,
        role: dirRecord.role,
        status: dirRecord.status,
        createdAt: dirRecord.createdAt,
        savedProjects: [],
      });
      completeCustomerLogin();
      return;
    }

    setFormError(fbLogin.error || 'Invalid email or password. Please check your credentials.');
  };

  return (
    <div className="bg-white p-7 sm:p-8 rounded-3xl border border-gray-200 shadow-xl max-w-md w-full animate-in fade-in zoom-in-95 duration-200">
      <div className="flex flex-col items-center mb-6">
        <div className="w-12 h-12 bg-orange-600 text-white rounded-2xl flex items-center justify-center mb-3 shadow-sm">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-black text-gray-900 tracking-tight">
          {authMode === 'login' ? 'Sign In' : 'Create Account'}
        </h1>
        <p className="text-xs text-gray-500 mt-1 text-center">
          {authMode === 'login'
            ? 'Sign in with your 10Apples account to access your workspace.'
            : 'Create a 10Apples account to save & manage your modular builds.'}
        </p>
      </div>

      <div className="space-y-4">
        {/* Unified Google Sign-In */}
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={isSubmitting}
          className="w-full py-2.5 px-4 bg-white hover:bg-gray-50 border-2 border-gray-200 hover:border-gray-400 text-gray-800 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2.5 shadow-2xs hover:shadow-xs transition-all cursor-pointer disabled:opacity-50"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
          <span>Continue with Google</span>
        </button>

        <div className="relative flex items-center justify-center">
          <div className="border-t border-gray-200 w-full" />
          <span className="bg-white px-3 text-[10px] uppercase font-bold text-gray-400 shrink-0">
            or email
          </span>
        </div>

        <div className="flex justify-center gap-4 text-xs font-bold mb-2">
          <button
            type="button"
            onClick={() => {
              setAuthMode('login');
              setFormError(null);
            }}
            className={`pb-1 border-b-2 cursor-pointer ${
              authMode === 'login' ? 'border-orange-600 text-orange-600' : 'border-transparent text-gray-400'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMode('register');
              setFormError(null);
            }}
            className={`pb-1 border-b-2 cursor-pointer ${
              authMode === 'register' ? 'border-orange-600 text-orange-600' : 'border-transparent text-gray-400'
            }`}
          >
            Create Account
          </button>
        </div>

        {formError && (
          <p className="text-xs font-semibold text-red-600 bg-red-50 p-2.5 rounded-xl border border-red-200">
            {formError}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {authMode === 'register' && (
            <div>
              <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  setFormError(null);
                }}
                placeholder="Jane Doe"
                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setFormError(null);
              }}
              placeholder="you@domain.com"
              className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setFormError(null);
                }}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 pr-10 bg-gray-50 border border-gray-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-orange-600 text-white font-bold py-3 px-4 rounded-xl shadow-xs hover:bg-orange-700 transition-colors cursor-pointer text-xs sm:text-sm uppercase tracking-wider disabled:opacity-50"
          >
            {isSubmitting
              ? 'Signing in...'
              : authMode === 'register'
              ? 'Create Account'
              : 'Sign In'}
          </button>
        </form>
      </div>

      {showFooterLinks && (
        <div className="mt-6 pt-4 border-t border-gray-100 flex items-center justify-between text-xs font-semibold text-gray-500">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="hover:text-gray-900 cursor-pointer"
          >
            ← Return to Homepage
          </button>
          <button
            type="button"
            onClick={() => navigate('/configurator')}
            className="hover:text-orange-600 cursor-pointer"
          >
            Customize Home →
          </button>
        </div>
      )}
    </div>
  );
};
