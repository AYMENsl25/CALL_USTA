import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import * as Linking from 'expo-linking';
import { RootStackParamList } from './src/navigation/types';
import { I18nProvider } from './src/i18n';
import { ToastHost } from './src/components/Toast';
import { supabase } from './src/lib/supabase';
import { setPendingInviteToken } from './src/lib/fleetInvite';
import { colors } from './src/theme';
import WelcomeScreen from './src/screens/WelcomeScreen';
import AuthScreen from './src/screens/AuthScreen';
import ForgotPasswordScreen from './src/screens/ForgotPasswordScreen';
import ResetPasswordScreen from './src/screens/ResetPasswordScreen';
import HomeScreen from './src/screens/HomeScreen';
import MatchingScreen from './src/screens/MatchingScreen';
import QuoteScreen from './src/screens/QuoteScreen';
import TrackingScreen from './src/screens/TrackingScreen';
import ChatScreen from './src/screens/ChatScreen';
import PaymentScreen from './src/screens/PaymentScreen';
import InvoiceScreen from './src/screens/InvoiceScreen';
import MechanicDashboardScreen from './src/screens/MechanicDashboardScreen';
import MechanicJobScreen from './src/screens/MechanicJobScreen';
import MechanicTrackingScreen from './src/screens/MechanicTrackingScreen';
import TowingCompanyDashboardScreen from './src/screens/TowingCompanyDashboardScreen';
import TowingJobScreen from './src/screens/TowingJobScreen';
import FleetApprovalScreen from './src/screens/FleetApprovalScreen';
import EdgeNoMechanicScreen from './src/screens/EdgeNoMechanicScreen';
import EdgeDeclinedScreen from './src/screens/EdgeDeclinedScreen';
import EdgeFleetDeclinedScreen from './src/screens/EdgeFleetDeclinedScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import RepairHistoryScreen from './src/screens/RepairHistoryScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();
const navigationRef = createNavigationContainerRef<RootStackParamList>();

/** Pulls access_token/refresh_token out of a Supabase auth-redirect URL.
 * They can land either in the query string or the URL fragment depending
 * on the flow — react-native-url-polyfill (imported by src/lib/supabase.ts)
 * is what makes `new URL()` work at all in RN, there's no DOM here to lean
 * on the way callusta-backoffice's browser client does. */
function extractAuthParams(url: string): { access_token?: string; refresh_token?: string } {
  try {
    const parsed = new URL(url);
    const fromQuery = new URLSearchParams(parsed.search);
    const fromHash = new URLSearchParams(parsed.hash.replace(/^#/, ''));
    return {
      access_token: fromQuery.get('access_token') ?? fromHash.get('access_token') ?? undefined,
      refresh_token: fromQuery.get('refresh_token') ?? fromHash.get('refresh_token') ?? undefined,
    };
  } catch {
    return {};
  }
}

/** A fleet manager's driver join-link: callusta://join-fleet?token=...
 * (real scheme — only opens directly from a standalone/EAS build, not
 * Expo Go, same limitation this project already has for the splash
 * screen). Same manual-parse approach as extractAuthParams above. */
function extractJoinFleetToken(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== 'join-fleet' && !parsed.pathname.includes('join-fleet')) return null;
    return new URLSearchParams(parsed.search).get('token');
  } catch {
    return null;
  }
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [initialRoute, setInitialRoute] = useState<keyof RootStackParamList>('Welcome');
  const handledUrls = useRef(new Set<string>());

  // Session bootstrap: an already-logged-in user relaunching the app should
  // land back on their dashboard, not Welcome. Role comes from the
  // database (profiles.role), not client state — there isn't any client
  // state to trust yet at this point.
  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', session.user.id)
          .single();
        if (profile?.role === 'mechanic') setInitialRoute('MechanicDashboard');
        else if (profile?.role === 'driver') setInitialRoute('Home');
      }
      setBooting(false);
    })();
  }, []);

  // Password-reset deep link: the email link opens callusta://reset-password
  // (or Expo Go's exp:// proxy in dev — Linking.createURL in
  // ForgotPasswordScreen already accounts for that). detectSessionInUrl
  // only works in a browser (see src/lib/supabase.ts), so the tokens are
  // pulled out and applied by hand here instead.
  useEffect(() => {
    const applyUrl = async (url: string) => {
      if (handledUrls.current.has(url)) return;
      handledUrls.current.add(url);
      const { access_token, refresh_token } = extractAuthParams(url);
      if (access_token && refresh_token) {
        await supabase.auth.setSession({ access_token, refresh_token });
      }
    };
    const sub = Linking.addEventListener('url', ({ url }) => applyUrl(url));
    Linking.getInitialURL().then((url) => { if (url) applyUrl(url); });
    return () => sub.remove();
  }, []);

  // Driver join-link: store the token immediately (survives a cold start
  // during the email-confirmation gap, see src/lib/fleetInvite.ts) and,
  // if navigation is already mounted (the normal warm-app case — a
  // backgrounded/running app the driver taps the link from), jump
  // straight to a pre-filled signup instead of Welcome.
  useEffect(() => {
    const applyJoinFleetUrl = async (url: string) => {
      const token = extractJoinFleetToken(url);
      if (!token) return;
      await setPendingInviteToken(token);
      if (navigationRef.isReady()) {
        navigationRef.navigate('Auth', { role: 'driver', inviteToken: token });
      }
    };
    const sub = Linking.addEventListener('url', ({ url }) => applyJoinFleetUrl(url));
    Linking.getInitialURL().then((url) => { if (url) applyJoinFleetUrl(url); });
    return () => sub.remove();
  }, []);

  // supabase.auth.setSession() above fires PASSWORD_RECOVERY — that's the
  // actual trigger to navigate, not the raw URL event, since it only fires
  // once Supabase has confirmed the tokens are a valid recovery session.
  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY' && navigationRef.isReady()) {
        navigationRef.navigate('ResetPassword');
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  if (booting) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <I18nProvider>
      <NavigationContainer ref={navigationRef}>
        <Stack.Navigator screenOptions={{ headerShown: false }} initialRouteName={initialRoute}>
          <Stack.Screen name="Welcome" component={WelcomeScreen} />
          <Stack.Screen name="Auth" component={AuthScreen} />
          <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
          <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
          <Stack.Screen name="Home" component={HomeScreen} />
          <Stack.Screen name="Matching" component={MatchingScreen} />
          <Stack.Screen name="Quote" component={QuoteScreen} />
          <Stack.Screen name="Tracking" component={TrackingScreen} />
          <Stack.Screen name="Chat" component={ChatScreen} />
          <Stack.Screen name="Payment" component={PaymentScreen} />
          <Stack.Screen name="Invoice" component={InvoiceScreen} />
          <Stack.Screen name="MechanicDashboard" component={MechanicDashboardScreen} />
          <Stack.Screen name="MechanicJob" component={MechanicJobScreen} />
          <Stack.Screen name="MechanicTracking" component={MechanicTrackingScreen} />
          <Stack.Screen name="TowingCompanyDashboard" component={TowingCompanyDashboardScreen} />
          <Stack.Screen name="TowingJob" component={TowingJobScreen} />
          <Stack.Screen name="FleetApproval" component={FleetApprovalScreen} />
          <Stack.Screen name="EdgeNoMechanic" component={EdgeNoMechanicScreen} />
          <Stack.Screen name="EdgeDeclined" component={EdgeDeclinedScreen} />
          <Stack.Screen name="EdgeFleetDeclined" component={EdgeFleetDeclinedScreen} />
          <Stack.Screen name="Settings" component={SettingsScreen} />
          <Stack.Screen name="RepairHistory" component={RepairHistoryScreen} />
        </Stack.Navigator>
        <ToastHost />
        <StatusBar style="auto" />
      </NavigationContainer>
    </I18nProvider>
  );
}
