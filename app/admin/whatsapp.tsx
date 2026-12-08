import React, { useCallback, useEffect, useState } from 'react';
import AdminHeader from '../../src/components/AdminHeader';
import {
  PrivacyActions, PrivacyButton, PrivacyField, PrivacyLoading, PrivacyPanel, PrivacyText, PrivacyWorkspace, usePrivacyIdentity,
} from '../../src/components/privacy/PrivacyWorkspace';
import { api, downloadFile } from '../../src/services/apiClient';
import { privacyOptions, type PrivacyIdentity } from '../../src/services/privacyService';

const endpoint = '/admin/whatsapp';
const eventNames = { ATTENDANCE_ABSENT: 'Attendance alert', DIARY_UPDATED: 'Diary notice' };
type EventType = keyof typeof eventNames;

interface PilotSettings {
  enabled: boolean;
  schoolOwnsNumber: boolean;
  recoveryVerified: boolean;
  portabilityVerified: boolean;
  phoneNumber: string | null;
  attendanceTemplate: string | null;
  diaryTemplate: string | null;
  monthlyBudgetCredits: number;
  lowBalanceCredits: number;
}

interface PilotUsage {
  settings: PilotSettings;
  billing: {
    balanceCredits: number;
    reservedCredits: number;
    availableCredits: number;
    spentThisMonthCredits: number;
    lowBalance: boolean;
  };
  ledger: { id: string; kind: 'top_up' | 'message'; eventType: EventType | null; status: string; credits: number; reference: string | null; createdAt: string }[];
  tariff: {
    version: string; effectiveAt: string; metaFeeCredits: number; providerFeeCredits: number; schoolimsFeeCredits: number;
    taxCredits: number; totalCredits: number; terms: string;
  } | null;
  ready: boolean;
}

interface Estimate { amountCredits: number; availableCredits: number; withinBudget: boolean }

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 4 });
const money = (value: number) => currency.format(value);
const decimalInput = /^\d{1,8}(\.\d{1,4})?$/;
const displayStatus = (value: string) => value.toLowerCase().replace(/_/g, ' ');

export default function WhatsAppPilotScreen() {
  const identity = usePrivacyIdentity();
  return (
    <PrivacyWorkspace header={<AdminHeader title="WhatsApp communication" showBackButton minimal />}>
      {identity && <WhatsAppPilot key={JSON.stringify(identity)} identity={identity} />}
    </PrivacyWorkspace>
  );
}

function WhatsAppPilot({ identity }: { identity: PrivacyIdentity }) {
  const [usage, setUsage] = useState<PilotUsage | null>(null);
  const [monthlyBudget, setMonthlyBudget] = useState('');
  const [lowBalance, setLowBalance] = useState('');
  const [eventType, setEventType] = useState<EventType>('ATTENDANCE_ABSENT');
  const [count, setCount] = useState('');
  const [estimate, setEstimate] = useState<Estimate | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    const result = await api.get<PilotUsage>(endpoint, undefined, privacyOptions(identity));
    setUsage(result);
    setEstimate(null);
    setMonthlyBudget(String(result.settings.monthlyBudgetCredits));
    setLowBalance(String(result.settings.lowBalanceCredits));
  }, [identity]);

  const run = useCallback(async (operation: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await operation();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'WhatsApp usage could not be loaded. Try again.');
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => { void run(refresh); }, [run, refresh]);

  function saveSettings(enabled: boolean) {
    void run(async () => {
      await api.put(`${endpoint}/settings`, {
        enabled,
        monthlyBudgetCredits: !enabled && usage?.settings.enabled ? usage.settings.monthlyBudgetCredits : Number(monthlyBudget),
        lowBalanceCredits: !enabled && usage?.settings.enabled ? usage.settings.lowBalanceCredits : Number(lowBalance),
      }, privacyOptions(identity));
      await refresh();
    });
  }

  function estimateUsage() {
    void run(async () => {
      const result = await api.post<Estimate>(`${endpoint}/estimate`, { eventType, count: Number(count) }, privacyOptions(identity));
      setEstimate(result);
    });
  }

  function exportRecords(section: 'portability' | 'ledger') {
    void run(() => downloadFile(`${endpoint}/${section}`, `school-whatsapp-${section}.json`, {
      discardTemporaryFile: true, transportIdentity: identity,
    }));
  }

  const settings = usage?.settings;
  const billing = usage?.billing;
  const tariff = usage?.tariff;
  const validBudget = decimalInput.test(monthlyBudget) && decimalInput.test(lowBalance);
  return (
    <>
      <PrivacyActions><PrivacyButton label="Refresh usage" onPress={() => void run(refresh)} disabled={busy} selected={false} /></PrivacyActions>
      {busy && <PrivacyLoading />}
      {error && <PrivacyText tone="error">{error}</PrivacyText>}
      {settings && <PrivacyPanel title="School WhatsApp number">
        <PrivacyText>{settings.phoneNumber ?? 'Waiting for school number setup'}</PrivacyText>
        <PrivacyText>{settings.enabled ? 'WhatsApp pilot enabled' : 'WhatsApp pilot paused'}</PrivacyText>
        <PrivacyText>{settings.schoolOwnsNumber ? 'School ownership verified' : 'School ownership verification pending'} · {settings.recoveryVerified ? 'Recovery verified' : 'Recovery verification pending'} · {settings.portabilityVerified ? 'Portability verified' : 'Portability test pending'}</PrivacyText>
        {!usage.ready && <PrivacyText>Provider setup, approved templates, tariff, and number checks are required before enabling the pilot.</PrivacyText>}
        <PrivacyField label="Monthly WhatsApp budget (₹)" value={monthlyBudget} onChangeText={setMonthlyBudget} keyboardType="decimal-pad" maxLength={13} />
        <PrivacyField label="Low balance alert threshold (₹)" value={lowBalance} onChangeText={setLowBalance} keyboardType="decimal-pad" maxLength={13} />
        <PrivacyActions>
          <PrivacyButton label="Save limits" disabled={busy || !validBudget} selected={false} onPress={() => saveSettings(settings.enabled)} />
          <PrivacyButton label={settings.enabled ? 'Pause WhatsApp' : 'Enable WhatsApp'}
            disabled={busy || (!settings.enabled && (!validBudget || !usage.ready || Number(monthlyBudget) <= 0))}
            onPress={() => saveSettings(!settings.enabled)} />
          {settings.phoneNumber && <PrivacyButton label="Download number and template records" selected={false} disabled={busy}
            onPress={() => exportRecords('portability')} />}
        </PrivacyActions>
      </PrivacyPanel>}
      {billing && <PrivacyPanel title="Prepaid credits">
        <PrivacyText>1 credit = ₹1. WhatsApp usage is billed separately from the SchoolIMS subscription.</PrivacyText>
        <PrivacyText>Available {money(billing.availableCredits)} · Reserved {money(billing.reservedCredits)}</PrivacyText>
        <PrivacyText>Prepaid balance {money(billing.balanceCredits)} · Settled this month {money(billing.spentThisMonthCredits)}</PrivacyText>
        {billing.lowBalance && <PrivacyText tone="status">Balance is below the alert threshold. Contact SchoolIMS to arrange a top-up.</PrivacyText>}
      </PrivacyPanel>}
      <PrivacyPanel title="WhatsApp tariff and estimate">
        {tariff ? <>
          <PrivacyText>Tariff {tariff.version} · Effective {new Date(tariff.effectiveAt).toLocaleDateString('en-IN')}</PrivacyText>
          <PrivacyText>Meta {money(tariff.metaFeeCredits)} · Provider {money(tariff.providerFeeCredits)} · SchoolIMS {money(tariff.schoolimsFeeCredits)} · Tax {money(tariff.taxCredits)}</PrivacyText>
          <PrivacyText>{money(tariff.totalCredits)} per billable message. {tariff.terms}</PrivacyText>
          <PrivacyActions>
            {(Object.keys(eventNames) as EventType[]).map((value) => <PrivacyButton key={value} label={eventNames[value]} selected={value === eventType}
              disabled={busy} onPress={() => { setEventType(value); setEstimate(null); }} />)}
          </PrivacyActions>
          <PrivacyField label="Number of opted-in recipients" value={count} onChangeText={(value) => { setCount(value); setEstimate(null); }} keyboardType="number-pad" maxLength={6} editable={!busy} />
          <PrivacyActions><PrivacyButton label="Estimate cost" disabled={busy || !/^\d{1,6}$/.test(count) || Number(count) < 1}
            onPress={estimateUsage} /></PrivacyActions>
          {estimate && <PrivacyText tone="status">Estimated {money(estimate.amountCredits)} · Available {money(estimate.availableCredits)} · {estimate.withinBudget ? 'Within limits' : 'Over budget or available balance'}</PrivacyText>}
        </> : <PrivacyText>Tariff approval pending.</PrivacyText>}
      </PrivacyPanel>
      {usage && <PrivacyPanel title="Recent credit activity">
        {!usage.ledger.length && <PrivacyText>No transactions yet.</PrivacyText>}
        {usage.ledger.length > 0 && <PrivacyActions><PrivacyButton label="Download recent ledger entries" selected={false} disabled={busy}
          onPress={() => exportRecords('ledger')} /></PrivacyActions>}
        {usage.ledger.map((row) => <PrivacyText key={`${row.kind}:${row.id}`}>
          {new Date(row.createdAt).toLocaleDateString('en-IN')} · {row.eventType ? eventNames[row.eventType] : 'Top-up'} · {displayStatus(row.status)} · {money(row.credits)}{row.reference ? ` · ${row.reference}` : ''}
        </PrivacyText>)}
      </PrivacyPanel>}
    </>
  );
}
