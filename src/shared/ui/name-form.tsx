import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { Button, XStack, YStack } from 'tamagui';
import { z } from 'zod';

import { ErrorText } from './form-field';
import { NameField } from './name-field';

/** Why a submitted name was not saved, and whether the name is what was refused. */
export type NameRefusal = { message: string; isAboutName: boolean };

type NameFormProps = {
  defaultName: string;
  /** Validates the name before it is submitted. */
  nameSchema: z.ZodType<string, string>;
  submitLabel: string;
  /** Saves the name, and returns null once it is saved or why it isn't. */
  onSubmit: (name: string) => NameRefusal | null;
  /** Called once the name is saved, and when the user cancels. */
  onClose: () => void;
};

/**
 * A name with buttons to submit it or cancel. A refusal of the name is shown under the field, and
 * any other below it.
 */
export function NameForm({
  defaultName,
  nameSchema,
  submitLabel,
  onSubmit,
  onClose,
}: NameFormProps) {
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<{ name: string }>({
    resolver: zodResolver(z.object({ name: nameSchema })),
    defaultValues: { name: defaultName },
  });

  const submit = handleSubmit(({ name }) => {
    const refusal = onSubmit(name);
    if (refusal === null) {
      onClose();
      return;
    }
    setError(refusal.isAboutName ? 'name' : 'root', { message: refusal.message });
  });

  return (
    <YStack gap={12}>
      <Controller
        control={control}
        name="name"
        render={({ field }) => (
          <NameField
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
