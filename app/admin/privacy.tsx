import React, { useCallback, useEffect, useState } from 'react';
import AdminHeader from '../../src/components/AdminHeader';
import {
  PrivacyActions, PrivacyButton, PrivacyField, PrivacyLoading, PrivacyPanel, PrivacyText, PrivacyWorkspace, usePrivacyIdentity,
} from '../../src/components/privacy/PrivacyWorkspace';
import {
  privacyService, type ConsentHistoryEvent, type ConsentPurpose, type GuardianPrivacy, type GuardianSubject,
  type ErasureOutcome, type PrivacyIdentity, type PrivacyLanguage, type PrivacyRequest, type PrivacyStudentResult, type RetentionRule,
} from '../../src/services/privacyService';
import PrivacyRegisters from '../../src/components/privacy/PrivacyRegisters';

const requestNames = { ACCESS: 'Data access', CORRECTION: 'Record correction', ERASURE: 'Deletion request', GRIEVANCE: 'Privacy grievance' };
const consentNames: Record<ConsentPurpose, string> = { CHILD_PROCESSING: 'Child data consent', WHATSAPP: 'WhatsApp messages' };
type ReviewDecision = 'IN_REVIEW' | 'COMPLETED' | 'DECLINED';

const requestStatusNames: Record<string, string> = {
  SUBMITTED: 'Submitted', OPEN: 'Submitted', IN_REVIEW: 'In review', COMPLETED: 'Completed', DECLINED: 'Declined',
};

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'The request could not be completed. Try again.';
}

export default function PrivacyAdminScreen() {
  const identity = usePrivacyIdentity();
  return (
    <PrivacyWorkspace header={<AdminHeader title="Privacy operations" showBackButton minimal />}>
      {identity && <React.Fragment key={JSON.stringify(identity)}>
        <RequestQueue identity={identity} />
        <GuardianDesk identity={identity} />
        <SchoolExport identity={identity} />
        <PrivacyRegisters identity={identity} />
      </React.Fragment>}
    </PrivacyWorkspace>
  );
}

function RequestQueue({ identity }: { identity: PrivacyIdentity }) {
  const [filter, setFilter] = useState<'OPEN' | 'IN_REVIEW' | 'COMPLETED' | 'DECLINED'>('OPEN');
  const [offset, setOffset] = useState(0);
  const [requests, setRequests] = useState<PrivacyRequest[]>([]);
  const [selected, setSelected] = useState<PrivacyRequest | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await privacyService.listRequests(identity, true, { status: filter, limit: 25, offset });
      setRequests(result.requests);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [filter, identity, offset]);

  useEffect(() => { void refresh(); }, [refresh]);

  return (
    <PrivacyPanel title="Privacy request queue">
      {error && <PrivacyText tone="error">{error}</PrivacyText>}
      {saved && <PrivacyText tone="status">Request updated.</PrivacyText>}
      <PrivacyActions>
        {(['OPEN', 'IN_REVIEW', 'COMPLETED', 'DECLINED'] as const).map((status) => <PrivacyButton key={status}
          label={requestStatusNames[status]} selected={status === filter} disabled={loading} onPress={() => {
            setSelected(null);
            setOffset(0);
            setFilter(status);
          }} />)}
      </PrivacyActions>
      <PrivacyActions><PrivacyButton label="Refresh requests" selected={false} disabled={loading} onPress={() => void refresh()} /></PrivacyActions>
      {loading && <PrivacyLoading />}
      {!loading && !error && requests.length === 0 && <PrivacyText>No requests for this school.</PrivacyText>}
      {requests.map((request) => (
        <PrivacyActions key={request.id}>
          <PrivacyButton selected={selected?.id === request.id} onPress={() => { setSelected(request); setSaved(false); }}
            label={`${requestNames[request.kind]} · ${request.student_name || request.requester_name || request.id} · ${requestStatusNames[request.status] ?? request.status}`} />
        </PrivacyActions>
      ))}
      {(offset > 0 || requests.length === 25) && <PrivacyActions>
        <PrivacyButton label="Previous page" disabled={loading || offset === 0} selected={false}
          onPress={() => { setSelected(null); setOffset(offset - 25); }} />
        <PrivacyButton label="Next page" disabled={loading || requests.length < 25} selected={false}
          onPress={() => { setSelected(null); setOffset(offset + 25); }} />
      </PrivacyActions>}
      {selected && <RequestReview key={`${selected.id}:${selected.updated_at}`} request={selected} identity={identity} onSaved={() => {
        setSelected(null);
        setSaved(true);
        void refresh();
      }} />}
    </PrivacyPanel>
  );
}

function RequestReview({ request, identity, onSaved }: { request: PrivacyRequest; identity: PrivacyIdentity; onSaved: () => void }) {
  const [resolution, setResolution] = useState('');
  const [verification, setVerification] = useState('');
  const [evidence, setEvidence] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [erasureReview, setErasureReview] = useState(request.erasure_review);

  async function save(status: ReviewDecision) {
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      await privacyService.reviewRequest(identity, request.id, {
        status, resolution: resolution.trim(), verificationReference: verification.trim() || undefined,
        evidenceReference: evidence.trim() || undefined,
        erasureEvidenceReference: request.kind === 'ERASURE' ? evidence.trim() || undefined : undefined,
      });
      onSaved();
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  const terminal = request.status === 'COMPLETED' || request.status === 'DECLINED';
  const inReview = request.status === 'IN_REVIEW';
  const erasure = request.kind === 'ERASURE';
  return (
    <PrivacyPanel title={requestNames[request.kind]}>
      <PrivacyText>{new Date(request.created_at).toLocaleDateString('en-IN')} · {requestStatusNames[request.status] ?? request.status}</PrivacyText>
      {request.due_at && <PrivacyText>Target response {new Date(request.due_at).toLocaleDateString('en-IN')}</PrivacyText>}
      <PrivacyText>{request.description}</PrivacyText>
      {request.resolution && <PrivacyText>{request.resolution}</PrivacyText>}
      {error && <PrivacyText tone="error">{error}</PrivacyText>}
      {!terminal && <>
        {request.authority_verified ? <PrivacyText>Requester authority verified.</PrivacyText> :
          <PrivacyField label="Requester authority verification reference" value={verification} onChangeText={setVerification} maxLength={200} />}
        {inReview && erasure && request.authority_verified && <ErasureReview identity={identity} request={request}
          outcome={erasureReview} updateOutcome={setErasureReview} />}
        <PrivacyField label={inReview ? 'Outcome shared with the requester' : 'Review update shared with the requester'} value={resolution} onChangeText={setResolution} multiline maxLength={1000} />
        {inReview && <PrivacyField label="Completion evidence reference" value={evidence} onChangeText={setEvidence} maxLength={200} />}
        <PrivacyActions>
          {inReview ? <>
            <PrivacyButton label="Record completion" disabled={busy || !resolution.trim() || !evidence.trim() || (erasure && erasureReview !== 'ELIGIBLE')}
              onPress={() => void save('COMPLETED')} />
            <PrivacyButton label="Record decline" selected={false} disabled={busy || !resolution.trim()} onPress={() => void save('DECLINED')} />
          </> : <PrivacyButton label="Start verified review" disabled={busy || !verification.trim()} onPress={() => void save('IN_REVIEW')} />}
        </PrivacyActions>
      </>}
    </PrivacyPanel>
  );
}

function ErasureReview({ identity, request, outcome, updateOutcome }: {
  identity: PrivacyIdentity; request: PrivacyRequest; outcome: ErasureOutcome | null | undefined;
  updateOutcome: (outcome: ErasureOutcome) => void;
}) {
  const [rules, setRules] = useState<RetentionRule[]>([]);
  const [selectedRules, setSelectedRules] = useState<string[]>([]);
  const [fullApproval, setFullApproval] = useState(false);
  const [financeApproval, setFinanceApproval] = useState(false);
  const [recordedFullApproval, setRecordedFullApproval] = useState(request.database_purge_approved ?? false);
  const [recordedFinanceApproval, setRecordedFinanceApproval] = useState(request.finance_purge_approved ?? false);
  const [reference, setReference] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [includeFees, setIncludeFees] = useState(false);
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof privacyService.purgePreview>>['preview'] | null>(null);
  const [purged, setPurged] = useState(request.database_purged ?? false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void privacyService.retentionRules(identity).then(({ rules }) => setRules(rules)).catch((error) => setError(errorMessage(error)));
  }, [identity]);

  async function loadPreview() {
    setError('');
    setPreview(null);
    setIncludeFees(false);
    setConfirmation('');
    setBusy(true);
    try {
      const result = await privacyService.purgePreview(identity, request.id);
      setPreview(result.preview);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function save(decision: ErasureOutcome) {
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const databasePurgeApproved = decision === 'ELIGIBLE' && fullApproval;
      const financePurgeApproved = databasePurgeApproved && financeApproval;
      await privacyService.reviewErasure(identity, request.id, {
        outcome: decision, reviewReference: reference.trim(), retentionRuleIds: decision === 'ELIGIBLE' ? selectedRules : [],
        databasePurgeApproved, financePurgeApproved,
      });
      updateOutcome(decision);
      setRecordedFullApproval(databasePurgeApproved);
      setRecordedFinanceApproval(financePurgeApproved);
      setPreview(null);
      setFeedback('Retention review recorded.');
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function purge() {
    if (!preview || !recordedFullApproval || confirmation !== 'ERASE' || busy || (preview.has_fee_records && (!recordedFinanceApproval || !includeFees))) return;
    setBusy(true);
    setError('');
    try {
      const result = await privacyService.purgeStudent(identity, request.id, includeFees);
      setPurged(result.databasePurged);
      if (result.databasePurged) setFeedback(`Database erasure recorded. Verify external copies${result.authFollowUp ? ` and ${result.authFollowUp} identity account cleanup item(s)` : ''} before completing the request.`);
      setConfirmation('');
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <PrivacyPanel title="Retention and erasure review">
      <PrivacyText>{outcome ? `Latest decision: ${outcome.toLowerCase()}.` : 'Review the school’s approved retention rules and any legal holds.'}</PrivacyText>
      {feedback && <PrivacyText tone="status">{feedback}</PrivacyText>}
      {error && <PrivacyText tone="error">{error}</PrivacyText>}
      {!purged && <>
        <PrivacyField label="Retention review reference" value={reference} onChangeText={setReference} maxLength={200} />
        {rules.map((rule) => <PrivacyButton key={rule.id} label={`${rule.category.replace(/_/g, ' ')} · ${rule.retention_period}`}
          selected={selectedRules.includes(rule.id)} disabled={busy} onPress={() => setSelectedRules((current) =>
            current.includes(rule.id) ? current.filter((id) => id !== rule.id) : [...current, rule.id])} />)}
        {request.student_id && <PrivacyActions>
          <PrivacyButton label="Review permits full database erasure" selected={fullApproval} disabled={busy}
            onPress={() => { setFullApproval(!fullApproval); setFinanceApproval(false); }} />
          {fullApproval && <PrivacyButton label="Review also permits financial record erasure" selected={financeApproval} disabled={busy}
            onPress={() => setFinanceApproval(!financeApproval)} />}
        </PrivacyActions>}
        <PrivacyActions>
          <PrivacyButton label="Record eligibility" disabled={busy || !reference.trim() || selectedRules.length === 0} onPress={() => void save('ELIGIBLE')} />
          <PrivacyButton label="Record legal hold" selected={false} disabled={busy || !reference.trim()} onPress={() => void save('HOLD')} />
          <PrivacyButton label="Record retained data" selected={false} disabled={busy || !reference.trim()} onPress={() => void save('RETAIN')} />
        </PrivacyActions>
      </>}
      {purged && <PrivacyText>Database erasure recorded. Check external copies and identity cleanup before submitting completion evidence.</PrivacyText>}
      {!purged && outcome === 'ELIGIBLE' && !recordedFullApproval && <PrivacyText>Use school-approved procedures for the eligible portions of this request.</PrivacyText>}
      {!purged && outcome === 'ELIGIBLE' && request.student_id && recordedFullApproval && <>
        <PrivacyText>Database erasure is permanent. Include financial records only if the approved retention review explicitly allows it.</PrivacyText>
        <PrivacyActions><PrivacyButton label="Preview database erasure" selected={false} disabled={busy} onPress={() => void loadPreview()} /></PrivacyActions>
        {preview && <>
          {preview.has_fee_records && <>
            <PrivacyText>Financial data in scope: {preview.fee_record_count} fee records, {preview.receipt_count} receipts, {preview.payment_transaction_count} payment transactions.</PrivacyText>
            {recordedFinanceApproval
              ? <PrivacyActions><PrivacyButton label="Confirm eligible financial records may be erased" selected={includeFees} disabled={busy} onPress={() => setIncludeFees(!includeFees)} /></PrivacyActions>
              : <PrivacyText>These records require separate financial erasure approval. Use the approved selective process if the records must be retained.</PrivacyText>}
          </>}
          <PrivacyField label="Type ERASE to confirm database erasure" value={confirmation} onChangeText={setConfirmation} autoCapitalize="characters" maxLength={5} />
          <PrivacyActions><PrivacyButton label="Erase eligible database records" disabled={busy || confirmation !== 'ERASE' || (preview.has_fee_records && (!recordedFinanceApproval || !includeFees))} onPress={() => void purge()} /></PrivacyActions>
        </>}
      </>}
    </PrivacyPanel>
  );
}

function GuardianDesk({ identity }: { identity: PrivacyIdentity }) {
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState<PrivacyStudentResult[] | null>(null);
  const [student, setStudent] = useState<PrivacyStudentResult | null>(null);
  const [details, setDetails] = useState<{guardians: GuardianSubject[]; notices: GuardianPrivacy['notices']; whatsappEnabled: boolean} | null>(null);
  const [language, setLanguage] = useState<PrivacyLanguage>('en');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function search() {
    setError('');
    setBusy(true);
    setStudent(null);
    setDetails(null);
    setMatches(null);
    try {
      const { students } = await privacyService.searchStudents(identity, query.trim());
      setMatches(students);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function openStudent(activeStudent: PrivacyStudentResult) {
    setStudent(activeStudent);
    setDetails(null);
    setError('');
    setBusy(true);
    try {
      setDetails(await privacyService.guardiansForStudent(identity, activeStudent.id));
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <PrivacyPanel title="School-assisted guardian consent">
      <PrivacyField label="Student name or admission number" value={query} onChangeText={setQuery} maxLength={100} />
      <PrivacyActions><PrivacyButton label="Find student" disabled={busy || !query.trim()} onPress={() => void search()} /></PrivacyActions>
      {error && <PrivacyText tone="error">{error}</PrivacyText>}
      {matches?.length === 0 && <PrivacyText>No matching students.</PrivacyText>}
      {matches?.map((candidate) => (
        <PrivacyActions key={candidate.id}>
          <PrivacyButton label={`${candidate.display_name} · ${candidate.admission_no}`}
            selected={candidate.id === student?.id} disabled={busy} onPress={() => void openStudent(candidate)} />
        </PrivacyActions>
      ))}
      {details?.guardians.length === 0 && <PrivacyText>No legal guardian is linked to this student.</PrivacyText>}
      {student && details?.guardians.length ? <>
        <PrivacyActions>
          <PrivacyButton label="English notice" selected={language === 'en'} onPress={() => setLanguage('en')} />
          <PrivacyButton label="తెలుగు ప్రకటన" selected={language === 'te'} onPress={() => setLanguage('te')} />
        </PrivacyActions>
        {details.guardians.map((guardian) => <GuardianRecord key={guardian.id} identity={identity} student={student} guardian={guardian}
          language={language} notices={details.notices} whatsappEnabled={details.whatsappEnabled} onSaved={() => void openStudent(student)} />)}
      </> : null}
    </PrivacyPanel>
  );
}

function GuardianRecord({ identity, student, guardian, language, notices, whatsappEnabled, onSaved }: {
  identity: PrivacyIdentity; student: PrivacyStudentResult; guardian: GuardianSubject; language: PrivacyLanguage;
  notices: GuardianPrivacy['notices']; whatsappEnabled: boolean; onSaved: () => void;
}) {
  const [reference, setReference] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<ConsentHistoryEvent[] | null>(null);
  const ids = { studentId: student.id, parentId: guardian.id };

  async function save(purpose?: ConsentPurpose, phoneVerified = false) {
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      if (!purpose) {
        await privacyService.verifyGuardian(identity, { ...ids, verificationReference: reference.trim(), phoneVerified });
      } else {
        await privacyService.assistedConsent(identity, {
          ...ids, purpose, language, noticeVersion: notices[purpose].version,
          action: guardian.consents[purpose]?.active ? 'WITHDRAW' : 'GRANT',
        });
      }
      onSaved();
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function openHistory() {
    setError('');
    setBusy(true);
    try {
      const { events } = await privacyService.consentHistory(identity, ids.studentId, ids.parentId);
      setHistory(events);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <PrivacyPanel title={guardian.name}>
      {guardian.phone && <PrivacyText>{guardian.phone}</PrivacyText>}
      <PrivacyText>{guardian.verified ? 'Guardian authority verified.' : 'Verify adulthood and authority for this student.'} {guardian.phoneVerified ? 'Phone control verified.' : 'Verify phone control before enabling WhatsApp.'}</PrivacyText>
      {error && <PrivacyText tone="error">{error}</PrivacyText>}
      {(!guardian.verified || (whatsappEnabled && !guardian.phoneVerified)) && <>
        <PrivacyField label="Verification reference" value={reference} onChangeText={setReference} maxLength={200} />
        <PrivacyActions>
          {!guardian.verified && <PrivacyButton label="Record guardian verification" disabled={busy || !reference.trim()} onPress={() => void save()} />}
          {guardian.phone && whatsappEnabled && <PrivacyButton label="Record guardian and phone verification" disabled={busy || !reference.trim()}
            onPress={() => void save(undefined, true)} />}
        </PrivacyActions>
      </>}
      {(Object.keys(consentNames) as ConsentPurpose[]).map((purpose) => {
        const active = guardian.consents[purpose]?.active;
        const eligible = guardian.verified && (purpose === 'CHILD_PROCESSING' ? guardian.childEligible : whatsappEnabled && guardian.phoneVerified);
        if (!eligible && !active) return null;
        return (
          <PrivacyPanel key={purpose} title={consentNames[purpose]}>
            <PrivacyText>{notices[purpose].text[language]}</PrivacyText>
            <PrivacyActions><PrivacyButton label={active ? 'Record requested withdrawal' : 'Record guardian’s explicit agreement'}
              disabled={busy} onPress={() => void save(purpose)} /></PrivacyActions>
          </PrivacyPanel>
        );
      })}
      <PrivacyActions><PrivacyButton label={history ? 'Hide consent history' : 'View consent history'} selected={false} disabled={busy}
        onPress={() => history ? setHistory(null) : void openHistory()} /></PrivacyActions>
      {history?.length === 0 && <PrivacyText>No consent events recorded.</PrivacyText>}
      {history?.map((event) => <PrivacyPanel title={`${consentNames[event.purpose]} · ${event.action === 'GRANT' ? 'Granted' : 'Withdrawn'}`} key={event.id}>
        <PrivacyText>{new Date(event.created_at).toLocaleString('en-IN')} · {event.language.toUpperCase()} · {event.notice_version}</PrivacyText>
        <PrivacyText>{event.notice_text}</PrivacyText>
        {event.verification_reference && <PrivacyText>Verification reference {event.verification_reference}</PrivacyText>}
      </PrivacyPanel>)}
    </PrivacyPanel>
  );
}

function SchoolExport({ identity }: { identity: PrivacyIdentity }) {
  const [reference, setReference] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function download() {
    setError('');
    setBusy(true);
    try {
      await privacyService.exportSchool(identity, reference.trim());
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <PrivacyPanel title="School-authorized core records export">
      <PrivacyText>The download contains core records and document metadata. Ask the school office to coordinate attachment files and a full exit export. Save the time-limited download to an approved school location.</PrivacyText>
      <PrivacyField label="School authorization reference" value={reference} onChangeText={setReference} maxLength={200} />
      {error && <PrivacyText tone="error">{error}</PrivacyText>}
      <PrivacyActions><PrivacyButton label={busy ? 'Preparing export…' : 'Download school export'} disabled={busy || !reference.trim()} onPress={() => void download()} /></PrivacyActions>
    </PrivacyPanel>
  );
}
