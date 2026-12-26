import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Check } from 'lucide-react';
import type { PublicUser } from '@shared/types';
import { signupSchema } from '@shared/validation';
import { api, errorMessage } from '@/lib/api';
import { queryKeys, queryClient } from '@/lib/query';
import { toast } from '@/store/toast';
import { Button, Field, Input } from '@/components/ui/primitives';
import { InlineError } from '@/components/ui/feedback';
import { PizzaDiscAnimated } from '@/components/pizza/PizzaVisual2D';

type FormValues = z.infer<typeof signupSchema>;

export default function Signup() {
  const [params] = useSearchParams();
  const next = params.get('next') ?? '/menu';
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { name: '', email: '', phone: '', password: '' },
  });

  const password = watch('password') ?? '';
  const checks = [
    { label: '8+ characters', ok: password.length >= 8 },
    { label: 'contains a number', ok: /[0-9]/.test(password) },
    { label: 'contains a letter', ok: /[A-Za-z]/.test(password) },
  ];

  const submit = handleSubmit(async (values) => {
    setError(null);
    try {
      const response = await api<{ user: PublicUser }>('/auth/register', { method: 'POST', body: values });
      queryClient.setQueryData(queryKeys.me, { user: response.user });
      await queryClient.invalidateQueries();
      toast.success('Account created', 'You also get 0 points to start — earn on every order.');
      navigate(next, { replace: true });
    } catch (caught) {
      setError(errorMessage(caught));
    }
  });

  return (
    <div className="container-page grid items-center gap-10 py-12 lg:grid-cols-2">
      <div className="mx-auto w-full max-w-md">
        <p className="eyebrow mb-2">Join SliceCraft</p>
        <h1 className="text-3xl font-extrabold">Create your account</h1>
        <p className="mt-2 text-sm text-muted">
          Free, takes 20 seconds. You get order history, live tracking, favourites and loyalty points.
        </p>

        <form onSubmit={submit} className="mt-6 space-y-3" noValidate>
          <Field label="Full name" htmlFor="name" error={errors.name?.message}>
            <Input id="name" autoComplete="name" placeholder="Aarav Sharma" {...register('name')} invalid={Boolean(errors.name)} />
          </Field>
          <Field label="Email" htmlFor="email" error={errors.email?.message}>
            <Input id="email" type="email" autoComplete="email" placeholder="you@example.com" {...register('email')} invalid={Boolean(errors.email)} />
          </Field>
          <Field label="Phone (optional)" htmlFor="phone" error={errors.phone?.message} hint="Used by the rider if they cannot find you.">
            <Input id="phone" inputMode="tel" autoComplete="tel" placeholder="98765 43210" {...register('phone')} invalid={Boolean(errors.phone)} />
          </Field>
          <Field label="Password" htmlFor="password" error={errors.password?.message}>
            <Input id="password" type="password" autoComplete="new-password" placeholder="••••••••" {...register('password')} invalid={Boolean(errors.password)} />
          </Field>
          <ul className="flex flex-wrap gap-2 text-[11px]">
            {checks.map((check) => (
              <li key={check.label} className={check.ok ? 'inline-flex items-center gap-1 text-basil' : 'inline-flex items-center gap-1 text-muted'}>
                <Check className="h-3 w-3" /> {check.label}
              </li>
            ))}
          </ul>

          {error ? <InlineError>{error}</InlineError> : null}

          <Button type="submit" fullWidth size="lg" loading={isSubmitting} rightIcon={<ArrowRight className="h-4 w-4" />}>
            Create account
          </Button>
        </form>

        <p className="mt-4 text-center text-xs text-muted">
          Already have an account?{' '}
          <Link to={`/login${next !== '/menu' ? `?next=${encodeURIComponent(next)}` : ''}`} className="font-semibold text-brand hover:underline">
            Sign in
          </Link>
        </p>
      </div>

      <div className="relative mx-auto hidden max-w-sm lg:block">
        <div className="absolute inset-0 rounded-full bg-hero-glow blur-2xl" aria-hidden />
        <PizzaDiscAnimated toppingKinds={['veg', 'cheese', 'nonveg', 'basil', 'olive', 'cheese', 'veg']} className="relative aspect-square" />
      </div>
    </div>
  );
}
