'use client';

import { useState }  from 'react';
import { useRouter } from 'next/navigation';
import { motion }    from 'framer-motion';
import { Eye, EyeOff, Hexagon, Loader2, ArrowRight } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { authApi } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [showPwd,  setShowPwd]  = useState(false);

  const loginMutation = useMutation({
    mutationFn: () => authApi.login({ email, password }),
    onSuccess: ({ tokens }) => {
      localStorage.setItem('nd_access',  tokens.accessToken);
      localStorage.setItem('nd_refresh', tokens.refreshToken);
      toast.success('Welcome back!');
      router.push('/dashboard');
    },
    onError: () => toast.error('Invalid email or password'),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loginMutation.mutate();
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4"
      style={{ background: 'var(--nd-bg)' }}
    >
      {/* Glow backdrop */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'radial-gradient(ellipse 80% 60% at 50% -10%, color-mix(in srgb, var(--nd-primary) 12%, transparent), transparent)',
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 28 }}
        className="relative w-full max-w-sm"
      >
        {/* Logo */}
        <div className="flex flex-col items-center mb-8 gap-3">
          <motion.div
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 400, damping: 20 }}
            className="w-14 h-14 rounded-2xl flex items-center justify-center"
            style={{
              background: 'var(--nd-primary)',
              boxShadow: '0 0 40px color-mix(in srgb, var(--nd-primary) 50%, transparent)',
            }}
          >
            <Hexagon size={28} color="white" strokeWidth={2} />
          </motion.div>
          <div className="text-center">
            <h1
              className="font-display font-bold text-2xl"
              style={{ color: 'var(--nd-text)', fontFamily: 'var(--font-display)' }}
            >
              NeuralDash Studio
            </h1>
            <p className="text-sm mt-1" style={{ color: 'var(--nd-muted)' }}>
              Sign in to your workspace
            </p>
          </div>
        </div>

        {/* Card */}
        <div className="nd-card p-7">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium" style={{ color: 'var(--nd-muted)' }}>
                Email address
              </label>
              <input
                type="email"
                required
                className="nd-input"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium" style={{ color: 'var(--nd-muted)' }}>
                Password
              </label>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  required
                  className="nd-input pr-10"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                  style={{ color: 'var(--nd-muted)' }}
                  tabIndex={-1}
                >
                  {showPwd ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loginMutation.isPending || !email || !password}
              className="nd-btn-primary w-full justify-center py-2.5 mt-2 text-sm font-semibold
                         disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loginMutation.isPending ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <>Sign In <ArrowRight size={14} /></>
              )}
            </button>
          </form>

          <div
            className="my-5 flex items-center gap-3"
            style={{ color: 'var(--nd-border)' }}
          >
            <div className="flex-1 h-px" style={{ background: 'var(--nd-border)' }} />
            <span className="text-xs" style={{ color: 'var(--nd-muted)' }}>or</span>
            <div className="flex-1 h-px" style={{ background: 'var(--nd-border)' }} />
          </div>

          <p className="text-center text-sm" style={{ color: 'var(--nd-muted)' }}>
            Don&apos;t have an account?{' '}
            <button
              onClick={() => router.push('/auth/register')}
              className="font-semibold transition-colors"
              style={{ color: 'var(--nd-primary)' }}
            >
              Sign up free
            </button>
          </p>
        </div>

        <p className="text-center mt-6 text-xs" style={{ color: 'var(--nd-muted)' }}>
          By signing in you agree to our{' '}
          <span style={{ color: 'var(--nd-primary)' }} className="cursor-pointer">Terms</span> and{' '}
          <span style={{ color: 'var(--nd-primary)' }} className="cursor-pointer">Privacy Policy</span>
        </p>
      </motion.div>
    </div>
  );
}
