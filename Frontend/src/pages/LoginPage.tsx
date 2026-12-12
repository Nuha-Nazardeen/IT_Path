import { useState } from 'react';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { useAuth } from '../hooks/useAuth';
import { authService } from '../services/authService';

interface LoginPageProps {
  onNavigate: (path: string) => void;
}

type AuthMode = 'login' | 'forgot-create' | 'forgot-verify';

interface PasswordInputProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  minLength?: number;
  required?: boolean;
}

function PasswordInput({
  id,
  value,
  onChange,
  placeholder = '••••••••',
  minLength,
  required = true,
}: PasswordInputProps) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
      <input
        className="form-input"
        id={id}
        type={showPassword ? 'text' : 'password'}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        minLength={minLength}
        required={required}
        style={{ width: '100%', paddingRight: '42px' }}
      />
      <button
        type="button"
        onClick={() => setShowPassword((prev) => !prev)}
        aria-label={showPassword ? 'Hide password' : 'Show password'}
        title={showPassword ? 'Hide password' : 'Show password'}
        style={{
          position: 'absolute',
          right: '12px',
          background: 'none',
          border: 'none',
          padding: 0,
          cursor: 'pointer',
          color: 'var(--text-secondary)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {showPassword ? (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
            <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
            <line x1="1" y1="1" x2="23" y2="23" />
            <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
          </svg>
        ) : (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
    </div>
  );
}

export function LoginPage({ onNavigate }: LoginPageProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [statusMessage, setStatusMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { login } = useAuth();

  const resetForgotFields = () => {
    setNewPassword('');
    setConfirmPassword('');
    setOtp('');
  };

  const handleOpenForgotPassword = () => {
    setStatusMessage(null);
    resetForgotFields();
    setMode('forgot-create');
  };

  const handleBackToLogin = () => {
    setStatusMessage(null);
    resetForgotFields();
    setMode('login');
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    const normalizedEmail = email.trim().toLowerCase();

    try {
      setIsSubmitting(true);
      const user = await login({ email: normalizedEmail, password });

      if (user.role === 'admin') {
        alert('Login successful as Administrator');
        onNavigate('/admin-dashboard');
      } else {
        alert(`Login successful for: ${user.fullName}`);
        onNavigate('/dashboard');
      }
    } catch (error: unknown) {
      console.error('Login error:', error);
      const message = error instanceof Error ? error.message : 'Failed to connect to backend server. Please verify backend is running.';
      setStatusMessage({ type: 'error', text: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    const normalizedEmail = email.trim().toLowerCase();

    if (newPassword.length < 8) {
      setStatusMessage({ type: 'error', text: 'New password must be at least 8 characters.' });
      return;
    }

    if (newPassword !== confirmPassword) {
      setStatusMessage({ type: 'error', text: 'New password and confirm password do not match.' });
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await authService.forgotPassword(normalizedEmail);
      setEmail(normalizedEmail);
      setStatusMessage({ type: 'success', text: res.message });
      setMode('forgot-verify');
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to send OTP.';
      setStatusMessage({ type: 'error', text: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    setStatusMessage(null);
    try {
      setIsSubmitting(true);
      const res = await authService.forgotPassword(email.trim().toLowerCase());
      setStatusMessage({ type: 'success', text: res.message });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to resend OTP.';
      setStatusMessage({ type: 'error', text: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyOtpAndUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    try {
      setIsSubmitting(true);
      const res = await authService.resetPassword({
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
        newPassword,
      });
      setPassword('');
      resetForgotFields();
      setMode('login');
      setStatusMessage({ type: 'success', text: res.message });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to update password.';
      setStatusMessage({ type: 'error', text: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const headerTitle =
    mode === 'login'
      ? 'Welcome Back'
      : mode === 'forgot-create'
        ? 'Reset Password'
        : 'Enter Email OTP';

  const headerSubtitle =
    mode === 'login'
      ? 'Continue your IT career journey'
      : mode === 'forgot-create'
        ? 'Create your new password and we will send an OTP to your email'
        : `Enter the 6-digit OTP sent to ${email}`;

  return (
    <div className="app-container">
      <Navbar onNavigate={onNavigate} activePath="/login" />
      
      <main className="auth-page">
        <div className="auth-card">
          <div className="auth-header">
            <h2 className="auth-title">{headerTitle}</h2>
            <p className="auth-subtitle">{headerSubtitle}</p>
          </div>

          {statusMessage && (
            <div
              role="alert"
              style={{
                padding: '12px 14px',
                borderRadius: '8px',
                marginBottom: '18px',
                fontSize: '13px',
                fontWeight: 500,
                backgroundColor: statusMessage.type === 'error' ? '#fef2f2' : '#ecfdf5',
                color: statusMessage.type === 'error' ? '#b91c1c' : '#047857',
                border: `1px solid ${statusMessage.type === 'error' ? '#fecaca' : '#a7f3d0'}`,
              }}
            >
              {statusMessage.text}
            </div>
          )}

          {mode === 'login' && (
            <form className="auth-form" onSubmit={handleLoginSubmit}>
              <div className="form-group">
                <label className="form-label" htmlFor="email">University Email</label>
                <input
                  className="form-input"
                  id="email"
                  type="email"
                  placeholder="name@university.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label className="form-label" htmlFor="password">Password</label>
                  <button
                    type="button"
                    className="auth-link"
                    onClick={handleOpenForgotPassword}
                    style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontSize: '12px' }}
                  >
                    Forgot password?
                  </button>
                </div>
                <PasswordInput
                  id="password"
                  value={password}
                  onChange={setPassword}
                />
              </div>

              <button className="auth-submit-btn" type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Logging In...' : 'Log In'}
              </button>
            </form>
          )}

          {mode === 'forgot-create' && (
            <form className="auth-form" onSubmit={handleSendOtp}>
              <div className="form-group">
                <label className="form-label" htmlFor="reset-email">University Email</label>
                <input
                  className="form-input"
                  id="reset-email"
                  type="email"
                  placeholder="name@university.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="new-password">New Password</label>
                <PasswordInput
                  id="new-password"
                  value={newPassword}
                  onChange={setNewPassword}
                  placeholder="Minimum 8 characters"
                  minLength={8}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="confirm-new-password">Confirm New Password</label>
                <PasswordInput
                  id="confirm-new-password"
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  placeholder="Re-enter new password"
                  minLength={8}
                />
              </div>

              <button className="auth-submit-btn" type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Sending OTP...' : 'Send OTP to Email'}
              </button>

              <button
                type="button"
                className="auth-link"
                onClick={handleBackToLogin}
                style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '13px', textAlign: 'center' }}
              >
                Back to Log In
              </button>
            </form>
          )}

          {mode === 'forgot-verify' && (
            <form className="auth-form" onSubmit={handleVerifyOtpAndUpdate}>
              <div className="form-group">
                <label className="form-label" htmlFor="otp-code">6-Digit OTP</label>
                <input
                  className="form-input"
                  id="otp-code"
                  type="text"
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  placeholder="Enter 6-digit OTP"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  required
                  style={{ letterSpacing: '6px', textAlign: 'center', fontWeight: 700, fontSize: '16px' }}
                />
              </div>

              <button className="auth-submit-btn" type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Updating Password...' : 'Verify OTP & Update Password'}
              </button>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px' }}>
                <button
                  type="button"
                  className="auth-link"
                  onClick={handleResendOtp}
                  disabled={isSubmitting}
                  style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
                >
                  Resend OTP
                </button>
                <button
                  type="button"
                  className="auth-link"
                  onClick={() => {
                    setStatusMessage(null);
                    setMode('forgot-create');
                  }}
                  style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
                >
                  Change Email / Password
                </button>
              </div>

              <button
                type="button"
                className="auth-link"
                onClick={handleBackToLogin}
                style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '13px', textAlign: 'center' }}
              >
                Back to Log In
              </button>
            </form>
          )}

          <div className="auth-footer">
            Don't have an account?{' '}
            <a 
              href="/register" 
              className="auth-link"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/register');
              }}
            >
              Sign Up
            </a>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
export default LoginPage;
