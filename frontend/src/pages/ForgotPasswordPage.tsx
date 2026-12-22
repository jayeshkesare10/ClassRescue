import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail } from 'lucide-react';
import { Logo } from '../components/common/Logo';
import { Button } from '../components/common/UI';
import { useAuth } from '../contexts/AuthContext';

export function ForgotPasswordPage() {
  const { sendPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    setLoading(true);
    try {
      await sendPasswordReset(email.trim());
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reset email.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F8FF] px-4 py-10">
      <Link to="/" className="mb-8">
        <Logo size="lg" showTagline />
      </Link>

      <div className="cr-card w-full max-w-md p-7 sm:p-8">
        <h1 className="text-2xl font-extrabold text-[#193451]">Reset Password</h1>
        <p className="mt-1.5 text-sm text-[#71839B]">
          Enter your coordinator email and we’ll send you a reset link.
        </p>

        {error && (
          <div className="mt-5 rounded-xl bg-[#FFE4E4] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]">
            {error}
          </div>
        )}
        {sent && (
          <div className="mt-5 rounded-xl bg-[#DDF5E8] px-3.5 py-2.5 text-xs font-medium text-[#166534]">
            Password reset link sent to {email}. Check your inbox.
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#193451]">Email Address</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#71839B]" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="coordinator@college.edu"
                className="w-full rounded-xl border border-[#CFE4FF] bg-[#F4F8FF] py-2.5 pr-3 pl-10 text-sm text-[#193451] focus:border-[#397FC1] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#397FC1]/15"
              />
            </div>
          </div>

          <Button type="submit" className="w-full" loading={loading}>
            Send Reset Link
          </Button>
        </form>

        <Link
          to="/login"
          className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[#397FC1] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to login
        </Link>
      </div>
    </div>
  );
}

