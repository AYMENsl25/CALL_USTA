import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { RootStackParamList } from '../navigation/types';
import { Screen, Card, PrimaryButton } from '../components/ui';
import { Star, Gear, Bolt } from '../components/Icon';
import { colors } from '../theme';
import { mechanicEarnings, platformFeeRate } from '../data/fixtures';
import { mechanicRepository, setPreviewJobId, OpenPoolJob } from '../data/jobsRepository';
import { describeIssue } from '../data/issues';
import { supabase } from '../lib/supabase';
import { getCurrentCoord } from '../lib/location';
import { haversineMiles } from '../lib/geo';
import { Coord } from '../data/fixtures';
import { useI18n } from '../i18n';

type Props = NativeStackScreenProps<RootStackParamList, 'MechanicDashboard'>;
const POOL_POLL_MS = 4000;
const LOCATION_PING_MS = 20000;

export default function MechanicDashboardScreen({ navigation }: Props) {
  const { t, isRTL } = useI18n();
  const [available, setAvailable] = useState(false);
  const [name, setName] = useState('');
  const [rating, setRating] = useState<number | null>(null);
  const [radiusMi, setRadiusMi] = useState<number | null>(null);
  const [mobileCapable, setMobileCapable] = useState(true);
  const [openPool, setOpenPool] = useState<OpenPoolJob[]>([]);
  const [myCoord, setMyCoord] = useState<Coord | null>(null);

  const grossTotal = mechanicEarnings.reduce((sum, e) => sum + e.total, 0);
  const netTotal = Math.round(grossTotal * (1 - platformFeeRate));
  const thisWeek = mechanicEarnings.slice(0, 3).reduce((sum, e) => sum + e.total, 0);
  const netThisWeek = Math.round(thisWeek * (1 - platformFeeRate));

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) return;
      const [{ data: profile }, { data: mechProfile }] = await Promise.all([
        supabase.from('profiles').select('full_name').eq('id', data.user.id).maybeSingle(),
        supabase
          .from('mechanic_profiles')
          .select('rating_avg, service_radius_mi, mobile_capable, availability')
          .eq('id', data.user.id)
          .maybeSingle(),
      ]);
      setName(profile?.full_name || 'Mechanic');
      setRating(mechProfile?.rating_avg ?? null);
      setRadiusMi(mechProfile?.service_radius_mi ?? null);
      setMobileCapable(mechProfile?.mobile_capable ?? true);
      setAvailable(mechProfile?.availability ?? false);
    })();
  }, []);

  const refreshPool = useCallback(async () => {
    const nearFrom = myCoord && radiusMi != null ? { coord: myCoord, radiusMi } : undefined;
    setOpenPool(await mechanicRepository.listOpenPool(nearFrom));
  }, [myCoord, radiusMi]);

  // Location ping — slower cadence than the pool poll (a GPS fix is far
  // more expensive than a small DB query), only while available. Degrades
  // to the unfiltered pool if permission is denied, rather than showing
  // nothing; a matched driver's Matching/Tracking screens read this same
  // position (migration 0008).
  useEffect(() => {
    if (!available) {
      setMyCoord(null);
      return;
    }
    let stopped = false;
    const ping = async () => {
      const coord = await getCurrentCoord();
      if (stopped || !coord) return;
      setMyCoord(coord);
      mechanicRepository.updateMyLocation(coord).catch(() => undefined);
    };
    ping();
    const id = setInterval(ping, LOCATION_PING_MS);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, [available]);

  // Only worth polling the pool while actually available — an offline
  // mechanic doesn't need live job requests coming in either way.
  useEffect(() => {
    if (!available) {
      setOpenPool([]);
      return;
    }
    let stopped = false;
    const poll = async () => {
      const nearFrom = myCoord && radiusMi != null ? { coord: myCoord, radiusMi } : undefined;
      const pool = await mechanicRepository.listOpenPool(nearFrom);
      if (!stopped) setOpenPool(pool);
    };
    poll();
    const id = setInterval(poll, POOL_POLL_MS);
    return () => {
      stopped = true;
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [available, myCoord, radiusMi]);

  const toggleAvailable = async (value: boolean) => {
    setAvailable(value);
    await mechanicRepository.setAvailability(value);
    if (value) refreshPool();
  };

  const openJob = (jobId: string) => {
    setPreviewJobId(jobId);
    navigation.navigate('MechanicJob');
  };

  return (
    <Screen navigation={navigation}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.header, isRTL && styles.rowReverse]}>
          <View>
            <Text style={styles.name}>{name}</Text>
            <View style={[styles.ratingRow, isRTL && styles.rowReverse]}>
              <Star size={14} filled color={colors.accentDark} />
              <Text style={styles.muted}>{rating != null ? rating.toFixed(1) : '—'}</Text>
            </View>
            {radiusMi != null && (
              <Text style={styles.muted}>
                {t('mechanicDashboard.radiusNote', {
                  radius: radiusMi,
                  mobile: mobileCapable ? t('mechanicDashboard.mobileYes') : t('mechanicDashboard.mobileNo'),
                })}
              </Text>
            )}
          </View>
          <Pressable style={styles.gearBtn} onPress={() => navigation.navigate('Settings', { role: 'mechanic' })} hitSlop={10}>
            <Gear size={18} color={colors.muted} />
          </Pressable>
        </View>

        <Card style={[styles.availCard, isRTL && styles.rowReverse]}>
          <View>
            <Text style={styles.availLabel}>{available ? t('mechanicDashboard.available') : t('mechanicDashboard.offline')}</Text>
            <Text style={styles.muted}>{available ? t('mechanicDashboard.availableSub') : t('mechanicDashboard.offlineSub')}</Text>
          </View>
          <Switch
            value={available}
            onValueChange={toggleAvailable}
            trackColor={{ false: colors.line, true: colors.accent }}
            thumbColor="#fff"
          />
        </Card>

        <View style={[styles.statsRow, isRTL && styles.rowReverse]}>
          <Card style={styles.statCard}>
            <Text style={styles.statValue}>${netTotal}</Text>
            <Text style={styles.muted}>{t('mechanicDashboard.totalEarned')}</Text>
          </Card>
          <Card style={styles.statCard}>
            <Text style={styles.statValue}>${netThisWeek}</Text>
            <Text style={styles.muted}>{t('mechanicDashboard.thisWeek')}</Text>
          </Card>
          <Card style={styles.statCard}>
            <Text style={styles.statValue}>{mechanicEarnings.length}</Text>
            <Text style={styles.muted}>{t('mechanicDashboard.jobsDone')}</Text>
          </Card>
        </View>

        <Text style={styles.sectionTitle}>Open requests</Text>
        {!available ? (
          <Card>
            <Text style={styles.muted}>Go available to see nearby job requests.</Text>
          </Card>
        ) : openPool.length === 0 ? (
          <Card>
            <Text style={styles.muted}>No open requests right now — checking every few seconds.</Text>
          </Card>
        ) : (
          <Card>
            {openPool.map((job, i) => {
              const issue = describeIssue(t, job.category, job.subcategory, job.description ?? '');
              const distanceMi =
                myCoord && job.lat != null && job.lng != null
                  ? Math.round(haversineMiles(myCoord, { latitude: job.lat, longitude: job.lng }))
                  : null;
              // ADR-12/§7.3 — a tow_and_repair job already released to the
              // fallback pool is a sight-unseen remote quote (no travel);
              // one that isn't yet is priority-1 (this mechanic would tow
              // it themselves). Distinct enough from a plain repair job
              // that it's worth flagging before the mechanic taps in.
              const isRemoteEstimate = job.request_type === 'tow_and_repair' && job.released_to_towing_companies;
              const isTowJob = job.request_type === 'tow_only' || (job.request_type === 'tow_and_repair' && !isRemoteEstimate);
              return (
                <Pressable
                  key={job.id}
                  style={[styles.poolRow, i > 0 && styles.poolRowBorder, isRTL && styles.rowReverse]}
                  onPress={() => openJob(job.id)}
                >
                  <Bolt size={18} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.payJob}>{issue.summary}</Text>
                    {isRemoteEstimate && <Text style={styles.mutedSmall}>Remote quote — no travel, truck gets towed to you</Text>}
                    {isTowJob && <Text style={styles.mutedSmall}>Includes a tow</Text>}
                    {job.blocking_traffic && <Text style={styles.mutedSmall}>⚠ Blocking traffic</Text>}
                  </View>
                  {distanceMi != null && !isRemoteEstimate && <Text style={styles.mutedSmall}>{distanceMi} mi</Text>}
                </Pressable>
              );
            })}
          </Card>
        )}

        <Text style={styles.sectionTitle}>{t('mechanicDashboard.recentPayments')}</Text>
        <Card>
          {mechanicEarnings.map((e, i) => (
            <View key={e.id} style={[styles.payRow, i > 0 && styles.payRowBorder, isRTL && styles.rowReverse]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.payJob}>{t(`mechanicDashboard.earningJob.${e.id}`)}</Text>
                <Text style={styles.muted}>{e.date}</Text>
              </View>
              <View style={{ alignItems: isRTL ? 'flex-start' : 'flex-end' }}>
                <Text style={styles.payNet}>+${Math.round(e.total * (1 - platformFeeRate))}</Text>
                <Text style={styles.mutedSmall}>
                  {t('mechanicDashboard.feeLine', { total: e.total, pct: Math.round(platformFeeRate * 100) })}
                </Text>
              </View>
            </View>
          ))}
        </Card>

        <View style={{ flex: 1 }} />
        <PrimaryButton label="Refresh open requests" onPress={refreshPool} />
        <Pressable onPress={() => navigation.navigate('Welcome')}>
          <Text style={styles.logout}>{t('mechanicDashboard.logOut')}</Text>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 40, gap: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  rowReverse: { flexDirection: 'row-reverse' },
  gearBtn: { padding: 6 },
  name: { fontSize: 19, fontWeight: '700', color: colors.ink },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  muted: { color: colors.muted, fontSize: 12 },
  mutedSmall: { color: colors.muted, fontSize: 11 },
  availCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  availLabel: { fontWeight: '700', fontSize: 15, color: colors.ink },
  statsRow: { flexDirection: 'row', gap: 10 },
  statCard: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { fontSize: 18, fontWeight: '700', color: colors.ink },
  sectionTitle: { fontWeight: '700', color: colors.ink, fontSize: 15 },
  poolRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  poolRowBorder: { borderTopWidth: 1, borderColor: colors.panelLine, borderStyle: 'dashed' },
  payRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10 },
  payRowBorder: { borderTopWidth: 1, borderColor: colors.panelLine, borderStyle: 'dashed' },
  payJob: { color: colors.ink, fontWeight: '600', fontSize: 13 },
  payNet: { color: colors.accentDark, fontWeight: '700', fontSize: 14 },
  logout: { textAlign: 'center', fontSize: 12, color: colors.muted, textDecorationLine: 'underline' },
});
