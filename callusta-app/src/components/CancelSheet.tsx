import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radii } from '../theme';
import { useI18n } from '../i18n';
import { XClose } from './Icon';
import { PrimaryButton, OutlineButton } from './ui';

export type CancelStage = 'searching' | 'enroute' | 'quoted';

type Props = {
  visible: boolean;
  stage: CancelStage;
  mechanicName?: string;
  onConfirm: (reasonKey: string | null) => void;
  onDismiss: () => void;
};

const reasonKeys = ['reasonChangedMind', 'reasonFoundHelp', 'reasonPriceTooHigh', 'reasonTooLong', 'reasonOther'];

// One real cancellation flow used from every screen that can cancel a
// job (Matching, the edge cases, Tracking, and Quote's decline) instead
// of three different bare "Cancel request" text links with no
// confirmation or reason capture.
export function CancelSheet({ visible, stage, mechanicName, onConfirm, onDismiss }: Props) {
  const { t, isRTL } = useI18n();
  const [reason, setReason] = useState<string | null>(null);

  const note =
    stage === 'enroute'
      ? t('cancelSheet.noteEnroute', { name: mechanicName ?? '' })
      : stage === 'quoted'
      ? t('cancelSheet.noteQuoted', { name: mechanicName ?? '' })
      : t('cancelSheet.noteSearching');

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onDismiss}>
      <Pressable style={styles.backdrop} onPress={onDismiss}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <View style={[styles.header, isRTL && styles.rowReverse]}>
            <Text style={[styles.title, { textAlign: isRTL ? 'right' : 'left' }]}>{t('cancelSheet.title')}</Text>
            <Pressable onPress={onDismiss} hitSlop={10}>
              <XClose size={20} color={colors.muted} />
            </Pressable>
          </View>

          <Text style={[styles.note, { textAlign: isRTL ? 'right' : 'left' }]}>{note}</Text>

          <Text style={[styles.prompt, { textAlign: isRTL ? 'right' : 'left' }]}>{t('cancelSheet.reasonPrompt')}</Text>
          <View style={[styles.reasons, isRTL && styles.rowReverseWrap]}>
            {reasonKeys.map((key) => (
              <Pressable
                key={key}
                style={[styles.chip, reason === key && styles.chipSelected]}
                onPress={() => setReason((r) => (r === key ? null : key))}
              >
                <Text style={[styles.chipText, reason === key && styles.chipTextSelected]}>{t(`cancelSheet.${key}`)}</Text>
              </Pressable>
            ))}
          </View>

          <View style={{ gap: 10, marginTop: 6 }}>
            <PrimaryButton label={t('cancelSheet.confirmBtn')} onPress={() => onConfirm(reason)} />
            <OutlineButton label={t('cancelSheet.keepBtn')} onPress={onDismiss} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.paper, borderTopLeftRadius: radii.xl, borderTopRightRadius: radii.xl,
    padding: 20, gap: 14, borderWidth: 2, borderColor: colors.ink, borderBottomWidth: 0,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowReverse: { flexDirection: 'row-reverse' },
  rowReverseWrap: { flexDirection: 'row-reverse', flexWrap: 'wrap' },
  title: { fontWeight: '700', fontSize: 16, color: colors.ink, flex: 1 },
  note: { color: colors.muted, fontSize: 13 },
  prompt: { color: colors.ink, fontSize: 12, fontWeight: '600' },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 2, borderColor: colors.ink, borderRadius: radii.pill, paddingVertical: 7, paddingHorizontal: 12 },
  chipSelected: { backgroundColor: colors.ink },
  chipText: { fontSize: 12, fontWeight: '600', color: colors.ink },
  chipTextSelected: { color: '#fff' },
});
