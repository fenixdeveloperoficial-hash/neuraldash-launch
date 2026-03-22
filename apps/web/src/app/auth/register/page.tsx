'use client';

import { useState }  from 'react';
import { useRouter } from 'next/navigation';
import { motion }    from 'framer-motion';
import { Eye, EyeOff, Hexagon, Loader2, ArrowRight, Check } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { authApi } from '@/lib/api';

const PASSWORD_RULES = [
  { label: 'At least 8 characters', test: (p: string) => p.length >= 8 },
  { label: 'Contains a number',     test: (p: string) => /\d/.test(p) },
  { label: 'Contains a letter',     test: (p: string) => /[a-zA-Z]/.test(p) },
];

export default function RegisterPage() {
  const router = useRouter();
  const [name,     setName]     = useState('');
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [showPwd,  setShowPwd]  = useState(false);

  const registerMutation = useMutation({
    mutationFn: () => authApi.register({ name, email, password }),
    onSuccess: ({ tokens }) => {
      localStorage.setItem('nd_access',  tokens.accessToken);
      localStorage.setItem('nd_refresh', tokens.refreshToken);
      toast.success('Account created! Welcome to NeuralDash.');
      router.push('/dashboard');
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      toast.error(msg ?? 'Failed to create account');
    },
  });

  const valid = PASSWORD_RULES.every((r) => r.test(password));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    registerMutation.mutate();
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4 py-12"
      style={{ background: 'var(--nd-bg)' }}
    >
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'radial-gradient(ellipse 80% 50% at 50% -10%, color-mix(in srgb, var(--nd-primary) 10%, transparent), transparent)',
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
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center"
            style={{ background: 'var(--nd-primary)', boxShadow: '0 0 40px color-mix(in srgb, var(--nd-primary) 50%, transparent)' }}
          >
            <Hexagon size={28} color="white" strokeWidth={2} />
          </div>
          <div className="text-center">
            <h1 className="font-display font-bold text-2xl" style={{ color: 'var(--nd-text)', fontFamily: 'var(--font-display)' }}>
              Create your account
            </h1>
            <p className="text-sm mt-1" style={{ color: 'var(--nd-muted)' }}>
              Free forever. No credit card required.
            </p>
          </div>
        </div>

        <div className="nd-card p-7">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium" style={{ color: 'var(--nd-muted)' }}>Full name</label>
              <input
                required
                className="nd-input"
                placeholder="Jane Smith"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium" style={{ color: 'var(--nd-muted)' }}>Email address</label>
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
              <label className="text-xs font-medium" style={{ color: 'var(--nd-muted)' }}>Password</label>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  required
                  className="nd-input pr-10"
                  placeholder="Create a strong password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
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

              {/* Password strength */}
              {password && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-1.5 pt-1">
                  {PASSWORD_RULES.map((rule) => {
                    const ok = rule.test(password);
                    return (
                      <div key={rule.label} className="flex items-center gap-2">
                        <div
                          className="w-4 h-4 rounded-full flex items-center justify-center flex-none"
                          style={{ background: ok ? 'var(--nd-success)' : 'var(--nd-border)' }}
                        >
                          {ok && <Check size={9} color="white" strokeWidth={3} />}
                        </div>
                        <span className="text-xs" style={{ color: ok ? 'var(--nd-success)' : 'var(--nd-muted)' }}>
                          {rule.label}
                        </span>
                      </div>
                    );
                  })}
                </motion.div>
              )}
            </div>

            <button
              type="submit"
              disabled={registerMutation.isPending || !name || !email || !valid}
              className="nd-btn-primary w-full justify-center py-2.5 mt-2 text-sm font-semibold
                         disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {registerMutation.isPending ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <>Create Account <ArrowRight size={14} /></>
              )}
            </button>
          </form>

          <p className="text-center text-sm mt-5" style={{ color: 'var(--nd-muted)' }}>
            Already have an account?{' '}
            <button
              onClick={() => router.push('/auth/login')}
              className="font-semibold"
              style={{ color: 'var(--nd-primary)' }}
            >
              Sign in
            </button>
          </p>
        </div>
      </motion.div>
    </div>
  );
}
