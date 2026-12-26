import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { AddressInput } from '@shared/types';
import { addressSchema } from '@shared/validation';
import { errorMessage } from '@/lib/api';
import { Button, Field, Input } from '@/components/ui/primitives';
import { InlineError } from '@/components/ui/feedback';

type FormValues = z.infer<typeof addressSchema>;

export function AddressForm({
  defaultValues,
  onSubmit,
  loading,
  onCancel,
  submitLabel = 'Save address',
}: {
  defaultValues?: Partial<FormValues>;
  onSubmit: (values: AddressInput) => Promise<void>;
  loading?: boolean;
  onCancel?: () => void;
  submitLabel?: string;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
  } = useForm<FormValues>({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      label: 'Home',
      name: '',
      phone: '',
      house: '',
      street: '',
      area: '',
      city: 'Bengaluru',
      pincode: '',
      landmark: '',
      ...defaultValues,
    },
  });

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(values as AddressInput);
    } catch (error) {
      setError('root', { message: errorMessage(error) });
    }
  });

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Label" htmlFor="address-label" error={errors.label?.message}>
          <Input id="address-label" placeholder="Home / Work" {...register('label')} invalid={Boolean(errors.label)} />
        </Field>
        <Field label="Receiver name" htmlFor="address-name" error={errors.name?.message}>
          <Input id="address-name" placeholder="Aarav Sharma" {...register('name')} invalid={Boolean(errors.name)} />
        </Field>
        <Field label="Phone" htmlFor="address-phone" error={errors.phone?.message}>
          <Input id="address-phone" inputMode="tel" placeholder="98765 43210" {...register('phone')} invalid={Boolean(errors.phone)} />
        </Field>
        <Field label="House / flat no." htmlFor="address-house" error={errors.house?.message}>
          <Input id="address-house" placeholder="402, Sunrise Residency" {...register('house')} invalid={Boolean(errors.house)} />
        </Field>
        <Field label="Street" htmlFor="address-street" error={errors.street?.message}>
          <Input id="address-street" placeholder="12th Main Road" {...register('street')} invalid={Boolean(errors.street)} />
        </Field>
        <Field label="Area" htmlFor="address-area" error={errors.area?.message}>
          <Input id="address-area" placeholder="Indiranagar" {...register('area')} invalid={Boolean(errors.area)} />
        </Field>
        <Field label="City" htmlFor="address-city" error={errors.city?.message}>
          <Input id="address-city" placeholder="Bengaluru" {...register('city')} invalid={Boolean(errors.city)} />
        </Field>
        <Field label="Pincode" htmlFor="address-pincode" error={errors.pincode?.message}>
          <Input id="address-pincode" inputMode="numeric" maxLength={6} placeholder="560038" {...register('pincode')} invalid={Boolean(errors.pincode)} />
        </Field>
      </div>
      <Field label="Landmark (optional)" htmlFor="address-landmark" error={errors.landmark?.message}>
        <Input id="address-landmark" placeholder="Opposite the metro station" {...register('landmark')} />
      </Field>

      {errors.root?.message ? <InlineError>{errors.root.message}</InlineError> : null}

      <div className="flex gap-2">
        <Button type="submit" loading={loading || isSubmitting}>
          {submitLabel}
        </Button>
        {onCancel ? (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
}
