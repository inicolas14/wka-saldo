import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';
import { Button, Text, XStack, YStack } from 'tamagui';

import type { Currency } from '@/shared/domain/currency';
import { formatTransactionDate } from '@/shared/lib/local-date';
import { MoneyText } from '@/shared/ui/money-text';
import { SectionCard } from '@/shared/ui/section-card';

import type { TransferReview } from '../application/review-transfer';
import type { WalletEffect } from '../application/post-to-ledger';
import type { CreateTransfer } from '../domain/transfer.schema';
import { WalletBalance } from './wallet-balance';

type TransferReviewStepProps = {
  input: CreateTransfer;
  review: TransferReview;
  currency: Currency;
  onBack: () => void;
  onSave: () => void;
};

/** What a Transfer will do to each Wallet, with buttons to save it or go back. */
export function TransferReviewStep({
  input,
  review,
  currency,
  onBack,
  onSave,
}: TransferReviewStepProps) {
  const note = input.remarks?.trim();

  return (
    <ScrollView>
      <YStack gap={16} p={16}>
        <Text role="heading" fontSize={22} fontWeight="700" color="color">
          Review Transfer
        </Text>
        <WalletEffectCard side="From" effect={review.from} currency={currency} />
        <WalletEffectCard side="To" effect={review.to} currency={currency} />
        <SectionCard title="Details">
          <Row label="Transfer Fee">
            <MoneyText amount={review.fee} currency={currency} />
          </Row>
          <Row label="Date">
            <Text color="color">{formatTransactionDate(input.transactionDate)}</Text>
          </Row>
          {note ? (
            <Row label="Note">
              <Text shrink={1} color="color">
                {note}
              </Text>
            </Row>
          ) : null}
        </SectionCard>
        <Text fontSize={14} color="color-8">
          A saved Transfer can&apos;t be edited.
        </Text>
        <Button accessible onPress={onSave}>
          Save Transfer
        </Button>
        <Button accessible onPress={onBack}>
          Go back
        </Button>
      </YStack>
    </ScrollView>
  );
}

type WalletEffectCardProps = { side: 'From' | 'To'; effect: WalletEffect; currency: Currency };

function WalletEffectCard({ side, effect, currency }: WalletEffectCardProps) {
  return (
    <SectionCard title={`${side} ${effect.walletName}`}>
      <Row label="Change">
        <MoneyText amount={effect.change} currency={currency} signed />
      </Row>
      <Row label="Afterwards">
        <WalletBalance
          walletType={effect.walletType}
          balance={effect.balance}
          currency={currency}
        />
      </Row>
    </SectionCard>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <XStack items="center" justify="space-between" gap={12}>
      <Text color="color-8">{label}</Text>
      {children}
    </XStack>
  );
}
