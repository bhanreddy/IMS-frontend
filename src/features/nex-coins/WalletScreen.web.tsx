import { localizedLabels } from '../../config/regionalText';
import { dateLocale as indiaLocale } from '@/src/config/appVariant';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ReduceMotion } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import AdminHeader from '../../components/AdminHeader';
import { usePrivacyIdentity } from '../../components/privacy/PrivacyWorkspace';
import { useTheme } from '../../hooks/useTheme';
import { api } from '../../services/apiClient';
import { nexCoinsEndpoint, useNexCoinsAvailabilityStatus } from './useAvailability';

type Icon = React.ComponentProps<typeof Ionicons>['name'];
type Identity = NonNullable<ReturnType<typeof usePrivacyIdentity>>;
type State = 'preparing' | 'pending' | 'completed' | 'expired' | 'failed' | 'review';
type Order = {
  id: string; state: State; principalPaise: string; taxPaise: string; totalPaise: string;
  createdAt: string; expiresAt: string; completedAt: string | null; canResume: boolean; checkoutUrl: string | null;
};
type Quote = Pick<Order, 'principalPaise' | 'taxPaise' | 'totalPaise'> & { token: string; expiresAt: number };
type Activity = { id: string; kind: 'top_up' | 'spend' | 'reversal' | 'expiry' | 'refund_hold' | 'refund_release' | 'refund'; units: string; createdAt: string };
type RefundState = 'requested' | 'queued' | 'submitting' | 'pending' | 'completed' | 'failed' | 'declined' | 'review';
type Refund = { id: string; orderId: string; state: RefundState; principalPaise: string; amountPaise: string | null; createdAt: string };
type Wallet = {
  schoolName: string; balanceUnits: string; nextExpiry: string | null; nextExpiryUnits: string;
  monthSpendUnits: string;
  minimumPaise: string; maximumPaise: string; packages: { id: string; principalPaise: string }[];
  orders: Order[]; activity: Activity[]; refunds: Refund[] | null;
};

const copy = {
  en: {
    title: 'Nex Coins', sandbox: 'Sandbox', balance: 'Available balance', coins: 'Nex Coins', expiry: 'Next expiry', noExpiry: 'No upcoming expiry',
    topUp: 'Add Nex Coins', choose: 'Choose a top-up or enter an amount.', amount: 'Custom amount', review: 'Review top-up',
    breakdown: 'Review your payment', credits: 'Credits to add', tax: 'Tax', total: 'Total to pay', school: 'School',
    password: 'School admin password', pay: 'Continue to PhonePe', back: 'Back', secured: 'Payment on PhonePe’s hosted checkout',
    activity: 'Wallet activity', orders: 'Top-up history', emptyOrders: 'No top-ups yet.', emptyActivity: 'No activity yet.',
    preparing: 'Preparing checkout', pending: 'Awaiting payment verification', completed: 'Credits added', expired: 'Expired', failed: 'Payment failed', reviewState: 'Under review',
    track: 'Top-up status', resume: 'Resume checkout', refresh: 'Refresh', receipt: 'Download receipt', loading: 'Loading wallet',
    loadError: 'The wallet could not be loaded. Try again.', actionError: 'The action could not be completed. Try again.',
    passwordError: 'The password could not be verified.', quoteError: 'This quote has expired. Review the amount again.',
    top_up: 'Top-up', spend: 'Usage', reversal: 'Reversal', expireEntry: 'Credit expiry', limit: 'Allowed range',
    monthSpend: 'Net messaging usage this month', statement: 'Download monthly statement', statementMonth: 'Statement month',
    refunds: 'Refund history', emptyRefunds: 'No refunds yet.', refund: 'Refund', refund_hold: 'Credits held for refund', refund_release: 'Refund hold released',
    refundRequested: 'Awaiting finance approval', refundPending: 'Awaiting PhonePe confirmation', refundCompleted: 'Refund confirmed', refundFailed: 'Refund failed', refundDeclined: 'Refund declined',
  },
  te: {
    title: 'నెక్స్ కాయిన్లు', sandbox: 'పరీక్షా మోడ్', balance: 'అందుబాటులో ఉన్న నిల్వ', coins: 'నెక్స్ కాయిన్లు', expiry: 'తదుపరి గడువు', noExpiry: 'సమీపంలో గడువు లేదు',
    topUp: 'నెక్స్ కాయిన్లు జోడించండి', choose: 'ఒక ప్యాక్ ఎంచుకోండి లేదా మొత్తాన్ని నమోదు చేయండి.', amount: 'మీరు ఎంచుకున్న మొత్తం', review: 'టాప్-అప్ సమీక్ష',
    breakdown: 'చెల్లింపు వివరాలు', credits: 'జోడించే క్రెడిట్లు', tax: 'పన్ను', total: 'చెల్లించాల్సిన మొత్తం', school: 'పాఠశాల',
    password: 'పాఠశాల అడ్మిన్ పాస్‌వర్డ్', pay: 'PhonePeకి వెళ్లండి', back: 'వెనక్కి', secured: 'PhonePe పేజీలో చెల్లింపు',
    activity: 'వాలెట్ కార్యకలాపాలు', orders: 'టాప్-అప్ చరిత్ర', emptyOrders: 'ఇంకా టాప్-అప్‌లు లేవు.', emptyActivity: 'ఇంకా కార్యకలాపాలు లేవు.',
    preparing: 'చెకౌట్ సిద్ధమవుతోంది', pending: 'చెల్లింపు ధృవీకరణ కోసం వేచి ఉంది', completed: 'క్రెడిట్లు జోడించబడ్డాయి', expired: 'గడువు ముగిసింది', failed: 'చెల్లింపు విఫలమైంది', reviewState: 'పరిశీలనలో ఉంది',
    track: 'టాప్-అప్ స్థితి', resume: 'చెల్లింపు కొనసాగించండి', refresh: 'రిఫ్రెష్', receipt: 'రసీదు డౌన్‌లోడ్', loading: 'వాలెట్ లోడ్ అవుతోంది',
    loadError: 'వాలెట్ తెరవలేకపోయాం. మళ్లీ ప్రయత్నించండి.', actionError: 'చర్య పూర్తికాలేదు. మళ్లీ ప్రయత్నించండి.',
    passwordError: 'పాస్‌వర్డ్‌ను ధృవీకరించలేకపోయాం.', quoteError: 'ఈ కోట్ గడువు ముగిసింది. మొత్తాన్ని మళ్లీ సమీక్షించండి.',
    top_up: 'టాప్-అప్', spend: 'వినియోగం', reversal: 'తిరిగి జమ', expireEntry: 'క్రెడిట్ గడువు', limit: 'అనుమతించిన పరిధి',
    monthSpend: 'ఈ నెల సందేశాల నికర వినియోగం', statement: 'నెలవారీ స్టేట్‌మెంట్ డౌన్‌లోడ్', statementMonth: 'స్టేట్‌మెంట్ నెల',
    refunds: 'రిఫండ్ చరిత్ర', emptyRefunds: 'ఇంకా రిఫండ్‌లు లేవు.', refund: 'రిఫండ్', refund_hold: 'రిఫండ్ కోసం నిలిపిన క్రెడిట్లు', refund_release: 'నిలిపిన క్రెడిట్లు విడుదలయ్యాయి',
    refundRequested: 'ఫైనాన్స్ ఆమోదం కోసం వేచి ఉంది', refundPending: 'PhonePe ధృవీకరణ కోసం వేచి ఉంది', refundCompleted: 'రిఫండ్ ధృవీకరించబడింది', refundFailed: 'రిఫండ్ విఫలమైంది', refundDeclined: 'రిఫండ్ తిరస్కరించబడింది',
  },
};

function amountLabel(value: string, scale: number, locale: string, minimumDecimals = 0) {
  const amount = BigInt(value);
  const magnitude = amount < 0n ? -amount : amount;
  const base = 10n ** BigInt(scale);
  const integer = new Intl.NumberFormat(locale).format(magnitude / base);
  const fraction = (magnitude % base).toString().padStart(scale, '0').replace(/0+$/, '').padEnd(minimumDecimals, '0');
  return `${amount < 0n ? '−' : ''}${integer}${fraction ? `.${fraction}` : ''}`;
}

function toPaise(input: string) {
  const match = input.trim().match(/^(\d{1,7})(?:\.(\d{1,2}))?$/);
  return match ? BigInt(match[1]) * 100n + BigInt((match[2] ?? '').padEnd(2, '0')) : null;
}

function checkoutNavigation(value: string | null) {
  if (!value) return;
  const url = new URL(value);
  if (url.origin === 'https://mercury-uat.phonepe.com' && !url.username && !url.password) window.location.assign(url.href);
}

function receiptDownload(order: Order, schoolName: string) {
  if (order.state !== 'completed') return;
  const text = [
    'Nex Coins sandbox payment receipt', schoolName, `Order ${order.id}`, `Confirmed ${order.completedAt}`, '',
    `Credits added: ${amountLabel(order.principalPaise, 2, 'en-IN')}`, `Tax: INR ${amountLabel(order.taxPaise, 2, 'en-IN', 2)}`,
    `Total paid: INR ${amountLabel(order.totalPaise, 2, 'en-IN', 2)}`,
  ].join('\n');
  download(text, 'text/plain', `nex-coins-${order.id}.txt`);
}

function download(content: string, type: string, name: string) {
  const url = URL.createObjectURL(new Blob([content], { type: `${type};charset=utf-8` }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function WalletScreen() {
  const status = useNexCoinsAvailabilityStatus();
  const identity = usePrivacyIdentity();
  const { order } = useLocalSearchParams<{ order?: string }>();
  if (status === 'unavailable' || !identity) return <Redirect href="/admin/dashboard" />;
  if (status === 'checking') return <View style={styles.center}><ActivityIndicator color="#6946CD" /></View>;
  return <WalletContent key={JSON.stringify(identity)} identity={identity} returningOrder={order} />;
}

function WalletContent({ identity, returningOrder }: { identity: Identity; returningOrder?: string }) {
  const { theme } = useTheme();
  const { i18n } = useTranslation();
  const locale = indiaLocale(i18n.language);
  const label = locale === 'te-IN' ? copy.te : localizedLabels(copy.en, locale);
  const { width } = useWindowDimensions();
  const wide = width >= 1120;
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [custom, setCustom] = useState('');
  const [packageId, setPackage] = useState<string | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [resume, setResume] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [month, setMonth] = useState(() => {
    const parts = new Intl.DateTimeFormat('en', { year: 'numeric', month: '2-digit', timeZone: 'Asia/Kolkata' }).formatToParts(new Date());
    return `${parts.find((entry) => entry.type === 'year')?.value}-${parts.find((entry) => entry.type === 'month')?.value}`;
  });
  const locked = useRef(false);
  const mounted = useRef(true);
  const options = React.useMemo(() => ({ silent: true, credentials: 'include' as const, transportIdentity: identity }), [identity]);
  const palette = { text: theme.colors.textStrong, secondary: theme.colors.text, panel: theme.colors.card, line: theme.colors.border, page: theme.colors.background };

  const load = useCallback(async () => {
    const result = await api.get<Wallet>(`${nexCoinsEndpoint}/wallet`, undefined, options);
    if (mounted.current) setWallet(result);
  }, [options]);

  const getOrder = useCallback(async (id: string) => {
    const result = await api.get<Order>(`${nexCoinsEndpoint}/orders/${encodeURIComponent(id)}`, undefined, options);
    if (mounted.current) setOrder(result);
    return result;
  }, [options]);

  useEffect(() => {
    mounted.current = true;
    void load().catch(() => { if (mounted.current) setError(label.loadError); });
    return () => { mounted.current = false; };
  }, [load, label.loadError]);

  useEffect(() => {
    if (typeof returningOrder === 'string' && /^[\da-f-]{36}$/i.test(returningOrder)) {
      void getOrder(returningOrder).catch(() => { if (mounted.current) setError(label.loadError); });
    }
  }, [returningOrder, getOrder, label.loadError]);

  useEffect(() => {
    if (!order || !['pending', 'preparing'].includes(order.state)) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      void getOrder(order.id).then((next) => {
        if (next.state !== order.state) return load();
      }).catch(() => {});
    }, 6500);
    return () => window.clearInterval(timer);
  }, [order?.id, order?.state, getOrder, load]);

  async function run(task: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError('');
    try { await task(); } catch (failure) {
      const code = (failure as { code?: string })?.code;
      if (mounted.current) setError(code === 'INVALID_CREDENTIALS' ? label.passwordError : code === 'QUOTE_EXPIRED' ? label.quoteError : label.actionError);
    } finally {
      locked.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  function requestQuote() {
    const input = packageId ? { packageId } : { principalPaise: toPaise(custom)?.toString() };
    void run(async () => {
      const next = await api.post<Quote>(`${nexCoinsEndpoint}/quotes`, input, options);
      if (mounted.current) { setQuote(next); setOrder(null); setResume(false); }
    });
  }

  function startCheckout() {
    const target = resume && order ? `/orders/${order.id}/resume` : '/orders';
    void run(async () => {
      const submittedPassword = password;
      setPassword('');
      await api.post(`${nexCoinsEndpoint}/web-session`, { password: submittedPassword }, options);
      const next = await api.post<Order>(`${nexCoinsEndpoint}${target}`, { quote: quote?.token }, options);
      if (mounted.current) {
        setQuote(null);
        setResume(false);
        setOrder(next);
        checkoutNavigation(next.checkoutUrl);
        await load();
      }
    });
  }

  function downloadStatement() {
    void run(async () => {
      const result = await api.get<{ month: string; rows: Activity[] }>(`${nexCoinsEndpoint}/statement`, { month }, options);
      if (!mounted.current) return;
      // All fields are generated by the server from typed IDs, timestamps, ledger types and integer amounts.
      const lines = result.rows.map((row) => `${row.id},${row.createdAt},${row.kind},${BigInt(row.units).toString()}`);
      download(['Entry ID,Posted at,Type,Coin units (10000 units per Nex Coin)', ...lines].join('\r\n'), 'text/csv', `nex-coins-${result.month}.csv`);
    });
  }

  const money = (paise: string) => `₹${amountLabel(paise, 2, locale, 2)}`;
  const units = (value: string) => amountLabel(value, 4, locale, 2);
  const date = (value: string) => new Date(value).toLocaleDateString(locale, { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' });
  const state = (value: State) => label[value === 'review' ? 'reviewState' : value];
  const refundState: Record<RefundState, string> = {
    requested: label.refundRequested, queued: label.refundPending, submitting: label.refundPending, pending: label.refundPending,
    completed: label.refundCompleted, failed: label.refundFailed, declined: label.refundDeclined, review: label.reviewState,
  };
  const customPaise = toPaise(custom);
  const validAmount = !!packageId || (!!wallet && customPaise !== null && customPaise >= BigInt(wallet.minimumPaise) && customPaise <= BigInt(wallet.maximumPaise));
  const panel = [styles.panel, { backgroundColor: palette.panel, borderColor: palette.line }];
  const animatedIn = (delay = 0) => FadeInDown.duration(400).delay(delay).reduceMotion(ReduceMotion.System);
  const inputStyle = [styles.input, { color: palette.text, borderColor: palette.line, backgroundColor: palette.page }];
  const activeOrder = order ?? wallet?.orders.find((entry) => ['pending', 'preparing', 'review'].includes(entry.state)) ?? null;

  return (
    <View style={[styles.root, { backgroundColor: palette.page }]}>
      <AdminHeader title={label.title} showBackButton minimal />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.scroll, { paddingHorizontal: width < 600 ? 14 : 28 }]}>
        <View style={styles.container}>
          {error && <View accessibilityRole="alert" style={styles.notice}><Ionicons name="alert-circle-outline" size={19} color="#8C3022" /><Text style={styles.noticeText}>{error}</Text></View>}
          {!wallet ? <View style={styles.center}>{error
            ? <Action label={label.refresh} icon="refresh-outline" onPress={() => void run(load)} disabled={busy} />
            : <ActivityIndicator accessibilityLabel={label.loading} color="#6946CD" />}</View> : <>
            <Animated.View entering={animatedIn()}>
              <LinearGradient colors={['#160E31', '#37217C', '#5E3BBC']} start={{ x: 0, y: 0.3 }} end={{ x: 1, y: 0.8 }} style={styles.hero}>
                <View pointerEvents="none" style={styles.orbitOuter} /><View pointerEvents="none" style={styles.orbitInner} />
                <View pointerEvents="none" style={styles.coinShadow}><View style={styles.coin}><Ionicons name="layers" size={38} color="#EBE3FF" /></View></View>
                <View style={styles.heroCopy}>
                  <View style={styles.heroTop}><Text style={styles.heroSchool}>{wallet.schoolName}</Text><Text style={styles.sandbox}>{label.sandbox}</Text></View>
                  <Text style={styles.heroCaption}>{label.balance}</Text>
                  <Animated.Text key={wallet.balanceUnits} entering={FadeIn.duration(280).reduceMotion(ReduceMotion.System)} style={styles.heroAmount}>{units(wallet.balanceUnits)}</Animated.Text>
                  <Text style={styles.heroCaption}>{label.coins}</Text>
                </View>
                <View style={styles.expiry}><Ionicons name="calendar-outline" size={17} color="#DDCEFF" /><Text style={styles.heroCaption}>{wallet.nextExpiry ? `${label.expiry} · ${units(wallet.nextExpiryUnits)} · ${date(wallet.nextExpiry)}` : label.noExpiry}</Text></View>
              </LinearGradient>
            </Animated.View>
            <View style={[styles.columns, wide && styles.row]}>
              <Animated.View entering={animatedIn(70)} style={[panel, wide && styles.purchase]}>
                {quote || resume ? <Animated.View key="review" entering={animatedIn()} style={styles.section}>
                  <Text accessibilityRole="header" style={[styles.heading, { color: palette.text }]}>{label.breakdown}</Text>
                  <Line label={label.school} value={wallet.schoolName} colors={palette} />
                  <Line label={label.credits} value={amountLabel((quote ?? activeOrder)!.principalPaise, 2, locale)} colors={palette} />
                  <Line label={label.tax} value={money((quote ?? activeOrder)!.taxPaise)} colors={palette} />
                  <View style={[styles.total, { borderColor: palette.line }]}><Line label={label.total} value={money((quote ?? activeOrder)!.totalPaise)} colors={palette} /></View>
                  <Text style={[styles.secondaryText, { color: palette.secondary }]}>{label.password}</Text>
                  <TextInput accessibilityLabel={label.password} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" maxLength={512} style={inputStyle} onSubmitEditing={() => { if (password && !busy) startCheckout(); }} />
                  <Action label={label.pay} icon="arrow-forward-outline" disabled={!password || busy} onPress={startCheckout} />
                  <Pressable accessibilityRole="button" disabled={busy} onPress={() => { setQuote(null); setResume(false); setPassword(''); }}><Text style={styles.link}>{label.back}</Text></Pressable>
                </Animated.View> : <Animated.View key="amount" entering={animatedIn()} style={styles.section}>
                  <Text accessibilityRole="header" style={[styles.heading, { color: palette.text }]}>{label.topUp}</Text>
                  <Text style={[styles.secondaryText, { color: palette.secondary }]}>{label.choose}</Text>
                  {!!wallet.packages.length && <View style={styles.packs}>{wallet.packages.map((item) => <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected: packageId === item.id }} onPress={() => { setPackage(item.id); setCustom(''); }} style={({ pressed }) => [styles.pack, { borderColor: palette.line, backgroundColor: palette.page }, packageId === item.id && styles.selected, pressed && styles.pressed]}><Text style={[styles.packValue, { color: packageId === item.id ? '#46258F' : palette.text }]}>{money(item.principalPaise)}</Text></Pressable>)}</View>}
                  <Text style={[styles.secondaryText, { color: palette.secondary }]}>{label.amount}</Text>
                  <TextInput accessibilityLabel={label.amount} inputMode="decimal" placeholder="₹ 0.00" placeholderTextColor={palette.secondary} value={custom} maxLength={10} onChangeText={(value) => { setCustom(value); setPackage(null); }} style={inputStyle} onSubmitEditing={() => { if (validAmount && !busy) requestQuote(); }} />
                  <Text style={[styles.hint, { color: palette.secondary }]}>{label.limit} · {money(wallet.minimumPaise)}–{money(wallet.maximumPaise)}</Text>
                  <Action label={label.review} icon="arrow-forward-outline" disabled={!validAmount || busy} onPress={requestQuote} />
                </Animated.View>}
                <View style={styles.secure}><Ionicons name="lock-closed-outline" size={14} color={palette.secondary} /><Text style={[styles.hint, { color: palette.secondary }]}>{label.secured}</Text></View>
              </Animated.View>
              <Animated.View entering={animatedIn(135)} style={[styles.section, wide && styles.history]}>
                {!!activeOrder && <Animated.View key={activeOrder.state} entering={FadeIn.duration(270).reduceMotion(ReduceMotion.System)} accessibilityLiveRegion="polite" style={panel}>
                  <View style={styles.statusRow}><Ionicons name={activeOrder.state === 'completed' ? 'checkmark-circle' : 'time-outline'} size={26} color={activeOrder.state === 'completed' ? '#169568' : '#7654D2'} /><View style={styles.statusCopy}><Text style={[styles.hint, { color: palette.secondary }]}>{label.track}</Text><Text style={[styles.rowTitle, { color: palette.text }]}>{state(activeOrder.state)}</Text></View><Text style={[styles.rowTitle, { color: palette.text }]}>{money(activeOrder.totalPaise)}</Text></View>
                  {activeOrder.canResume && !quote && !resume && <Action label={label.resume} icon="arrow-forward-outline" onPress={() => { setOrder(activeOrder); setResume(true); }} disabled={busy} />}
                </Animated.View>}
                <View style={panel}>
                  <View style={styles.panelHeader}><Text accessibilityRole="header" style={[styles.heading, { color: palette.text }]}>{label.orders}</Text><Pressable accessibilityRole="button" accessibilityLabel={label.refresh} onPress={() => void run(async () => { if (activeOrder) await getOrder(activeOrder.id); await load(); })} style={styles.refresh}><Ionicons name="refresh-outline" size={20} color={palette.text} /></Pressable></View>
                  {wallet.orders.length ? wallet.orders.map((item) => <View key={item.id} style={[styles.listRow, { borderColor: palette.line }]}><View style={styles.statusCopy}><Text style={[styles.rowTitle, { color: palette.text }]}>{state(item.state)}</Text><Text style={[styles.hint, { color: palette.secondary }]}>{date(item.createdAt)} · {item.id.slice(0, 8)}</Text></View><Text style={[styles.rowTitle, { color: palette.text }]}>{money(item.totalPaise)}</Text>{item.state === 'completed' && <Pressable accessibilityRole="button" accessibilityLabel={label.receipt} onPress={() => receiptDownload(item, wallet.schoolName)} style={styles.refresh}><Ionicons name="download-outline" size={20} color={palette.text} /></Pressable>}</View>) : <Text style={[styles.secondaryText, { color: palette.secondary }]}>{label.emptyOrders}</Text>}
                </View>
              </Animated.View>
            </View>
            <Animated.View entering={animatedIn(185)} style={panel}>
              <Text accessibilityRole="header" style={[styles.heading, { color: palette.text }]}>{label.activity}</Text>
              <Line label={label.monthSpend} value={units(wallet.monthSpendUnits)} colors={palette} />
              <View style={styles.statement}>
                <View style={styles.monthField}><Text style={[styles.hint, { color: palette.secondary }]}>{label.statementMonth}</Text><TextInput accessibilityLabel={label.statementMonth} placeholder="YYYY-MM" maxLength={7} value={month} onChangeText={setMonth} style={inputStyle} /></View>
                <Action label={label.statement} icon="download-outline" disabled={busy || !/^20\d{2}-(0[1-9]|1[0-2])$/.test(month)} onPress={downloadStatement} />
              </View>
              {wallet.activity.length ? wallet.activity.map((item) => <View key={item.id} style={[styles.listRow, { borderColor: palette.line }]}><View style={styles.statusCopy}><Text style={[styles.rowTitle, { color: palette.text }]}>{item.kind === 'expiry' ? label.expireEntry : label[item.kind]}</Text><Text style={[styles.hint, { color: palette.secondary }]}>{date(item.createdAt)}</Text></View><Text style={[styles.rowTitle, { color: palette.text }]}>{BigInt(item.units) > 0n ? '+' : ''}{units(item.units)}</Text></View>) : <Text style={[styles.secondaryText, { color: palette.secondary }]}>{label.emptyActivity}</Text>}
            </Animated.View>
            {wallet.refunds && <Animated.View entering={animatedIn(235)} style={panel}>
              <Text accessibilityRole="header" style={[styles.heading, { color: palette.text }]}>{label.refunds}</Text>
              {wallet.refunds.length ? wallet.refunds.map((item) => (
                <View key={item.id} style={[styles.listRow, { borderColor: palette.line }]}>
                  <View style={styles.statusCopy}>
                    <Text style={[styles.rowTitle, { color: palette.text }]}>{refundState[item.state]}</Text>
                    <Text style={[styles.hint, { color: palette.secondary }]}>{date(item.createdAt)} · {item.orderId.slice(0, 8)}</Text>
                  </View>
                  <Text style={[styles.rowTitle, { color: palette.text }]}>{money(item.amountPaise ?? item.principalPaise)}</Text>
                </View>
              )) : <Text style={[styles.secondaryText, { color: palette.secondary }]}>{label.emptyRefunds}</Text>}
            </Animated.View>}
          </>}
        </View>
      </ScrollView>
    </View>
  );
}

function Line({ label, value, colors }: { label: string; value: string; colors: { text: string; secondary: string } }) {
  return <View style={styles.line}><Text style={[styles.secondaryText, { color: colors.secondary }]}>{label}</Text><Text style={[styles.rowTitle, styles.lineValue, { color: colors.text }]}>{value}</Text></View>;
}

function Action({ label, icon, onPress, disabled }: { label: string; icon: Icon; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} onPress={onPress} disabled={disabled} style={({ pressed }) => [styles.action, disabled && styles.disabled, pressed && styles.pressed]}><Text style={styles.actionText}>{label}</Text><Ionicons name={icon} size={18} color="white" /></Pressable>;
}

const styles = StyleSheet.create({
  root: { flex: 1 }, center: { flex: 1, minHeight: 160, justifyContent: 'center', alignItems: 'center' },
  scroll: { paddingTop: 22, paddingBottom: 50 }, container: { width: '100%', maxWidth: 1170, alignSelf: 'center', gap: 18 },
  hero: { overflow: 'hidden', borderRadius: 25, padding: 25, minHeight: 259, justifyContent: 'space-between', gap: 20 },
  heroCopy: { gap: 3, alignSelf: 'flex-start', maxWidth: '88%' }, heroTop: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, alignItems: 'center', marginBottom: 17 },
  heroSchool: { color: '#F0E9FF', fontSize: 15, fontWeight: '700' }, sandbox: { color: '#F4EEFF', backgroundColor: '#FFFFFF24', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 9, fontSize: 12, fontWeight: '700' },
  heroCaption: { color: '#E6DAFF', fontSize: 14, lineHeight: 20 }, heroAmount: { color: 'white', fontSize: 53, lineHeight: 66, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: -1.8 },
  orbitOuter: { width: 355, height: 355, borderRadius: 180, borderWidth: 1, borderColor: '#C8ADFF55', position: 'absolute', right: -112, top: -92 },
  orbitInner: { width: 278, height: 278, borderRadius: 139, borderWidth: 1, borderColor: '#C8ADFF44', position: 'absolute', right: -75, top: -55 },
  coinShadow: { position: 'absolute', right: 30, top: 96, width: 83, height: 83, borderRadius: 42, borderWidth: 2, borderColor: '#7E62D2', backgroundColor: '#C6ADFF3B', transform: [{ rotate: '-17deg' }] },
  coin: { flex: 1, margin: 5, borderRadius: 36, borderWidth: 1, borderColor: '#D4BCFF', backgroundColor: '#8F73E9', alignItems: 'center', justifyContent: 'center' },
  expiry: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, backgroundColor: '#FFFFFF13', paddingHorizontal: 12, paddingVertical: 7 },
  columns: { gap: 18 }, row: { flexDirection: 'row', alignItems: 'flex-start' }, purchase: { flex: 0.93, minWidth: 0 }, history: { flex: 1.07, minWidth: 0 },
  panel: { gap: 14, borderWidth: 1, borderRadius: 20, padding: 19 }, section: { gap: 13 }, heading: { fontWeight: '800', fontSize: 21, lineHeight: 29 },
  secondaryText: { fontSize: 14, lineHeight: 21 }, hint: { fontSize: 12, lineHeight: 18 },
  packs: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }, pack: { borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 11 }, selected: { borderColor: '#6D47CB', backgroundColor: '#F1E9FF' }, packValue: { fontSize: 15, fontWeight: '700' },
  input: { minHeight: 48, paddingHorizontal: 13, paddingVertical: 9, borderRadius: 10, borderWidth: 1, fontSize: 17 },
  action: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, padding: 12, minHeight: 46, borderRadius: 11, backgroundColor: '#5B35B1' }, actionText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 }, disabled: { opacity: 0.5 }, pressed: { opacity: 0.82 },
  secure: { flexDirection: 'row', alignItems: 'center', gap: 7 }, link: { color: '#8057D9', fontSize: 14, fontWeight: '700', paddingVertical: 5 },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }, lineValue: { flexShrink: 1, textAlign: 'right' }, total: { borderTopWidth: 1, paddingTop: 12 },
  rowTitle: { fontSize: 14, lineHeight: 20, fontWeight: '700', fontVariant: ['tabular-nums'] },
  listRow: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 9, gap: 10, flexDirection: 'row', alignItems: 'center', minHeight: 48 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 11 }, statusCopy: { flex: 1, minWidth: 0 },
  panelHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, refresh: { minHeight: 36, minWidth: 36, alignItems: 'center', justifyContent: 'center' },
  statement: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: 9 }, monthField: { width: 130, gap: 4 },
  notice: { padding: 12, borderRadius: 10, backgroundColor: '#FCECE8', flexDirection: 'row', gap: 9, alignItems: 'center' }, noticeText: { color: '#7A2316', flex: 1, fontSize: 14 },
});
