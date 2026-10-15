import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { RootStackParamList } from '../navigation/types';
import { Screen } from '../components/ui';
import { Pin, Siren, Camera, Mic, Check, Gear, Clock } from '../components/Icon';
import { colors, radii } from '../theme';
import { driverLocation, currentRequest, RequestMobility, RequestType } from '../data/fixtures';
import { issueCategoryIds, subissueIdsByCategory, IssueCategoryId } from '../data/issues';
import { jobsRepository } from '../data/jobsRepository';
import { useI18n } from '../i18n';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

function AttachButton({
  label, uri, isVideo, onPick,
}: { label: string; uri: string | null; isVideo?: boolean; onPick: () => void }) {
  return (
    <Pressable style={styles.attachBox} onPress={onPick}>
      {uri ? (
        <>
          {isVideo ? (
            <View style={styles.attachThumb}>
              <Check size={16} color={colors.accentDark} strokeWidth={3} />
            </View>
          ) : (
            <Image source={{ uri }} style={styles.attachThumb} />
          )}
          <Text style={styles.attachLabel}>{label}</Text>
        </>
      ) : (
        <>
          <View style={styles.attachThumb}>
            <Camera size={18} />
          </View>
          <Text style={styles.attachLabel}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

export default function HomeScreen({ navigation }: Props) {
  const { t, isRTL } = useI18n();
  // docs/callusta-complete-job-workflow.md §2 — asked before category, since
  // an immobile truck skips diagnosis entirely and goes straight to §7's
  // towing paths. 'moves' is the default so the original one-tap flow is
  // unchanged for the common case.
  const [mobility, setMobility] = useState<RequestMobility>('moves');
  const [requestType, setRequestType] = useState<RequestType>('repair');
  // ADR-12/§2/§7.2 — tow-only asks for this directly; nobody else in the
  // system could know where an undiagnosed, immobile truck should go.
  const [dropoffAddress, setDropoffAddress] = useState('');
  const [selected, setSelected] = useState<IssueCategoryId | null>(null);
  const [subissue, setSubissue] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [description, setDescription] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoMimeType, setPhotoMimeType] = useState<string | undefined>(undefined);
  const [videoUri, setVideoUri] = useState<string | null>(null);
  const [videoMimeType, setVideoMimeType] = useState<string | undefined>(undefined);
  const [blockingTraffic, setBlockingTraffic] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const pickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6 });
    if (!result.canceled && result.assets[0]) {
      setPhotoUri(result.assets[0].uri);
      setPhotoMimeType(result.assets[0].mimeType);
    }
  };

  const pickVideo = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'], quality: 0.6 });
    if (!result.canceled && result.assets[0]) {
      setVideoUri(result.assets[0].uri);
      setVideoMimeType(result.assets[0].mimeType);
    }
  };

  const selectCategory = (c: IssueCategoryId) => {
    setSelected((s) => (s === c ? null : c));
    setSubissue(null);
  };

  const selectMobility = (m: RequestMobility) => {
    setMobility(m);
    // Switching back to "it runs" always resets to a plain repair
    // request — a stale tow_only/tow_and_repair pick from a moment ago
    // shouldn't survive un-toggling immobile.
    setRequestType(m === 'moves' ? 'repair' : 'tow_and_repair');
  };

  const submitRequest = async () => {
    if (submitting) return;
    // Nothing here is forced — categoryId/subissueId stay null if the
    // driver just taps REQUEST HELP with no detail, same as a real
    // breakdown call where the driver often doesn't know the cause.
    // Category/subissue are also irrelevant once immobile (nothing to
    // diagnose before a tow — jobsRepository.requestHelp() nulls them
    // server-side regardless, this just keeps them out of the local draft).
    currentRequest.mobility = mobility;
    currentRequest.requestType = requestType;
    currentRequest.categoryId = mobility === 'moves' ? selected : null;
    currentRequest.subissueId = mobility === 'moves' ? subissue : null;
    currentRequest.description = description.trim();
    currentRequest.hasPhoto = !!photoUri;
    currentRequest.hasVideo = !!videoUri;
    currentRequest.blockingTraffic = blockingTraffic;
    currentRequest.photoUri = photoUri;
    currentRequest.photoMimeType = photoMimeType;
    currentRequest.videoUri = videoUri;
    currentRequest.videoMimeType = videoMimeType;
    currentRequest.dropoffAddress = requestType === 'tow_only' ? dropoffAddress.trim() : '';
    setSubmitting(true);
    try {
      // requestHelp() uploads any attached photo/video to Storage and
      // writes the real paths onto the job row (jobs.photos/videos).
      await jobsRepository.requestHelp();
      navigation.navigate('Matching');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen navigation={navigation}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.brand, isRTL && styles.rowReverse]}>
          <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
            <Pressable style={styles.gearBtn} onPress={() => navigation.navigate('RepairHistory')} hitSlop={10}>
              <Clock size={18} color={colors.muted} />
            </Pressable>
          </View>
          <View style={{ alignItems: 'center' }}>
            <Text style={styles.wordmark}>{t('home.wordmark')}</Text>
            <Text style={styles.tag}>{t('home.tag')}</Text>
          </View>
          <View style={{ flex: 1, alignItems: isRTL ? 'flex-start' : 'flex-end' }}>
            <Pressable style={styles.gearBtn} onPress={() => navigation.navigate('Settings', { role: 'driver' })} hitSlop={10}>
              <Gear size={18} color={colors.muted} />
            </Pressable>
          </View>
        </View>

        <View style={[styles.locbox, isRTL && styles.rowReverse]}>
          <Pin size={18} />
          <View>
            <Text style={styles.locTitle}>{driverLocation}</Text>
            <Text style={styles.locSub}>{t('home.autoDetected')}</Text>
          </View>
        </View>

        <View>
          <Text style={styles.sectionLabel}>{t('home.mobilityQuestion')}</Text>
          <View style={[styles.chips, { marginBottom: 4 }]}>
            <Pressable style={[styles.pill, mobility === 'moves' && styles.pillSelected]} onPress={() => selectMobility('moves')}>
              <Text style={[styles.pillText, mobility === 'moves' && styles.pillTextSelected]}>{t('home.mobilityMoves')}</Text>
            </Pressable>
            <Pressable style={[styles.pill, mobility === 'immobile' && styles.pillSelected]} onPress={() => selectMobility('immobile')}>
              <Text style={[styles.pillText, mobility === 'immobile' && styles.pillTextSelected]}>{t('home.mobilityImmobile')}</Text>
            </Pressable>
          </View>
        </View>

        {mobility === 'immobile' && (
          <View>
            <Text style={styles.subSectionLabel}>{t('home.towChoiceLabel')}</Text>
            <View style={styles.chips}>
              <Pressable
                style={[styles.subPill, requestType === 'tow_only' && styles.subPillSelected]}
                onPress={() => setRequestType('tow_only')}
              >
                <Text style={[styles.subPillText, requestType === 'tow_only' && styles.subPillTextSelected]}>{t('home.towOnlyLabel')}</Text>
              </Pressable>
              <Pressable
                style={[styles.subPill, requestType === 'tow_and_repair' && styles.subPillSelected]}
                onPress={() => setRequestType('tow_and_repair')}
              >
                <Text style={[styles.subPillText, requestType === 'tow_and_repair' && styles.subPillTextSelected]}>{t('home.towAndRepairLabel')}</Text>
              </Pressable>
            </View>
            {requestType === 'tow_only' && (
              <View style={{ marginTop: 10 }}>
                <Text style={styles.subSectionLabel}>Where should it be towed to?</Text>
                <TextInput
                  style={styles.dropoffInput}
                  value={dropoffAddress}
                  onChangeText={setDropoffAddress}
                  placeholder="Shop name or address"
                  placeholderTextColor={colors.line}
                />
              </View>
            )}
          </View>
        )}

        <Pressable
          style={styles.sos}
          onPress={submitRequest}
          disabled={submitting || (mobility === 'immobile' && requestType === 'tow_only' && !dropoffAddress.trim())}
        >
          <Siren />
          <Text style={styles.sosLabel}>{t('home.sosLabel')}</Text>
          <Text style={styles.sosSub}>
            {mobility === 'immobile'
              ? t(requestType === 'tow_only' ? 'home.sosSubTowOnly' : 'home.sosSubTowAndRepair')
              : selected
                ? t('home.sosSubSelected', { category: t(`category.${selected}`) })
                : t('home.sosSubDefault')}
          </Text>
        </Pressable>
        <Text style={styles.centerNote}>{t('home.centerNote')}</Text>

        <View style={[styles.row, isRTL && styles.rowReverse]}>
          <Pressable style={styles.iconBox} onPress={() => setDetailsOpen((o) => !o)}>
            <Camera />
          </Pressable>
          <Pressable style={styles.iconBox}>
            <Mic />
          </Pressable>
        </View>

        {mobility === 'moves' && (
          <>
            <View>
              <Text style={styles.sectionLabel}>{t('home.sectionLabel')}</Text>
              <View style={styles.chips}>
                {issueCategoryIds.map((c) => (
                  <Pressable
                    key={c}
                    style={[styles.pill, selected === c && styles.pillSelected]}
                    onPress={() => selectCategory(c)}
                  >
                    <Text style={[styles.pillText, selected === c && styles.pillTextSelected]}>{t(`category.${c}`)}</Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {selected && (
              <View>
                <Text style={styles.subSectionLabel}>{t('home.subSectionLabel')}</Text>
                <View style={styles.chips}>
                  <Pressable
                    style={[styles.subPill, subissue === null && styles.subPillSelected]}
                    onPress={() => setSubissue(null)}
                  >
                    <Text style={[styles.subPillText, subissue === null && styles.subPillTextSelected]}>{t('issue.notSure')}</Text>
                  </Pressable>
                  {subissueIdsByCategory[selected].map((s) => (
                    <Pressable
                      key={s}
                      style={[styles.subPill, subissue === s && styles.subPillSelected]}
                      onPress={() => setSubissue((cur) => (cur === s ? null : s))}
                    >
                      <Text style={[styles.subPillText, subissue === s && styles.subPillTextSelected]}>{t(`issue.${selected}.${s}`)}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
          </>
        )}

        <Pressable onPress={() => setDetailsOpen((o) => !o)}>
          <Text style={styles.link}>{detailsOpen ? t('home.hideDetailsLink') : t('home.addDetailsLink')}</Text>
        </Pressable>

        {detailsOpen && (
          <View style={styles.detailsCard}>
            <Text style={styles.label}>{t('home.whatHappened')}</Text>
            <TextInput
              style={[styles.textArea, { textAlign: isRTL ? 'right' : 'left' }]}
              value={description}
              onChangeText={setDescription}
              placeholder={t('home.descriptionPlaceholder')}
              placeholderTextColor={colors.line}
              multiline
              numberOfLines={3}
            />

            <View style={[styles.attachRow, isRTL && styles.rowReverse]}>
              <AttachButton label={photoUri ? t('home.photoAttached') : t('home.addPhoto')} uri={photoUri} onPick={pickPhoto} />
              <AttachButton label={videoUri ? t('home.videoAttached') : t('home.addVideo')} uri={videoUri} isVideo onPick={pickVideo} />
            </View>

            <View style={[styles.switchRow, isRTL && styles.rowReverse]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>{t('home.blockingTraffic')}</Text>
                <Text style={styles.mutedTiny}>{t('home.blockingTrafficNote')}</Text>
              </View>
              <Switch
                value={blockingTraffic}
                onValueChange={setBlockingTraffic}
                trackColor={{ false: colors.line, true: colors.accent }}
                thumbColor="#fff"
              />
            </View>
          </View>
        )}

        <Text style={styles.link}>{t('home.scheduleInstead')}</Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 20, paddingBottom: 40, gap: 16 },
  brand: { alignItems: 'center', gap: 2, paddingTop: 24, paddingBottom: 8, flexDirection: 'row' },
  rowReverse: { flexDirection: 'row-reverse' },
  gearBtn: { padding: 6 },
  wordmark: { fontSize: 22, fontWeight: '700', letterSpacing: 1, color: colors.ink },
  tag: { fontSize: 14, color: colors.accentDark },
  locbox: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderWidth: 2, borderColor: colors.line, borderStyle: 'dashed', borderRadius: radii.md, backgroundColor: '#fff' },
  locTitle: { fontWeight: '600', color: colors.ink },
  locSub: { color: colors.muted, fontSize: 12 },
  sos: {
    width: 220, height: 220, borderRadius: 110, backgroundColor: colors.accent,
    borderWidth: 3, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center',
    gap: 8, alignSelf: 'center', marginVertical: 8,
  },
  sosLabel: { color: '#fff', fontWeight: '700', fontSize: 17, letterSpacing: 0.5 },
  sosSub: { color: '#fff', fontSize: 11, textAlign: 'center', paddingHorizontal: 24, opacity: 0.9 },
  centerNote: { textAlign: 'center', fontSize: 12, color: colors.muted },
  row: { flexDirection: 'row', gap: 8, justifyContent: 'center' },
  iconBox: { width: 44, height: 44, borderRadius: 12, borderWidth: 2.5, borderColor: colors.line, borderStyle: 'dashed', backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  sectionLabel: { fontStyle: 'italic', color: colors.muted, fontSize: 14, marginBottom: 8 },
  subSectionLabel: { color: colors.muted, fontSize: 12, marginBottom: 8, marginTop: -6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  pill: { borderWidth: 2, borderColor: colors.ink, borderRadius: radii.pill, paddingVertical: 8, paddingHorizontal: 14 },
  pillSelected: { backgroundColor: colors.ink },
  pillText: { fontSize: 13, fontWeight: '600', color: colors.ink },
  pillTextSelected: { color: '#fff' },
  subPill: { borderWidth: 1.5, borderColor: colors.panelLine, borderRadius: radii.pill, paddingVertical: 6, paddingHorizontal: 12, backgroundColor: colors.panel },
  subPillSelected: { borderColor: colors.accentDark, backgroundColor: colors.accent },
  subPillText: { fontSize: 12, fontWeight: '600', color: colors.ink },
  subPillTextSelected: { color: '#fff' },
  dropoffInput: { height: 46, borderWidth: 2, borderColor: colors.panelLine, borderRadius: radii.md, backgroundColor: '#fff', paddingHorizontal: 14, color: colors.ink, fontSize: 13 },
  link: { textAlign: 'center', fontSize: 12, color: colors.muted, textDecorationLine: 'underline' },
  detailsCard: { gap: 12, padding: 14, borderWidth: 2, borderColor: colors.panelLine, borderRadius: radii.lg, backgroundColor: colors.panel },
  label: { fontSize: 12, color: colors.muted, fontWeight: '600' },
  mutedTiny: { color: colors.muted, fontSize: 11 },
  textArea: { minHeight: 64, borderWidth: 2, borderColor: colors.panelLine, borderRadius: radii.md, backgroundColor: '#fff', padding: 12, color: colors.ink, fontSize: 13, textAlignVertical: 'top' },
  attachRow: { flexDirection: 'row', gap: 10 },
  attachBox: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 56, borderWidth: 2, borderColor: colors.line, borderStyle: 'dashed', borderRadius: radii.md, backgroundColor: '#fff', padding: 10 },
  attachThumb: { width: 36, height: 36, borderRadius: 9, backgroundColor: colors.panel, alignItems: 'center', justifyContent: 'center' },
  attachLabel: { fontSize: 11, color: colors.ink, fontWeight: '600', flex: 1 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 4, borderTopWidth: 1, borderStyle: 'dashed', borderColor: colors.panelLine },
});
