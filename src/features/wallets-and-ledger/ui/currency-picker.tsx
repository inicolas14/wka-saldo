import { useState } from 'react';
import { FlatList, Keyboard, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Input, Text, XStack, YStack } from 'tamagui';

import { findCurrency, searchCurrencies, type Currency } from '@/shared/domain/currency';

type CurrencyPickerProps = {
  initialCode: string | null;
  onConfirm: (code: string) => void;
};

/**
 * A searchable list of currencies with a button that confirms the selected one.
 * `initialCode` is selected to begin with and tops the unsearched list. The button is disabled
 * while nothing is selected.
 */
export function CurrencyPicker({ initialCode, onConfirm }: CurrencyPickerProps) {
  const [query, setQuery] = useState('');
  const [selectedCode, setSelectedCode] = useState(initialCode);
  const insets = useSafeAreaInsets();

  const select = (code: string) => {
    setSelectedCode(code);
    Keyboard.dismiss();
  };

  return (
    <YStack flex={1} bg="background">
      <YStack p={16}>
        <Input
          aria-label="Search currencies"
          placeholder="Search by code or name"
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
        />
      </YStack>
      <FlatList
        data={listedCurrencies(query, initialCode)}
        extraData={selectedCode}
        keyExtractor={(currency) => currency.code}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <CurrencyRow
            currency={item}
            selected={item.code === selectedCode}
            onPress={() => select(item.code)}
          />
        )}
        ListEmptyComponent={
          <Text p={16} text="center" color="color">
            No currency matches your search.
          </Text>
        }
      />
      <YStack p={16} pb={16 + insets.bottom}>
        <Button
          accessible
          disabled={selectedCode === null}
          opacity={selectedCode === null ? 0.5 : 1}
          onPress={() => selectedCode !== null && onConfirm(selectedCode)}>
          {selectedCode === null ? 'Choose a currency' : `Use ${selectedCode}`}
        </Button>
      </YStack>
    </YStack>
  );
}

/** The currencies matching the query. An empty query lists all, with `firstCode` at the top. */
function listedCurrencies(query: string, firstCode: string | null): readonly Currency[] {
  const matches = searchCurrencies(query);
  const first = findCurrency(firstCode);
  if (query.trim() !== '' || !first) return matches;
  return [first, ...matches.filter((currency) => currency !== first)];
}

type CurrencyRowProps = { currency: Currency; selected: boolean; onPress: () => void };

function CurrencyRow({ currency, selected, onPress }: CurrencyRowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${currency.code}, ${currency.name}`}
      accessibilityState={{ selected }}
      onPress={onPress}>
      <XStack items="center" gap={12} px={16} py={14} bg={selected ? 'color-2' : 'background'}>
        <Text minW={44} fontWeight="700" color="color">
          {currency.code}
        </Text>
        <Text flex={1} color="color">
          {currency.name}
        </Text>
        <Text color="color">{currency.symbol}</Text>
      </XStack>
    </Pressable>
  );
}
