import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { RootStackParamList } from '../navigation/types';
import { Screen, TopBar, PrimaryButton, Muted } from '../components/ui';
import { IdCard, Check } from '../components/Icon';
import { colors, radii } from '../theme';
import { serviceCategories, driverAccount, EmploymentType, serviceRadiusOptions, mechanicAccount } from '../data/fixtures';
import { useI18n } from '../i18n';
import { supabase } from '../lib/supabase';
import { getCurrentCoord } from '../lib/location';
import { setPendingInviteToken, redeemPendingInviteIfAny } from '../lib/fleetInvite';

type Props = NativeStackScreenProps<RootStackParamList, 'Auth'>;
type Mode = 'login' | 'signup';

function DocUpload({ label, uri, uploadedText, tapToReplace, tapToUpload, onPick }: {
  label: string; uri: string | null; uploadedText: string; tapToReplace: string; tapToUpload: string; onPick: () => void;
}) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.label}>{label}</Text>
      <Pressable style={styles.uploadBox} onPress={onPick}>
        {uri ? (
          <>
            <Image source={{ uri }} style={styles.uploadThumb} />
            <View style={{ flex: 1 }}>
              <View style={styles.uploadedRow}>
                <Check size={14} color={colors.accentDark} strokeWidth={3} />
                <Text style={styles.uploadedText}>{uploadedText}</Text>
              </View>
              <Text style={styles.mutedTiny}>{tapToReplace}</Text>
            </View>
          </>
        ) : (
          <>
            <View style={styles.uploadIcon}>
              <IdCard size={20} color={colors.muted} />
            </View>
            <Text style={styles.mutedTiny}>{tapToUpload}</Text>
          </>
        )}
      </Pressable>
    </View>
  );
}

export default function AuthScreen({ navigation, route }: Props) {
  const { role, inviteToken } = route.params;
  const { t, isRTL } = useI18n();
  const [mode, setMode] = useState<Mode>(inviteToken ? 'signup' : 'login');

  // Defensive — App.tsx's deep-link handler already persists the token
  // before navigating here, but this covers any other path that lands on
  // this screen with an inviteToken param (e.g. manual testing).
  useEffect(() => {
    if (inviteToken) setPendingInviteToken(inviteToken);
  }, [inviteToken]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [docUri, setDocUri] = useState<string | null>(null);
  const [years, setYears] = useState('');
  const [services, setServices] = useState<string[]>([]);
  const [radius, setRadius] = useState(mechanicAccount.serviceRadiusMi);
  const [mobileCapable, setMobileCapable] = useState(mechanicAccount.mobileCapable);
  const [offersTowing, setOffersTowing] = useState(false);
  // §1/§7 towing-company signup fields — deliberately small (free-text
  // pricing basis, a fixed short vehicle-type list) since there's no real
  // towing-company partner onboarded yet to design a fuller form against.
  const [towVehicleTypes, setTowVehicleTypes] = useState<string[]>([]);
  const [fleetSize, setFleetSize] = useState('');
  const [pricingBasis, setPricingBasis] = useState('');
  const [employmentType, setEmploymentType] = useState<EmploymentType>('owner-operator');
  const [fleetName, setFleetName] = useState('');
  const [fleetDot, setFleetDot] = useState('');
  // ADR-12/§1 (Sep 8) — `vehicles` has existed since the original schema
  // (0002) with exactly these columns; nothing ever wrote to it before now.
  const [truckMake, setTruckMake] = useState('');
  const [truckModel, setTruckModel] = useState('');
  const [truckYear, setTruckYear] = useState('');
  const [truckPlate, setTruckPlate] = useState('');
  // ADR-12/§1/§7.3/§7.6 — the tow drop-off for a towing-capable or
  // shop-based mechanic. Free-text for display (a towing company/driver
  // needs to actually read and act on it); shopLat/shopLng come from the
  // device's own GPS at signup time (no geocoding service wired — typing
  // an address can't produce real coordinates), so this only works if the
  // mechanic is physically at their shop when they tap "Use my location."
  const [shopAddress, setShopAddress] = useState('');
  const [shopCoord, setShopCoord] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locatingShop, setLocatingShop] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [awaitingConfirm, setAwaitingConfirm] = useState(false);

  const roleLabel =
    role === 'driver' ? t('welcome.driverTitle') : role === 'mechanic' ? t('welcome.mechanicTitle') : t('welcome.towingTitle');
  const dashboardRoute = role === 'driver' ? 'Home' : role === 'mechanic' ? 'MechanicDashboard' : 'TowingCompanyDashboard';

  const pickDoc = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6 });
    if (!result.canceled && result.assets[0]) setDocUri(result.assets[0].uri);
  };

  const toggleService = (s: string) => {
    setServices((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
  };

  const toggleVehicleType = (v: string) => {
    setTowVehicleTypes((prev) => (prev.includes(v) ? prev.filter((x) => x !== v) : [...prev, v]));
  };

  const useCurrentLocationAsShop = async () => {
    setLocatingShop(true);
    try {
      const coord = await getCurrentCoord();
      if (coord) setShopCoord(coord);
    } finally {
      setLocatingShop(false);
    }
  };

  const goToDashboard = () => {
    navigation.reset({
      index: 0,
      routes: [{ name: dashboardRoute }],
    });
  };

  // Fills in the local fixture-backed account objects other screens
  // (MechanicDashboard, Settings, etc.) still read from directly — not the
  // real data source anymore (that's `profiles`/`mechanic_profiles` in
  // Supabase now), but keeping these in sync avoids a second rewrite of
  // every screen that reads them until SupabaseJobsRepository replaces
  // fixtures.ts wholesale (ADR-4, tracked in docs/technical-status-and-next-steps.md).
  const syncLocalAccountFixtures = () => {
    if (role === 'driver') {
      driverAccount.employmentType = employmentType;
      driverAccount.fleetName = employmentType === 'company-driver' ? fleetName : '';
      driverAccount.fleetDot = employmentType === 'company-driver' ? fleetDot : '';
    } else if (role === 'mechanic') {
      mechanicAccount.serviceRadiusMi = radius;
      mechanicAccount.mobileCapable = mobileCapable;
    }
    // towing_company has no equivalent local fixture yet — nothing in
    // callusta-app reads a "towingCompanyAccount" the way MechanicDashboard
    // reads mechanicAccount, so there's nothing to sync.
  };

  const submitLogin = async () => {
    const { data, error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (signInError || !data.user) {
      if (signInError) console.error('[Auth] signIn failed:', signInError.message);
      setError(t('auth.genericError'));
      return;
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', data.user.id)
      .single();

    // The role picked on Welcome is a UI convenience, not the source of
    // truth — profiles.role is. A mismatch (e.g. a mechanic account
    // tapping "Log In · Driver") is rejected rather than silently routed
    // to the wrong dashboard.
    if (!profile || (profile.role !== 'driver' && profile.role !== 'mechanic' && profile.role !== 'towing_company')) {
      await supabase.auth.signOut();
      setError(t('auth.roleMismatch'));
      return;
    }
    if (profile.role !== role) {
      await supabase.auth.signOut();
      setError(t('auth.roleMismatch'));
      return;
    }

    // No-ops if there's no pending invite (the common case) — handles both
    // the direct-login path and a driver returning here to log in after
    // confirming their email from the join-fleet signup below.
    await redeemPendingInviteIfAny();

    navigation.reset({
      index: 0,
      routes: [{ name: dashboardRoute }],
    });
  };

  const submitSignup = async () => {
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        // handle_new_user() (0003_auth_hardening.sql, extended by
        // 0014_signup_allows_towing_company.sql) reads this to set the
        // profile's role — allowlisted to driver/mechanic/towing_company
        // only, so there's no privilege-escalation path through this
        // metadata (fleet_manager/support_agent/admin stay unreachable here).
        data: { role, full_name: name.trim() },
      },
    });
    if (signUpError || !data.user) {
      if (signUpError) console.error('[Auth] signUp failed:', signUpError.message);
      setError(t('auth.genericError'));
      return;
    }

    // Default Supabase Auth setting requires email confirmation before a
    // session exists — data.session is null in that case. Real, not a bug:
    // an unconfirmed/typo'd email shouldn't get a live account. The profile
    // completion below needs write access (RLS: owner-updates-own), which
    // needs a session, so it has to wait for confirmation too.
    if (!data.session) {
      setAwaitingConfirm(true);
      setMode('login');
      return;
    }

    await completeProfile(data.user.id);
    syncLocalAccountFixtures();
    // No-ops if inviteToken was never set (the common case).
    await redeemPendingInviteIfAny();
    goToDashboard();
  };

  const completeProfile = async (userId: string) => {
    if (role === 'driver') {
      // A real fleet_id link (from redeemPendingInviteIfAny, called after
      // this) supersedes a self-declared one — don't also write a
      // declared_fleet_name/mc_dot that'd just be redundant/stale text.
      await supabase
        .from('profiles')
        .update({
          employment_type: inviteToken ? 'company-driver' : employmentType,
          declared_fleet_name: !inviteToken && employmentType === 'company-driver' ? fleetName.trim() : null,
          declared_fleet_mc_dot: !inviteToken && employmentType === 'company-driver' ? fleetDot.trim() : null,
        })
        .eq('id', userId);
      // ADR-12/§1/§7.6 — real, not a fixture: a towing company needs to
      // actually know what it's picking up. Only insert if the driver
      // filled in at least the make (a blank row would be pure noise).
      if (truckMake.trim()) {
        await supabase.from('vehicles').insert({
          driver_id: userId,
          make: truckMake.trim(),
          model: truckModel.trim() || null,
          year: truckYear ? Number(truckYear) : null,
          plate: truckPlate.trim() || null,
        });
      }
    } else if (role === 'mechanic') {
      await supabase.from('mechanic_profiles').insert({
        id: userId,
        services: services.map((s) => s.toLowerCase()),
        service_radius_mi: radius,
        mobile_capable: mobileCapable,
        years_experience: years ? Number(years) : null,
        // §1/§7.3 — a mechanic who also offers towing is eligible for
        // tow_and_repair jobs, priority-ranked ahead of the towing-company
        // pool for that request type.
        offers_towing: offersTowing,
        // ADR-12/§7.3/§7.6 — the real tow destination once this mechanic
        // is assigned to a tow_and_repair job. shop_lat/shop_lng are only
        // set if the "use my location" tap actually got a GPS fix (device
        // location permission granted); shop_address alone still displays
        // fine to a towing company even without them, just with no real
        // distance/time estimate to go with it.
        shop_address: shopAddress.trim() || null,
        shop_lat: shopCoord?.latitude ?? null,
        shop_lng: shopCoord?.longitude ?? null,
      });
    } else {
      await supabase.from('towing_company_profiles').insert({
        id: userId,
        service_area_mi: radius,
        vehicle_types: towVehicleTypes.map((v) => v.toLowerCase()),
        fleet_size: fleetSize ? Number(fleetSize) : null,
        pricing_basis: pricingBasis.trim() || null,
      });
    }
    // Document upload (license / certification) still only lives as a
    // local device URI (docUri) — wiring it to Supabase Storage +
    // verification_reviews is still open, see
    // docs/technical-status-and-next-steps.md Step 1.
  };

  const submit = async () => {
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        await submitLogin();
      } else {
        await submitSignup();
      }
    } finally {
      setLoading(false);
    }
  };

  const textAlign = isRTL ? ('right' as const) : ('left' as const);

  return (
    <Screen navigation={navigation}>
      <TopBar title={`${mode === 'login' ? t('auth.titleLogin') : t('auth.titleSignup')} · ${roleLabel}`} onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={[styles.tabs, isRTL && styles.rowReverse]}>
            <Pressable style={[styles.tab, mode === 'login' && styles.tabActive]} onPress={() => setMode('login')}>
              <Text style={[styles.tabText, mode === 'login' && styles.tabTextActive]}>{t('auth.loginTab')}</Text>
            </Pressable>
            <Pressable style={[styles.tab, mode === 'signup' && styles.tabActive]} onPress={() => setMode('signup')}>
              <Text style={[styles.tabText, mode === 'signup' && styles.tabTextActive]}>{t('auth.signupTab')}</Text>
            </Pressable>
          </View>

          {mode === 'signup' && (
            <View style={styles.fieldWrap}>
              <Text style={[styles.label, { textAlign }]}>{t('auth.fullName')}</Text>
              <TextInput style={[styles.input, { textAlign }]} value={name} onChangeText={setName} placeholder={t('auth.fullNamePlaceholder')} placeholderTextColor={colors.line} />
            </View>
          )}

          <View style={styles.fieldWrap}>
            <Text style={[styles.label, { textAlign }]}>{t('auth.email')}</Text>
            <TextInput
              style={[styles.input, { textAlign }]}
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor={colors.line}
              autoCapitalize="none"
              keyboardType="email-address"
            />
          </View>

          <View style={styles.fieldWrap}>
            <Text style={[styles.label, { textAlign }]}>{t('auth.password')}</Text>
            <TextInput
              style={[styles.input, { textAlign }]}
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              placeholderTextColor={colors.line}
              secureTextEntry
            />
            {mode === 'login' && (
              <Pressable onPress={() => navigation.navigate('ForgotPassword', { role })}>
                <Text style={[styles.forgotLink, { textAlign: isRTL ? 'left' : 'right' }]}>
                  {t('auth.forgotPasswordLink')}
                </Text>
              </Pressable>
            )}
          </View>

          {awaitingConfirm && (
            <View style={styles.confirmBanner}>
              <Text style={styles.confirmTitle}>{t('auth.checkEmailTitle')}</Text>
              <Muted>{t('auth.checkEmailBody')}</Muted>
            </View>
          )}

          {inviteToken && mode === 'signup' && !awaitingConfirm && (
            <View style={styles.confirmBanner}>
              <Text style={styles.confirmTitle}>{t('auth.joinFleetBannerTitle')}</Text>
              <Muted>{t('auth.joinFleetBannerBody')}</Muted>
            </View>
          )}

          {error && <Text style={styles.error}>{error}</Text>}

          {mode === 'signup' && role === 'driver' && (
            <>
              <DocUpload
                label={t('auth.driverLicense')}
                uri={docUri}
                uploadedText={t('auth.uploadedText')}
                tapToReplace={t('auth.tapToReplace')}
                tapToUpload={t('auth.tapToUpload')}
                onPick={pickDoc}
              />

              {!inviteToken && (
                <>
                  <View style={styles.fieldWrap}>
                    <Text style={[styles.label, { textAlign }]}>{t('auth.employmentType')}</Text>
                    <View style={[styles.chips, isRTL && styles.rowReverseWrap]}>
                      {(['owner-operator', 'company-driver'] as EmploymentType[]).map((et) => (
                        <Pressable
                          key={et}
                          style={[styles.chip, employmentType === et && styles.chipSelected]}
                          onPress={() => setEmploymentType(et)}
                        >
                          <Text style={[styles.chipText, employmentType === et && styles.chipTextSelected]}>
                            {et === 'owner-operator' ? t('auth.ownerOperator') : t('auth.companyDriver')}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                    <Text style={[styles.mutedTiny, { textAlign }]}>
                      {employmentType === 'owner-operator' ? t('auth.ownerOperatorNote') : t('auth.companyDriverNote')}
                    </Text>
                  </View>

                  {employmentType === 'company-driver' && (
                    <>
                      <View style={styles.fieldWrap}>
                        <Text style={[styles.label, { textAlign }]}>{t('auth.fleetName')}</Text>
                        <TextInput
                          style={[styles.input, { textAlign }]}
                          value={fleetName}
                          onChangeText={setFleetName}
                          placeholder={t('auth.fleetNamePlaceholder')}
                          placeholderTextColor={colors.line}
                        />
                      </View>
                      <View style={styles.fieldWrap}>
                        <Text style={[styles.label, { textAlign }]}>{t('auth.fleetDot')}</Text>
                        <TextInput
                          style={[styles.input, { textAlign }]}
                          value={fleetDot}
                          onChangeText={setFleetDot}
                          placeholder={t('auth.fleetDotPlaceholder')}
                          placeholderTextColor={colors.line}
                          autoCapitalize="characters"
                        />
                      </View>
                    </>
                  )}
                </>
              )}

              <View style={styles.fieldWrap}>
                <Text style={[styles.label, { textAlign }]}>Your truck (optional)</Text>
                <Text style={[styles.mutedTiny, { textAlign }]}>
                  So a towing company knows what it's picking up — not required to sign up.
                </Text>
                <View style={[styles.fieldsRow, isRTL && styles.rowReverseWrap]}>
                  <TextInput style={[styles.input, styles.inputHalf, { textAlign }]} value={truckMake} onChangeText={setTruckMake} placeholder="Make (Freightliner)" placeholderTextColor={colors.line} />
                  <TextInput style={[styles.input, styles.inputHalf, { textAlign }]} value={truckModel} onChangeText={setTruckModel} placeholder="Model (Cascadia)" placeholderTextColor={colors.line} />
                </View>
                <View style={[styles.fieldsRow, isRTL && styles.rowReverseWrap]}>
                  <TextInput style={[styles.input, styles.inputHalf, { textAlign }]} value={truckYear} onChangeText={setTruckYear} placeholder="Year" placeholderTextColor={colors.line} keyboardType="number-pad" />
                  <TextInput style={[styles.input, styles.inputHalf, { textAlign }]} value={truckPlate} onChangeText={setTruckPlate} placeholder="Plate" placeholderTextColor={colors.line} autoCapitalize="characters" />
                </View>
              </View>
            </>
          )}

          {mode === 'signup' && role === 'mechanic' && (
            <>
              <DocUpload
                label={t('auth.certification')}
                uri={docUri}
                uploadedText={t('auth.uploadedText')}
                tapToReplace={t('auth.tapToReplace')}
                tapToUpload={t('auth.tapToUpload')}
                onPick={pickDoc}
              />

              <View style={styles.fieldWrap}>
                <Text style={[styles.label, { textAlign }]}>{t('auth.yearsExperience')}</Text>
                <TextInput
                  style={[styles.input, { textAlign }]}
                  value={years}
                  onChangeText={setYears}
                  placeholder="8"
                  placeholderTextColor={colors.line}
                  keyboardType="number-pad"
                />
              </View>

              <View style={styles.fieldWrap}>
                <Text style={[styles.label, { textAlign }]}>{t('auth.servicesOffered')}</Text>
                <View style={[styles.chips, isRTL && styles.rowReverseWrap]}>
                  {serviceCategories.map((s) => (
                    <Pressable key={s} style={[styles.chip, services.includes(s) && styles.chipSelected]} onPress={() => toggleService(s)}>
                      <Text style={[styles.chipText, services.includes(s) && styles.chipTextSelected]}>{t(`category.${s.toLowerCase()}`)}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <View style={styles.fieldWrap}>
                <Text style={[styles.label, { textAlign }]}>{t('auth.serviceRadius')}</Text>
                <View style={[styles.chips, isRTL && styles.rowReverseWrap]}>
                  {serviceRadiusOptions.map((r) => (
                    <Pressable key={r} style={[styles.chip, radius === r && styles.chipSelected]} onPress={() => setRadius(r)}>
                      <Text style={[styles.chipText, radius === r && styles.chipTextSelected]}>{r} mi</Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <View style={styles.fieldWrap}>
                <Text style={[styles.label, { textAlign }]}>{t('auth.mobileCapable')}</Text>
                <View style={[styles.chips, isRTL && styles.rowReverseWrap]}>
                  {[true, false].map((v) => (
                    <Pressable key={String(v)} style={[styles.chip, mobileCapable === v && styles.chipSelected]} onPress={() => setMobileCapable(v)}>
                      <Text style={[styles.chipText, mobileCapable === v && styles.chipTextSelected]}>
                        {v ? t('auth.mobileCapableYes') : t('auth.mobileCapableNo')}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <View style={styles.fieldWrap}>
                <Text style={[styles.label, { textAlign }]}>{t('auth.offersTowing')}</Text>
                <View style={[styles.chips, isRTL && styles.rowReverseWrap]}>
                  {[true, false].map((v) => (
                    <Pressable key={String(v)} style={[styles.chip, offersTowing === v && styles.chipSelected]} onPress={() => setOffersTowing(v)}>
                      <Text style={[styles.chipText, offersTowing === v && styles.chipTextSelected]}>
                        {v ? t('auth.offersTowingYes') : t('auth.offersTowingNo')}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <View style={styles.fieldWrap}>
                <Text style={[styles.label, { textAlign }]}>Shop address (if you have one)</Text>
                <Text style={[styles.mutedTiny, { textAlign }]}>
                  Where a towed truck gets delivered to you — leave blank if you're mobile-only. Set once, at your
                  actual shop, using the button below (no address lookup — this reads your device's own GPS).
                </Text>
                <TextInput
                  style={[styles.input, { textAlign }]}
                  value={shopAddress}
                  onChangeText={setShopAddress}
                  placeholder="123 Main St, Macon, GA"
                  placeholderTextColor={colors.line}
                />
                <Pressable style={styles.locateBtn} onPress={useCurrentLocationAsShop} disabled={locatingShop}>
                  <Check size={14} color={shopCoord ? colors.accentDark : colors.muted} strokeWidth={3} />
                  <Text style={styles.locateBtnText}>
                    {locatingShop ? 'Getting location…' : shopCoord ? 'Location set — tap to update' : "Use my current location (tap while at your shop)"}
                  </Text>
                </Pressable>
              </View>
            </>
          )}

          {mode === 'signup' && role === 'towing_company' && (
            <>
              <View style={styles.fieldWrap}>
                <Text style={[styles.label, { textAlign }]}>{t('auth.towServiceArea')}</Text>
                <View style={[styles.chips, isRTL && styles.rowReverseWrap]}>
                  {serviceRadiusOptions.map((r) => (
                    <Pressable key={r} style={[styles.chip, radius === r && styles.chipSelected]} onPress={() => setRadius(r)}>
                      <Text style={[styles.chipText, radius === r && styles.chipTextSelected]}>{r} mi</Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <View style={styles.fieldWrap}>
                <Text style={[styles.label, { textAlign }]}>{t('auth.towVehicleTypes')}</Text>
                <View style={[styles.chips, isRTL && styles.rowReverseWrap]}>
                  {['flatbed', 'wheelLift', 'heavyDuty'].map((v) => (
                    <Pressable key={v} style={[styles.chip, towVehicleTypes.includes(v) && styles.chipSelected]} onPress={() => toggleVehicleType(v)}>
                      <Text style={[styles.chipText, towVehicleTypes.includes(v) && styles.chipTextSelected]}>{t(`auth.towVehicleType.${v}`)}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <View style={styles.fieldWrap}>
                <Text style={[styles.label, { textAlign }]}>{t('auth.towFleetSize')}</Text>
                <TextInput
                  style={[styles.input, { textAlign }]}
                  value={fleetSize}
                  onChangeText={setFleetSize}
                  placeholder="3"
                  placeholderTextColor={colors.line}
                  keyboardType="number-pad"
                />
              </View>

              <View style={styles.fieldWrap}>
                <Text style={[styles.label, { textAlign }]}>{t('auth.towPricingBasis')}</Text>
                <TextInput
                  style={[styles.input, { textAlign }]}
                  value={pricingBasis}
                  onChangeText={setPricingBasis}
                  placeholder={t('auth.towPricingBasisPlaceholder')}
                  placeholderTextColor={colors.line}
                />
              </View>
            </>
          )}

          <View style={{ flex: 1, minHeight: 20 }} />
          <PrimaryButton
            label={loading ? '…' : mode === 'login' ? t('auth.logInBtn') : t('auth.createAccountBtn')}
            onPress={submit}
            disabled={loading || email.trim().length === 0 || password.length === 0}
          />

          {mode === 'signup' && (
            <View style={[styles.verifyNote, isRTL && styles.rowReverse]}>
              <IdCard size={16} color={colors.muted} />
              <Text style={[styles.muted, { textAlign }]}>
                {role === 'driver' ? t('auth.verifyNoteDriver') : role === 'mechanic' ? t('auth.verifyNoteMechanic') : t('auth.verifyNoteTowing')}
              </Text>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 20, paddingBottom: 40, gap: 16, flexGrow: 1 },
  tabs: { flexDirection: 'row', borderWidth: 2, borderColor: colors.ink, borderRadius: radii.pill, overflow: 'hidden' },
  rowReverse: { flexDirection: 'row-reverse' },
  rowReverseWrap: { flexDirection: 'row-reverse', flexWrap: 'wrap' },
  tab: { flex: 1, paddingVertical: 10, alignItems: 'center' },
  tabActive: { backgroundColor: colors.ink },
  tabText: { fontWeight: '700', color: colors.ink },
  tabTextActive: { color: '#fff' },
  fieldWrap: { gap: 6 },
  label: { fontSize: 12, color: colors.muted, fontWeight: '600' },
  input: { height: 50, borderWidth: 2, borderColor: colors.panelLine, borderRadius: radii.md, backgroundColor: '#fff', paddingHorizontal: 14, color: colors.ink, fontSize: 14 },
  muted: { color: colors.muted, fontSize: 12, flex: 1 },
  mutedTiny: { color: colors.muted, fontSize: 11 },
  verifyNote: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  forgotLink: { color: colors.muted, fontSize: 12, fontWeight: '600', marginTop: 6 },
  error: { color: '#c0392b', fontSize: 13 },
  confirmBanner: { gap: 4, padding: 12, borderRadius: radii.md, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.panelLine },
  confirmTitle: { fontWeight: '700', color: colors.ink, fontSize: 13 },
  uploadBox: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, borderWidth: 2, borderColor: colors.line, borderStyle: 'dashed', borderRadius: radii.md, backgroundColor: '#fff', padding: 12 },
  uploadIcon: { width: 40, height: 40, borderRadius: 10, backgroundColor: colors.panel, alignItems: 'center', justifyContent: 'center' },
  uploadThumb: { width: 44, height: 44, borderRadius: 10 },
  uploadedRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  uploadedText: { color: colors.accentDark, fontWeight: '700', fontSize: 13 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 2, borderColor: colors.ink, borderRadius: radii.pill, paddingVertical: 7, paddingHorizontal: 12 },
  chipSelected: { backgroundColor: colors.ink },
  chipText: { fontSize: 12, fontWeight: '600', color: colors.ink },
  chipTextSelected: { color: '#fff' },
  fieldsRow: { flexDirection: 'row', gap: 8 },
  inputHalf: { flex: 1 },
  locateBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 },
  locateBtnText: { color: colors.accentDark, fontWeight: '700', fontSize: 12 },
});
