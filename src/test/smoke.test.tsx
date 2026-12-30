import { render, screen } from '@testing-library/react-native';
import { TamaguiProvider, Text } from 'tamagui';

import { ZERO_MONEY } from '@/shared/domain/money.schema';

import { tamaguiConfig } from '../../tamagui.config';

test('renders a Tamagui component with app code', async () => {
  await render(
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      <Text>Balance: {ZERO_MONEY}</Text>
    </TamaguiProvider>,
  );

  expect(screen.getByText('Balance: 0')).toBeOnTheScreen();
});
