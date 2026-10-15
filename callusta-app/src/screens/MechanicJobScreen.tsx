import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useRef, useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { RootStackParamList } from '../navigation/types';
import { Screen, Card, PrimaryButton, OutlineButton } from '../components/ui';
import { Bolt, Pin, Check } from '../components/Icon';
import { colors, radii } from '../theme';
import { towPartner, towFeeDefault, repairDurationMin, quoteTotal } from '../data/fixtures';
import { describeIssue } from '../data/issues';
import { mechanicRepository, getPreviewJobId, getJobMediaUrls, JobRow } from '../data/jobsRepository';
import { haversineMiles, estimateEtaMin } from '../lib/geo';
import { supabase } from '../lib/supabase';
import { useI18n } from '../i18n';

type Props = NativeStackScreenProps<RootStackParamList, 'MechanicJob'>;

// ADR-10 (docs/callusta-pricing-cancellation-dispute-policy.md §2): claiming
// a job now requires disclosing a price range + reasoning in the same
// step — 'range_input' before the claim happens, 'awaiting_range' after,
// waiting on the driver's real accept/decline before assessment unlocks.
// §7.3 (docs/callusta-complete-job-workflow.md) — a towing-capable mechanic
// claiming a tow_and_repair job (priority-1, released_to_towing_companies
// still false) skips range/assessment entirely: claim + firm tow price in
// one step ('tow_quote_form'), then wait for approval exactly like the
// standalone TowingJobScreen does, since a tow price isn't diagnostic
// (§7.2's reasoning). The repair that follows is a real, separate,
// auto-created job (§7.5/migration 0016) — this screen doesn't continue
// into it directly; the mechanic sees it land as a fresh MechanicDashboard
// entry, already pre-assigned to them.
//
// ADR-12/§7.3's priority-2 fallback (migration 0020) — once priority-1 is
// exhausted, released_to_towing_companies flips to true and this SAME
// tow_and_repair job instead opens to a sight-unseen 'range_input' (this
// mechanic never travels — the truck does, once the range is accepted).
// isRemoteEstimate below tells the two tow_and_repair cases apart.
//
// ADR-12/§7.2's tow-only fallback — mirrors priority-1's tow_quote_form
// shape, just against a tow_only job whose towing-company pool gave up
// (released_to_towing_mechanics) instead of a tow_and_repair job.
type Stage =
  | 'loading'
  | 'request'
  | 'range_input'
  | 'awaiting_range'
  | 'awaiting_tow_delivery'
  | 'assessment'
  | 'tow'
  | 'quote'
  | 'tow_quote_form'
  | 'tow_awaiting_approval'
  // ADR-12/§7.4's no-shop handoff (Sep 8, second pass) — "needs shop" but
  // this mechanic has no shop_address of their own: instead of the
  // fixture tow flow above, they write up what they found and release
  // the job to the sight-unseen pool (§7.3's existing machinery).
  | 'handoff_notes'
  | 'handoff_sent';
type RepairLocationChoice = 'mobile' | 'shop';
const RANGE_POLL_MS = 2500;

export default function MechanicJobScreen({ navigation }: Props) {
  const { t, isRTL } = useI18n();
  const [job, setJob] = useState<JobRow | null>(null);
  const [stage, setStage] = useState<Stage>('loading');
  // No itemized parts/labor breakdown in this screen yet (ADR-10's fuller
  // itemization is a follow-up) — one lump price, same shape the previous
  // fixture-backed version of this screen actually collected.
  const [price, setPrice] = useState(String(quoteTotal));
  const [duration, setDuration] = useState(String(repairDurationMin));
  const [repairLocation, setRepairLocation] = useState<RepairLocationChoice | null>(null);
  const [towConfirmed, setTowConfirmed] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [sending, setSending] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [hasVideo, setHasVideo] = useState(false);
  const [rangeMin, setRangeMin] = useState('');
  const [rangeMax, setRangeMax] = useState('');
  const [rangeComment, setRangeComment] = useState('');
  const [towPrice, setTowPrice] = useState('95');
  // ADR-12/§7.3/§7.6 — priority-1's drop-off is THIS mechanic's own shop,
  // known before the job row itself is updated with it (claimAndQuoteTowJob
  // only writes dropoff_* once the claim actually lands) — fetched once so
  // the route/distance can be shown before pricing, same as §7.6 requires.
  const [ownShop, setOwnShop] = useState<{ address: string | null; lat: number | null; lng: number | null } | null>(null);
  const [handoffNotes, setHandoffNotes] = useState('');
  const [sendingHandoff, setSendingHandoff] = useState(false);
  const stageRef = useRef<Stage>('loading');
  stageRef.current = stage;

  useEffect(() => {
    const previewId = getPreviewJobId();
    if (!previewId) {
      setStage('request');
      return;
    }
    mechanicRepository.getPreviewJob(previewId).then(async (j) => {
      setJob(j);
      setStage('request');
      if (j) {
        const { photoUrl: p, videoUrl: v } = await getJobMediaUrls(j);
        setPhotoUrl(p);
        setHasVideo(!!v);
      }
    });
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: mp } = await supabase.from('mechanic_profiles').select('shop_address, shop_lat, shop_lng').eq('id', data.user.id).maybeSingle();
      if (mp) setOwnShop({ address: mp.shop_address, lat: mp.shop_lat, lng: mp.shop_lng });
    });
  }, []);

  const issue = job
    ? describeIssue(t, job.category, job.subcategory, job.description ?? '')
    : { summary: t('issue.notSure'), note: '' };

  // ADR-12/§7.3 — this tow_and_repair job already exhausted priority-1
  // (the towing-capable-mechanic pool) and is open to a sight-unseen
  // range instead. Computed from the job as claimed/previewed, not
  // re-derived per render, since it shouldn't change mid-flow.
  const isRemoteEstimate = job?.request_type === 'tow_and_repair' && job?.released_to_towing_companies === true;
  const isFallbackTow = job?.request_type === 'tow_only' && job?.released_to_towing_mechanics === true;

  const sendRange = async () => {
    const previewId = getPreviewJobId();
    const min = Number(rangeMin);
    const max = Number(rangeMax);
    if (!previewId || claiming || !min || !max || max < min || !rangeComment.trim()) return;
    setClaiming(true);
    const claimed = isRemoteEstimate
      ? await mechanicRepository.claimRemoteEstimate(previewId, { min, max, comment: rangeComment.trim() })
      : await mechanicRepository.claimJob(previewId, { min, max, comment: rangeComment.trim() });
    setClaiming(false);
    if (!claimed) {
      Alert.alert('Already taken', 'Another mechanic claimed this job first.');
      navigation.navigate('MechanicDashboard');
      return;
    }
    setStage('awaiting_range');
  };

  // Polls until the driver accepts/declines the disclosed range — no
  // Realtime subscription (same reasoning as the driver-side screens:
  // no confirmed `supabase_realtime` publication, polling needs no new infra).
  // ADR-12 — a remote-estimate range doesn't lead to this mechanic
  // traveling: once accepted, the driver's own acceptRange() auto-dispatches
  // a tow to bring the truck here instead (migration 0020), so this screen
  // waits out that delivery ('awaiting_tow_delivery') rather than calling
  // advanceToEnRoute() and jumping straight to on-site assessment.
  useEffect(() => {
    if (stage !== 'awaiting_range' && stage !== 'awaiting_tow_delivery') return;
    let stopped = false;
    const poll = async () => {
      const j = await mechanicRepository.getJob();
      if (stopped) return;
      if (stageRef.current === 'awaiting_range' && j?.status === 'range_accepted') {
        if (isRemoteEstimate) {
          setStage('awaiting_tow_delivery');
          return;
        }
        await mechanicRepository.advanceToEnRoute();
        if (!stopped) setStage('assessment');
      } else if (stageRef.current === 'awaiting_range' && j?.status === 'awaiting_tow_for_repair') {
        // Rare race: the driver's acceptRange() already dispatched the tow
        // between this poll tick and the last one.
        setStage('awaiting_tow_delivery');
      } else if (stageRef.current === 'awaiting_tow_delivery' && j?.status === 'on_site_assessment') {
        setStage('assessment');
      } else if (j?.status === 'cancelled') {
        Alert.alert('Range declined', 'The driver declined the price range — no charge either way.');
        navigation.navigate('MechanicDashboard');
      }
    };
    poll();
    const id = setInterval(poll, RANGE_POLL_MS);
    return () => {
      stopped = true;
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const sendTowQuote = async () => {
    const previewId = getPreviewJobId();
    const amount = Number(towPrice);
    if (!previewId || claiming || !amount) return;
    setClaiming(true);
    const claimed = isFallbackTow
      ? await mechanicRepository.claimAndQuoteFallbackTow(previewId, [{ key: 'tow', amount }], amount)
      : await mechanicRepository.claimAndQuoteTowJob(previewId, [{ key: 'tow', amount }], amount);
    setClaiming(false);
    if (!claimed) {
      Alert.alert('Already taken', 'Another mechanic claimed this job first.');
      navigation.navigate('MechanicDashboard');
      return;
    }
    setStage('tow_awaiting_approval');
  };

  // Same polling pattern as 'awaiting_range' above — waits for either the
  // independent driver's own accept (job.status -> 'accepted') or a fleet
  // manager's decision, whichever gate applies (§13).
  useEffect(() => {
    if (stage !== 'tow_awaiting_approval') return;
    let stopped = false;
    const poll = async () => {
      const j = await mechanicRepository.getJob();
      if (stopped || stageRef.current !== 'tow_awaiting_approval') return;
      if (j?.status === 'accepted') {
        navigation.navigate('MechanicTracking');
      } else if (j?.status === 'cancelled') {
        Alert.alert('Declined', j.fleet_decision_reason || j.cancel_reason || 'This tow price was declined.');
        navigation.navigate('MechanicDashboard');
      }
    };
    poll();
    const id = setInterval(poll, RANGE_POLL_MS);
    return () => {
      stopped = true;
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const chooseLocation = async (loc: RepairLocationChoice) => {
    setRepairLocation(loc);
    if (loc === 'shop') {
      // ADR-12/§7.4 — a mechanic with their own shop still goes through
      // the old fixture flow below (§7.4's own flagged, separate open
      // item); one with no shop of their own releases to the network
      // instead, carrying their real findings forward.
      if (ownShop?.address) {
        setPrice(String(quoteTotal + towFeeDefault));
        await mechanicRepository.setRepairLocation('shop');
        setStage('tow');
      } else {
        // release_to_shop_handoff (migration 0022) requires status =
        // 'on_site_assessment' — normally a side effect of
        // setRepairLocation(), which this branch deliberately skips.
        await mechanicRepository.beginOnSiteAssessment();
        setStage('handoff_notes');
      }
    } else {
      await mechanicRepository.setRepairLocation('mobile');
      setStage('quote');
    }
  };

  const sendHandoff = async () => {
    if (sendingHandoff || !handoffNotes.trim()) return;
    setSendingHandoff(true);
    try {
      await mechanicRepository.releaseToShopHandoff(handoffNotes.trim());
      setStage('handoff_sent');
    } finally {
      setSendingHandoff(false);
    }
  };

  const confirmTow = async () => {
    setTowConfirmed(true);
    await mechanicRepository.setRepairLocation('shop', { partner: towPartner, fee: towFeeDefault });
    setStage('quote');
  };

  const sendQuote = async () => {
    const amount = Number(price);
    if (!amount || sending) return;
    setSending(true);
    try {
      await mechanicRepository.submitQuote([{ key: 'labor', amount }], amount);
      navigation.navigate('MechanicTracking');
    } finally {
      setSending(false);
    }
  };

  if (stage === 'loading') {
    return (
      <Screen navigation={navigation}>
        <View style={styles.center} />
      </Screen>
    );
  }

  return (
    <Screen navigation={navigation}>
      <View style={[styles.topbar, isRTL && styles.rowReverse]}>
        <Text style={styles.title}>{t('mechanicJob.newRequest')}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Card>
          <View style={[styles.row, isRTL && styles.rowReverse]}>
            <Bolt size={20} />
            <Text style={styles.issueTitle}>{issue.summary}</Text>
          </View>
          {job?.blocking_traffic && (
            <View style={[styles.row, isRTL && styles.rowReverse, { marginTop: 10 }]}>
              <Pin size={18} />
              <Text style={styles.muted}>⚠ Driver reports blocking traffic</Text>
            </View>
          )}
          {(photoUrl || hasVideo) && (
            <View style={[styles.row, isRTL && styles.rowReverse, { marginTop: 10 }]}>
              {photoUrl && <Image source={{ uri: photoUrl }} style={styles.thumb} />}
              {hasVideo && (
                <View style={[styles.thumb, styles.thumbPlaceholder]}>
                  <Check size={20} color={colors.accentDark} strokeWidth={3} />
                  <Text style={styles.mutedTiny}>Video attached</Text>
                </View>
              )}
            </View>
          )}
          {issue.note && <Text style={styles.quoteNote}>&ldquo;{issue.note}&rdquo;</Text>}
        </Card>

        {stage === 'request' && (
          <View style={[styles.actionsRow, isRTL && styles.rowReverse]}>
            <View style={{ flex: 1 }}>
              <OutlineButton label={t('mechanicJob.decline')} onPress={() => navigation.navigate('MechanicDashboard')} />
            </View>
            <View style={{ flex: 1 }}>
              <PrimaryButton
                label={t('mechanicJob.accept')}
                onPress={() =>
                  setStage(
                    (job?.request_type === 'tow_and_repair' && !isRemoteEstimate) || isFallbackTow
                      ? 'tow_quote_form'
                      : 'range_input'
                  )
                }
              />
            </View>
          </View>
        )}

        {stage === 'tow_quote_form' && (
          <View style={styles.stageCard}>
            {(() => {
              // ADR-12/§7.6 — priority-1's drop-off is this mechanic's own
              // shop (ownShop, fetched on mount); the tow-only fallback's
              // is already on the job row (set at creation or by
              // create_tow_for_remote_estimate).
              const dropoffAddr = isFallbackTow ? job?.dropoff_address : ownShop?.address;
              const dropoffLat = isFallbackTow ? job?.dropoff_lat : ownShop?.lat;
              const dropoffLng = isFallbackTow ? job?.dropoff_lng : ownShop?.lng;
              const canEstimate = job?.lat != null && job?.lng != null && dropoffLat != null && dropoffLng != null;
              const miles = canEstimate ? haversineMiles({ latitude: job!.lat!, longitude: job!.lng! }, { latitude: dropoffLat!, longitude: dropoffLng! }) : null;
              return (
                <View style={{ gap: 2, marginBottom: 4 }}>
                  <Text style={styles.formTitle}>Route</Text>
                  <Text style={styles.muted}>Drop-off: {dropoffAddr || 'Not on file'}</Text>
                  <Text style={styles.mutedSmallBold}>
                    {miles != null ? `~${Math.round(miles)} mi · ~${estimateEtaMin(miles)} min drive` : 'No distance estimate available — address only.'}
                  </Text>
                </View>
              );
            })()}
            <Text style={styles.formTitle}>{t('mechanicJob.towPriceFormTitle')}</Text>
            <Text style={styles.muted}>{t('mechanicJob.towPriceFormNote')}</Text>
            <View style={styles.field}>
              <Text style={styles.fieldPrefix}>$</Text>
              <TextInput
                style={styles.fieldInput}
                value={towPrice}
                onChangeText={setTowPrice}
                keyboardType="number-pad"
                placeholder="95"
                placeholderTextColor={colors.line}
              />
            </View>
            <PrimaryButton
              label={claiming ? '…' : t('mechanicJob.sendTowPrice')}
              onPress={sendTowQuote}
              disabled={claiming || !towPrice}
            />
          </View>
        )}

        {stage === 'tow_awaiting_approval' && (
          <View style={styles.stageCard}>
            <Text style={styles.formTitle}>{t('mechanicJob.towAwaitingTitle')}</Text>
            <Text style={styles.muted}>{t('mechanicJob.towAwaitingNote', { amount: towPrice })}</Text>
          </View>
        )}

        {stage === 'range_input' && (
          <View style={styles.stageCard}>
            <Text style={styles.formTitle}>{isRemoteEstimate ? 'Give a sight-unseen price range' : 'Give a price range'}</Text>
            <Text style={styles.muted}>
              {isRemoteEstimate
                ? job?.handoff_notes
                  ? "Another mechanic already visited this truck in person and couldn't complete it on-site — see their findings below. Once the driver accepts, it gets towed to your shop for a real look before anything is firm; nothing about this range is final."
                  : "Based only on the photos/video/description above — you haven't seen the truck. Once the driver accepts, it gets towed to your shop for a real look before anything is firm; nothing about this range is final."
                : "Based on the reported issue only — not a platform estimate. The driver must accept this range before you're cleared to travel; the on-site exact price (later) is firm, no negotiation."}
            </Text>
            {isRemoteEstimate && job?.handoff_notes && (
              <View style={styles.handoffNotesBox}>
                <Text style={styles.handoffNotesLabel}>On-site mechanic's findings</Text>
                <Text style={styles.muted}>{job.handoff_notes}</Text>
              </View>
            )}
            <View style={[styles.fieldsRow, isRTL && styles.rowReverse]}>
              <View style={styles.field}>
                <Text style={styles.fieldPrefix}>$</Text>
                <TextInput style={styles.fieldInput} value={rangeMin} onChangeText={setRangeMin} keyboardType="number-pad" placeholder="150" placeholderTextColor={colors.line} />
              </View>
              <View style={styles.field}>
                <Text style={styles.fieldPrefix}>$</Text>
                <TextInput style={styles.fieldInput} value={rangeMax} onChangeText={setRangeMax} keyboardType="number-pad" placeholder="300" placeholderTextColor={colors.line} />
              </View>
            </View>
            <TextInput
              style={styles.commentInput}
              value={rangeComment}
              onChangeText={setRangeComment}
              placeholder="Why the range — e.g. could be just a fuse, could be the harness"
              placeholderTextColor={colors.line}
              multiline
              numberOfLines={3}
            />
            <PrimaryButton
              label={claiming ? '…' : 'Send range & claim job'}
              onPress={sendRange}
              disabled={claiming || !rangeMin || !rangeMax || !rangeComment.trim()}
            />
          </View>
        )}

        {stage === 'awaiting_range' && (
          <View style={styles.stageCard}>
            <Text style={styles.formTitle}>Waiting for the driver</Text>
            <Text style={styles.muted}>
              {isRemoteEstimate
                ? `$${rangeMin}–$${rangeMax} sent. The truck gets towed to your shop once the driver accepts.`
                : `$${rangeMin}–$${rangeMax} sent. You'll be cleared to travel once the driver accepts.`}
            </Text>
          </View>
        )}

        {stage === 'awaiting_tow_delivery' && (
          <View style={styles.stageCard}>
            <Text style={styles.formTitle}>Truck is on its way to you</Text>
            <Text style={styles.muted}>
              A tow is delivering the truck to your shop{job?.dropoff_address ? ` (${job.dropoff_address})` : ''}.
              You'll pick up the on-site assessment automatically once it arrives — nothing to do here in the
              meantime.
            </Text>
          </View>
        )}

        {stage === 'assessment' && (
          <View style={styles.stageCard}>
            <Text style={styles.formTitle}>{t('mechanicJob.assessmentTitle')}</Text>
            <View style={[styles.row, isRTL && styles.rowReverse]}>
              <Check size={16} color={colors.accentDark} strokeWidth={3} />
              <Text style={styles.muted}>{t('mechanicJob.visualDone')}</Text>
            </View>
            <View style={[styles.row, isRTL && styles.rowReverse]}>
              <Check size={16} color={colors.accentDark} strokeWidth={3} />
              <Text style={styles.muted}>{t('mechanicJob.diagnosticDone')}</Text>
            </View>
            <Text style={[styles.muted, { marginTop: 4 }]}>{t('mechanicJob.canFixHere')}</Text>
            <View style={[styles.actionsRow, isRTL && styles.rowReverse]}>
              <View style={{ flex: 1 }}>
                <OutlineButton label={t('mechanicJob.needsShop')} onPress={() => chooseLocation('shop')} />
              </View>
              <View style={{ flex: 1 }}>
                <PrimaryButton label={t('mechanicJob.fixHere')} onPress={() => chooseLocation('mobile')} />
              </View>
            </View>
          </View>
        )}

        {stage === 'tow' && (
          <View style={styles.stageCard}>
            <Text style={styles.formTitle}>{t('mechanicJob.arrangeTow')}</Text>
            <View style={[styles.fieldsRow, isRTL && styles.rowReverse]}>
              <View style={[styles.field, { flex: 2 }]}>
                <Text style={styles.fieldValue}>{towPartner}</Text>
              </View>
              <View style={styles.field}>
                <Text style={styles.fieldPrefix}>$</Text>
                <Text style={styles.fieldValue}>{towFeeDefault}</Text>
              </View>
            </View>
            <Text style={styles.muted}>{t('mechanicJob.towFeeNote')}</Text>
            <PrimaryButton label={t('mechanicJob.confirmTow')} onPress={confirmTow} />
          </View>
        )}

        {stage === 'handoff_notes' && (
          <View style={styles.stageCard}>
            <Text style={styles.formTitle}>No shop of your own — release to the network</Text>
            <Text style={styles.muted}>
              This truck needs a shop. Write up what you found — a shop-based mechanic will use it to give a real
              range, and the truck gets towed to them. You'll be paid a travel fee plus a small diagnostic cut for
              this, added to the driver's bill — you won't do the repair yourself.
            </Text>
            <TextInput
              style={styles.commentInput}
              value={handoffNotes}
              onChangeText={setHandoffNotes}
              placeholder="What you found — the actual fault, not just the driver's original description"
              placeholderTextColor={colors.line}
              multiline
              numberOfLines={4}
            />
            <PrimaryButton
              label={sendingHandoff ? '…' : 'Release to the network'}
              onPress={sendHandoff}
              disabled={sendingHandoff || !handoffNotes.trim()}
            />
          </View>
        )}

        {stage === 'handoff_sent' && (
          <View style={styles.stageCard}>
            <Text style={styles.formTitle}>Released</Text>
            <Text style={styles.muted}>
              A shop-based mechanic will pick this up from here. You'll be paid your travel fee and diagnostic cut
              once the job completes.
            </Text>
            <PrimaryButton label="Back to dashboard" onPress={() => navigation.replace('MechanicDashboard')} />
          </View>
        )}

        {stage === 'quote' && (
          <View style={styles.quoteForm}>
            <Text style={styles.formTitle}>
              {repairLocation === 'shop' ? t('mechanicJob.shopQuoteTitle') : t('mechanicJob.mobileQuoteTitle')}
            </Text>
            {repairLocation === 'shop' && towConfirmed && (
              <Text style={styles.muted}>{t('mechanicJob.towIncludedNote', { fee: towFeeDefault, partner: towPartner })}</Text>
            )}
            <View style={[styles.fieldsRow, isRTL && styles.rowReverse]}>
              <View style={styles.field}>
                <Text style={styles.fieldPrefix}>$</Text>
                <Text style={styles.fieldValue}>{price}</Text>
              </View>
              <View style={[styles.field, { width: 110, justifyContent: 'center' }]}>
                <Text style={styles.fieldValue}>~{duration} min</Text>
              </View>
            </View>
            <PrimaryButton label={sending ? '…' : t('mechanicJob.sendQuote')} onPress={sendQuote} disabled={sending} />
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1 },
  topbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
  rowReverse: { flexDirection: 'row-reverse' },
  title: { fontSize: 17, fontWeight: '700', color: colors.ink },
  scroll: { paddingHorizontal: 20, paddingBottom: 40, gap: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  issueTitle: { fontWeight: '700', color: colors.ink },
  muted: { color: colors.muted, fontSize: 13 },
  mutedSmallBold: { color: colors.ink, fontSize: 12, fontWeight: '700' },
  handoffNotesBox: { gap: 4, padding: 10, borderRadius: radii.md, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.panelLine },
  handoffNotesLabel: { fontSize: 11, fontWeight: '700', color: colors.ink },
  quoteNote: { fontStyle: 'italic', color: colors.muted, marginTop: 10 },
  thumb: { width: 60, height: 60, borderRadius: 10, borderWidth: 2, borderColor: colors.line, borderStyle: 'dashed', backgroundColor: '#fff' },
  thumbPlaceholder: { alignItems: 'center', justifyContent: 'center', gap: 2 },
  mutedTiny: { color: colors.muted, fontSize: 9, textAlign: 'center' },
  actionsRow: { flexDirection: 'row', gap: 10 },
  stageCard: { borderTopWidth: 2, borderColor: colors.panelLine, paddingTop: 16, gap: 10 },
  quoteForm: { borderTopWidth: 2, borderColor: colors.panelLine, paddingTop: 16, gap: 12 },
  formTitle: { fontWeight: '700', color: colors.ink },
  fieldsRow: { flexDirection: 'row', gap: 10 },
  field: { flex: 1, height: 52, borderWidth: 2, borderColor: colors.panelLine, borderRadius: radii.md, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 4 },
  fieldPrefix: { color: colors.muted },
  fieldValue: { color: colors.ink, fontWeight: '600' },
  fieldInput: { flex: 1, color: colors.ink, fontWeight: '600', fontSize: 15 },
  commentInput: { minHeight: 60, borderWidth: 2, borderColor: colors.panelLine, borderRadius: radii.md, backgroundColor: '#fff', padding: 12, color: colors.ink, fontSize: 13, textAlignVertical: 'top' },
});
