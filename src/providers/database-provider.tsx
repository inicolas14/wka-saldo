import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { YStack } from 'tamagui';

import { openDatabase } from '@/shared/infrastructure/db/client';
import type { Database } from '@/shared/infrastructure/db/database';
import { migrateDatabase } from '@/shared/infrastructure/db/migrate';
import { EmptyState } from '@/shared/ui/empty-state';

type State =
  | { status: 'preparing' }
  | { status: 'ready'; database: Database }
  | { status: 'failed' };

const DatabaseContext = createContext<Database | null>(null);

type DatabaseProviderProps = {
  /** Called with the migrated database before the children first render. */
  onReady?: (database: Database) => void;
  children: ReactNode;
};

/**
 * Opens and migrates the database, then renders its children with access to it.
 * Renders nothing while preparing, and an error screen with a retry when preparing or `onReady`
 * fails.
 */
export function DatabaseProvider({ onReady, children }: DatabaseProviderProps) {
  const [state, setState] = useState<State>({ status: 'preparing' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isLatest = true;
    prepareDatabase(onReady).then(
      (database) => {
        if (isLatest) setState({ status: 'ready', database });
      },
      (error) => {
        console.warn('Preparing the database failed', error);
        if (isLatest) setState({ status: 'failed' });
      },
    );
    return () => {
      isLatest = false;
    };
  }, [attempt, onReady]);

  if (state.status === 'preparing') return null;

  if (state.status === 'failed') {
    const retry = () => {
      setState({ status: 'preparing' });
      setAttempt((previous) => previous + 1);
    };
    return (
      <YStack flex={1} bg="background">
        <EmptyState
          message="Your data couldn't be prepared. Nothing has been deleted."
          action={{ label: 'Retry', onPress: retry }}
        />
      </YStack>
    );
  }

  return <DatabaseContext value={state.database}>{children}</DatabaseContext>;
}

/** The migrated database. Only usable inside `DatabaseProvider`. */
export function useDatabase(): Database {
  const database = useContext(DatabaseContext);
  if (!database) throw new Error('useDatabase needs a DatabaseProvider above it');
  return database;
}

async function prepareDatabase(onReady: DatabaseProviderProps['onReady']) {
  const database = openDatabase();
  await migrateDatabase(database);
  onReady?.(database);
  return database;
}
