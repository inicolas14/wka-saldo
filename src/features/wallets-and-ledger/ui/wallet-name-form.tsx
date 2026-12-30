import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { Button, XStack, YStack } from 'tamagui';
import { z } from 'zod';

import type { Result } from '@/shared/lib/result';
import { ErrorText } from '@/shared/ui/form-field';

import type { WalletChangeError } from '../application/change-wallet';
import { NAME_ERROR_MESSAGES, WalletNameField, walletNameFieldSchema } from './wallet-name-field';

const formSchema = z.object({ name: walletNameFieldSchema });

type WalletNameFormProps = {
  defaultName: string;
  submitLabel: string;
  onSubmit: (name: string) => Result<unknown, WalletChangeError>;
  /** Called once `onSubmit` succeeds, and when the user cancels. */
  onClose: () => void;
};

/**
 * A Wallet name with buttons to submit it or cancel. A refusal from `onSubmit` is shown under
 * the field.
 */
export function WalletNameForm({
  defaultName,
  submitLabel,
  onSubmit,
  onClose,
}: WalletNameFormProps) {
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<z.input<typeof formSchema>, unknown, z.output<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: defaultName },
  });

  const submit = handleSubmit(({ name }) => {
    const result = onSubmit(name);
    if (result.ok) {
      onClose();
      return;
    }
    if (result.error === 'InvalidName' || result.error === 'NameTaken') {
      setError('name', { message: NAME_ERROR_MESSAGES[result.error] });
      return;
    }
    setError('root', { message: "The Wallet couldn't be saved." });
  });

  return (
    <YStack gap={12}>
      <Controller
        control={control}
        name="name"
        render={({ field }) => (
          <WalletNameField
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.name?.message}
          />
        )}
      />
      {errors.root && <ErrorText message={errors.root.message} />}
      <XStack gap={8}>
        <Button accessible flex={1} onPress={() => submit()}>
          {submitLabel}
        </Button>
        <Button accessible flex={1} onPress={onClose}>
          Cancel
        </Button>
      </XStack>
    </YStack>
  );
}
