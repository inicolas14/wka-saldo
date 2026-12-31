import { Alert } from 'react-native';

/** Asks to confirm deleting what is named, and calls `onDelete` only when confirmed. */
export function confirmDelete(name: string, onDelete: () => void): void {
  Alert.alert(
    `Delete ${name}?`,
    "You can't undo this.",
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: onDelete },
    ],
    { cancelable: true },
  );
}
