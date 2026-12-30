import { router } from 'expo-router';
import { SymbolView, type AndroidSymbol } from 'expo-symbols';
import { Pressable, StyleSheet } from 'react-native';
import { useTheme, XStack } from 'tamagui';

/** Header icon buttons that open the Notifications and Settings screens. */
export function HeaderActions() {
  return (
    <XStack>
      <HeaderButton
        label="Notifications"
        icon="notifications"
        onPress={() => router.push('/notifications')}
      />
      <HeaderButton label="Settings" icon="settings" onPress={() => router.push('/settings')} />
    </XStack>
  );
}

type HeaderButtonProps = { label: string; icon: AndroidSymbol; onPress: () => void };

function HeaderButton({ label, icon, onPress }: HeaderButtonProps) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.button}>
      <SymbolView name={{ android: icon }} size={24} tintColor={theme.color.val} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
