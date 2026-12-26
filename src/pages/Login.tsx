import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Mail, Lock } from 'lucide-react';
import type { PublicUser } from '@shared/types';
import { loginSchema } from '@shared/validation';
import { api, errorMessage } from '@/lib/api';
import { queryKeys, queryClient } from '@/lib/query';
import { toast } from '@/store/toast';
import { Button, Field, Input } from '@/components/ui/primitives';
import { InlineError } from '@/components/ui/feedback';
import { DemoLogins } from '@/components/auth/DemoLogins';
import { PizzaDisc } from '@/components/pizza/PizzaVisual2D';

type FormValues = z.infer<typeof loginSchema>;

const roleHome: Record<string, string> = {
  ADMIN: '/admin',
  KITCHEN: '/kitchen',
  RIDER: '/rider',
};

export default function Login() {
  const [params] = useSearchParams();
  const next = params.get('next');
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });

  const submit = handleSubmit(async (values) => {
    setError(null);
    try {
      const response = await api<{ user: PublicUser }>('/auth/login', { method: 'POST', body: values });
      queryClient.setQueryData(queryKeys.me, { user: response.user });
      await queryClient.invalidateQueries();
      toast.success(`Welcome back, ${response.user.name.split(' ')[0]}`, response.user.role !== 'CUSTOMER' ? `Signed in as ${response.user.role.toLowerCase()}` : undefined);
      navigate(next ?? roleHome[response.user.role] ?? '/menu', { replace: true });
    } catch (caught) {
      setError(errorMessage(caught));
    }
  });

  const demoLogin = async (email: string, password: string) => {
    setValue('email', email);
    setValue('password', password);
    await submit();
  };

  return (
    <div className="container-page grid items-center gap-10 py-12 lg:grid-cols-2">
      <div className="mx-auto w-full max-w-md">
        <p className="eyebrow mb-2">Welcome back</p>
        <h1 className="text-3xl font-extrabold">Sign in to SliceCraft</h1>
        <p className="mt-2 text-sm text-muted">
          Track live orders, reorder in two taps and spend your loyalty points.
        </p>

        <form onSubmit={submit} className="mt-6 space-y-3" noValidate>
          <Field label="Email" htmlFor="email" error={errors.email?.message}>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input id="email" type="email" autoComplete="email" placeholder="you@example.com" className="pl-9" {...register('email')} invalid={Boolean(errors.email)} />
            </div>
          </Field>
          <Field label="Password" htmlFor="password" error={errors.password?.message}>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input id="password" type="password" autoComplete="current-password" placeholder="••••••••" className="pl-9" {...register('password')} invalid={Boolean(errors.password)} />
            </div>
          </Field>

          {error ? <InlineError>{error}</InlineError> : null}

          <Button type="submit" fullWidth size="lg" loading={isSubmitting} rightIcon={<ArrowRight className="h-4 w-4" />}>
            Sign in
          </Button>
        </form>

        <p className="mt-4 text-center text-xs text-muted">
          New here?{' '}
          <Link to={`/signup${next ? `?next=${encodeURIComponent(next)}` : ''}`} className="font-semibold text-brand hover:underline">
            Create an account
          </Link>
        </p>

        <div className="mt-5">
          <DemoLogins onPick={demoLogin} disabled={isSubmitting} />
        </div>
      </div>

      <div className="relative mx-auto hidden max-w-sm lg:block">
        <div className="absolute inset-0 rounded-full bg-hero-glow blur-2xl" aria-hidden />
        <div className="relative animate-spin-slow">
          <PizzaDisc toppingKinds={['veg', 'cheese', 'nonveg', 'basil', 'olive', 'veg', 'cheese']} />
        </div>
      </div>
    </div>
  );
}
