import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { Logo } from '../components/common/Logo';
import { Button } from '../components/common/UI';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

export function RegisterPage() {
  const { registerWithEmail, loginWithDemo } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('Computer Engineering');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      const msg = await registerWithEmail(fullName.trim(), email.trim(), password, department.trim());
      setSuccess(msg);
      showToast('Account Created', msg);
      if (msg.includes('signed in')) {
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = async () => {
    setDemoLoading(true);
    try {
      await loginWithDemo();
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
          <h1 className="text-2xl font-extrabold text-[#193451]">Create Coordinator Account</h1>
          <p className="mt-1.5 text-sm text-[#71839B]">
            Set up your department workspace in seconds.
          </p>
        </div>

        {error && (
          <div className="mt-5 rounded-xl bg-[#FFE4E4] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]">
            {error}
          </div>
        )}
        {success && (
          <div className="mt-5 rounded-xl bg-[#DDF5E8] px-3.5 py-2.5 text-xs font-medium text-[#166534]">
            {success}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#193451]">Full Name</label>
            <div className="relative">
              <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#71839B]" />
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Prof. A. Sharma"
                className="w-full rounded-xl border border-[#CFE4FF] bg-[#F4F8FF] py-2.5 pr-3 pl-10 text-sm text-[#193451] placeholder:text-[#71839B]/70 focus:border-[#397FC1] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#397FC1]/15"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#193451]">Department</label>
            <div className="relative">
              <Building2 className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#71839B]" />
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-xl border border-[#CFE4FF] bg-[#F4F8FF] py-2.5 pr-3 pl-10 text-sm text-[#193451] focus:border-[#397FC1] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#397FC1]/15"
              />
            </div>
          </div>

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
            <label className="mb-1.5 block text-xs font-semibold text-[#193451]">Password</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#71839B]" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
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

          <Button type="submit" className="w-full" loading={loading}>
            Create Account
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            loading={demoLoading}
            onClick={handleDemo}
          >
            Or Explore Demo Workspace
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-[#71839B]">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#397FC1] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

