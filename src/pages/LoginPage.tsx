import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Compass, Eye, EyeOff, ArrowRight, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractErrorMessage } from '../services/api';
import AUTH_IMAGE from '../assets/images/auth_travel_editorial_1796710499339.jpg';

export function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password, rememberMe);
      showToast('Signed in to TripReady.');
      navigate('/dashboard');
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to sign in. Please check your credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoFill = async () => {
    setError('');
    setEmail('alex.johnson@tripready.demo');
    setPassword('DemoPass123!');
    setSubmitting(true);
    try {
      await login('alex.johnson@tripready.demo', 'DemoPass123!', true);
      showToast('Signed in with demonstration account.');
      navigate('/dashboard');
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to sign in to demo account.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#F6F8FC]">
      {/* Left Architectural Visual Panel */}
      <div className="hidden lg:flex lg:col-span-5 relative bg-[#0C2340] overflow-hidden flex-col justify-between p-10 text-white">
        <img
          src={AUTH_IMAGE}
          alt="Sunlit international airport terminal lounge overlooking runway"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-85"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#0C2340] via-[#0C2340]/55 to-[#0C2340]/35"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-lg bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-center">
            <Compass className="w-5 h-5 text-white" aria-hidden="true" />
          </span>
          <span className="font-display font-bold text-xl tracking-tight">TripReady</span>
        </div>

        <div className="relative z-10 space-y-5 max-w-md">
          <h1 className="font-display text-3xl font-bold leading-tight text-white">
            Every document, traveller, and booking verified before departure.
          </h1>
          <p className="text-sm text-slate-200 leading-relaxed">
            Organize multi-traveller checklists, track passport and visa expiry windows
            automatically, and spot missing confirmations early.
          </p>
          <div className="pt-4 border-t border-white/15 flex items-start gap-2.5 text-xs text-slate-300">
            <ShieldCheck className="w-4 h-4 text-[#4D9DE0] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              TripReady is an organizational planning system. Always confirm official entry and
              visa requirements with government authorities.
            </span>
          </div>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="lg:col-span-7 flex flex-col justify-center items-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-2.5 mb-8 text-[#173B67]">
            <span className="w-9 h-9 rounded-lg bg-[#173B67] text-white flex items-center justify-center">
              <Compass className="w-5 h-5" aria-hidden="true" />
            </span>
            <span className="font-display font-bold text-xl tracking-tight">TripReady</span>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
            <div className="mb-6">
              <h2 className="font-display text-2xl font-bold text-slate-900">Sign in</h2>
              <p className="text-sm text-slate-500 mt-1">
                Access your trips, traveller checklists, and expiry alerts.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Email address
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#4D9DE0] focus:border-[#4D9DE0]"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full px-3.5 py-2.5 pr-10 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#4D9DE0] focus:border-[#4D9DE0]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-2 text-sm text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-[#173B67] focus:ring-[#4D9DE0]"
                  />
                  <span>Remember me for 30 days</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full mt-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#173B67] hover:bg-[#1E4D85] disabled:opacity-60 rounded-lg transition-colors"
              >
                <span>{submitting ? 'Signing in…' : 'Sign in'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>

            {/* Demonstration Account Access */}
            <div className="mt-6 pt-6 border-t border-slate-200">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-slate-800">
                    Explore with sample demonstration data
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 font-mono">
                    alex.johnson@tripready.demo
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDemoFill}
                  disabled={submitting}
                  className="px-3.5 py-2 text-xs font-semibold text-[#173B67] bg-[#EBF4FC] hover:bg-[#dcebfa] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Use Demo Account
                </button>
              </div>
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-slate-600">
            New to TripReady?{' '}
            <Link to="/register" className="font-semibold text-[#173B67] hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
