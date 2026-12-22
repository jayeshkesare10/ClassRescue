import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, Mail, Sparkles } from 'lucide-react';
import { Logo } from '../components/common/Logo';
import { Button } from '../components/common/UI';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { isSupabaseConfigured } from '../services/supabase';

export function LoginPage() {
  const { loginWithEmail, loginWithDemo } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      await loginWithEmail(email.trim(), password);
      showToast('Welcome back!', 'Signed in successfully.');
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = async () => {
    setError('');
    setDemoLoading(true);
    try {
      await loginWithDemo();
      showToast('Demo Workspace Ready', 'Signed in as Academic Coordinator (Demo).');
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed.');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F8FF] px-4 py-10">
      <Link to="/" className="mb-8">
        <Logo size="lg" showTagline />
      </Link>

      <div className="cr-card w-full max-w-md p-7 sm:p-8">
        <div className="text-center">
          <h1 className="text-2xl font-extrabold text-[#193451]">Sign in to ClassRescue</h1>
          <p className="mt-1.5 text-sm text-[#71839B]">
            Coordinate disruptions and verify schedules effortlessly.
          </p>
        </div>

        {/* One-click Demo Login for Judges */}
        <div className="mt-6 rounded-2xl border border-[#CFE4FF] bg-[#EAF3FF]/65 p-4">
          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#397FC1] text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="flex-1">
              <p className="text-xs font-bold text-[#193451]">Judge & Evaluator Demo Mode</p>
              <p className="mt-0.5 text-xs text-[#71839B]">
                Explore the full working platform immediately with official sample data—no credentials required.
              </p>
              <Button
                variant="primary"
                size="sm"
                className="mt-3 w-full"
                loading={demoLoading}
                onClick={handleDemo}
              >
                Continue as Demo Coordinator <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>

        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#EAF3FF]" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71839B]">
            or sign in with email
          </span>
          <div className="h-px flex-1 bg-[#EAF3FF]" />
        </div>

        {!isSupabaseConfigured && (
          <div className="mb-4 rounded-xl bg-[#FFF0D6] px-3.5 py-2.5 text-xs text-[#92400E]">
            Supabase Auth credentials are not configured yet. Use Demo Mode above to explore the application.
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl bg-[#FFE4E4] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#193451]">Email Address</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#71839B]" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="coordinator@college.edu"
                className="w-full rounded-xl border border-[#CFE4FF] bg-[#F4F8FF] py-2.5 pr-3 pl-10 text-sm text-[#193451] placeholder:text-[#71839B]/70 focus:border-[#397FC1] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#397FC1]/15"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold text-[#193451]">Password</label>
              <Link to="/forgot-password" className="text-xs font-semibold text-[#397FC1] hover:underline">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#71839B]" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-xl border border-[#CFE4FF] bg-[#F4F8FF] py-2.5 pr-10 pl-10 text-sm text-[#193451] placeholder:text-[#71839B]/70 focus:border-[#397FC1] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#397FC1]/15"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-[#71839B] hover:text-[#193451]"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <Button type="submit" variant="outline" className="w-full" loading={loading}>
            Sign In
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-[#71839B]">
          New to ClassRescue?{' '}
          <Link to="/register" className="font-semibold text-[#397FC1] hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}

