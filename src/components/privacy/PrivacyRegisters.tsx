import React, { useCallback, useEffect, useState } from 'react';
import { privacyService, type PrivacyIdentity, type ProcessorDisclosure, type ProcessorRole, type RetentionRule } from '../../services/privacyService';
import { PrivacyActions, PrivacyButton, PrivacyField, PrivacyPanel, PrivacyText } from './PrivacyWorkspace';

type Register = 'Retention' | 'Processors' | 'Incidents';
const registers: Register[] = ['Retention', 'Processors', 'Incidents'];
const processorRoles: Record<ProcessorRole, string> = {
  PROCESSOR: 'Processor', SUBPROCESSOR: 'Subprocessor', INDEPENDENT_FIDUCIARY: 'Independent fiduciary',
};

export default function PrivacyRegisters({ identity }: { identity: PrivacyIdentity }) {
  const [register, setRegister] = useState<Register | null>(null);
  return (
    <PrivacyPanel title="Privacy registers">
      <PrivacyActions>{registers.map((name) => <PrivacyButton key={name} label={name} selected={register === name}
        onPress={() => setRegister(register === name ? null : name)} />)}</PrivacyActions>
      {register === 'Retention' && <Retention identity={identity} />}
      {register === 'Processors' && <Processors identity={identity} />}
      {register === 'Incidents' && <Incidents identity={identity} />}
    </PrivacyPanel>
  );
}

function useRegisterAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = useCallback(async (operation: () => Promise<void>) => {
    setError('');
    setBusy(true);
    try {
      await operation();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not update the register. Try again.');
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, run };
}

const emptyRule = { category: '', trigger: '', period: '', justification: '', reviewReference: '' };

function Retention({ identity }: { identity: PrivacyIdentity }) {
  const [rules, setRules] = useState<RetentionRule[] | null>(null);
  const [draft, setDraft] = useState(emptyRule);
  const { busy, error, run } = useRegisterAction();
  const load = useCallback(async () => setRules((await privacyService.retentionRules(identity)).rules), [identity]);
  useEffect(() => { void run(load); }, [load, run]);

  function save() {
    void run(async () => {
      const { category, ...rule } = draft;
      await privacyService.saveRetentionRule(identity, category.trim(), rule);
      setDraft(emptyRule);
      await load();
    });
  }

  return (
    <>
      <PrivacyText>Use the approved school policy and record its reference before marking a data category eligible for erasure.</PrivacyText>
      {error && <PrivacyText tone="error">{error}</PrivacyText>}
      {rules?.length === 0 && <PrivacyText>No approved rules have been recorded.</PrivacyText>}
      {rules?.map((rule) => <PrivacyButton key={rule.id} selected={false} disabled={busy}
        label={`${rule.category.replace(/_/g, ' ')} · ${rule.retention_period}`}
        onPress={() => setDraft({ category: rule.category, reviewReference: '', trigger: rule.retention_trigger, period: rule.retention_period, justification: rule.justification })} />)}
      <PrivacyField label="Data category (lowercase and underscores)" value={draft.category} onChangeText={(category) => setDraft({ ...draft, category })} autoCapitalize="none" maxLength={60} />
      <PrivacyField label="Retention trigger" value={draft.trigger} onChangeText={(trigger) => setDraft({ ...draft, trigger })} maxLength={200} />
      <PrivacyField label="Retention period" value={draft.period} onChangeText={(period) => setDraft({ ...draft, period })} maxLength={200} />
      <PrivacyField label="Retention justification" value={draft.justification} onChangeText={(justification) => setDraft({ ...draft, justification })} multiline maxLength={1000} />
      <PrivacyField label="Policy approval reference" value={draft.reviewReference} onChangeText={(reviewReference) => setDraft({ ...draft, reviewReference })} maxLength={200} />
      <PrivacyActions><PrivacyButton label="Record approved rule" disabled={busy || !Object.values(draft).every((entry) => entry.trim())}
        onPress={save} /></PrivacyActions>
    </>
  );
}

const emptyDisclosure = { key: '', legalEntity: '', service: '', dataCategories: '', processingLocation: '', retention: '', changeContact: '' };
const disclosureFields: Record<keyof typeof emptyDisclosure, string> = {
  key: 'Disclosure key (for example, hosting)', legalEntity: 'Legal entity', service: 'Service and purpose',
  dataCategories: 'Data categories', processingLocation: 'Processing location', retention: 'Retention terms', changeContact: 'Public change or privacy contact',
};

function Processors({ identity }: { identity: PrivacyIdentity }) {
  const [processors, setProcessors] = useState<ProcessorDisclosure[] | null>(null);
  const [draft, setDraft] = useState(emptyDisclosure);
  const [role, setRole] = useState<ProcessorRole>('PROCESSOR');
  const [history, setHistory] = useState(false);
  const { busy, error, run } = useRegisterAction();
  const load = useCallback(async () => setProcessors((await privacyService.processors(identity, true, history)).processors), [identity, history]);
  useEffect(() => { void run(load); }, [load, run]);

  function save(status: 'ACTIVE' | 'RETIRED') {
    void run(async () => {
      const { key, ...disclosure } = draft;
      await privacyService.saveProcessor(identity, key.trim(), { ...disclosure, role, status });
      setDraft(emptyDisclosure);
      await load();
    });
  }

  const valid = Object.values(draft).every((entry) => entry.trim());
  return (
    <>
      {error && <PrivacyText tone="error">{error}</PrivacyText>}
      <PrivacyActions>
        <PrivacyButton label="Current disclosures" disabled={busy} selected={!history} onPress={() => setHistory(false)} />
        <PrivacyButton label="Change history" disabled={busy} selected={history} onPress={() => setHistory(true)} />
      </PrivacyActions>
      {processors?.length === 0 && <PrivacyText>No disclosures have been recorded.</PrivacyText>}
      {processors?.map((processor) => <PrivacyPanel key={processor.id} title={processor.legal_entity}>
        <PrivacyText>{processorRoles[processor.role]} · {processor.service}{processor.status ? ` · ${processor.status.toLowerCase()}` : ''}</PrivacyText>
        <PrivacyText>{processor.data_categories} · {processor.processing_location}</PrivacyText>
        <PrivacyText>{processor.retention} · {processor.change_contact}</PrivacyText>
        <PrivacyText>Disclosed {new Date(processor.disclosure_date).toLocaleDateString('en-IN')}</PrivacyText>
        {!history && <PrivacyActions><PrivacyButton label="Prepare an update" selected={false} disabled={busy} onPress={() => {
          setRole(processor.role);
          setDraft({ key: processor.processor_key, legalEntity: processor.legal_entity, service: processor.service,
            dataCategories: processor.data_categories, processingLocation: processor.processing_location,
            retention: processor.retention, changeContact: processor.change_contact });
        }} /></PrivacyActions>}
      </PrivacyPanel>)}
      {!history && <>
        <PrivacyActions>{(Object.keys(processorRoles) as ProcessorRole[]).map((value) => <PrivacyButton key={value}
          label={processorRoles[value]} selected={role === value} onPress={() => setRole(value)} />)}</PrivacyActions>
        {(Object.keys(disclosureFields) as (keyof typeof emptyDisclosure)[]).map((field) => <PrivacyField key={field}
          label={disclosureFields[field]} value={draft[field]} onChangeText={(value) => setDraft({ ...draft, [field]: value })}
          maxLength={field === 'dataCategories' || field === 'retention' ? 1000 : 200} />)}
        <PrivacyActions>
          <PrivacyButton label="Publish disclosure" disabled={busy || !valid} onPress={() => save('ACTIVE')} />
          <PrivacyButton label="Retire disclosure" selected={false} disabled={busy || !valid || !processors?.some((processor) => processor.processor_key === draft.key.trim())}
            onPress={() => save('RETIRED')} />
        </PrivacyActions>
      </>}
    </>
  );
}

function Incidents({ identity }: { identity: PrivacyIdentity }) {
  const [incidents, setIncidents] = useState<Awaited<ReturnType<typeof privacyService.incidents>>['incidents'] | null>(null);
  const [reference, setReference] = useState('');
  const [awarenessAt, setAwarenessAt] = useState('');
  const { busy, error, run } = useRegisterAction();
  const load = useCallback(async () => setIncidents((await privacyService.incidents(identity)).incidents), [identity]);
  useEffect(() => { void run(load); }, [load, run]);

  return (
    <>
      <PrivacyText>Use the restricted incident case for evidence, escalation and notifications. Record the case reference and when the school became aware.</PrivacyText>
      {error && <PrivacyText tone="error">{error}</PrivacyText>}
      {incidents?.length === 0 && <PrivacyText>No incident records.</PrivacyText>}
      {incidents?.map((incident) => <PrivacyText key={incident.id}>{incident.reference} · {new Date(incident.awareness_at).toLocaleString('en-IN')}</PrivacyText>)}
      <PrivacyField label="Incident case reference" value={reference} onChangeText={setReference} maxLength={200} />
      <PrivacyField label="Awareness timestamp with time zone" value={awarenessAt} onChangeText={setAwarenessAt} maxLength={50} autoCapitalize="none"
        placeholder="2026-12-07T10:30:00+05:30" />
      <PrivacyActions><PrivacyButton label="Record awareness" disabled={busy || !reference.trim() || !awarenessAt.trim()}
        onPress={() => void run(async () => {
          await privacyService.recordIncident(identity, { reference: reference.trim(), awarenessAt: awarenessAt.trim() });
          setReference('');
          setAwarenessAt('');
          await load();
        })} /></PrivacyActions>
    </>
  );
}
