import { localizedLabels } from '../../config/regionalText';
import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../hooks/useAuth';
import {
  privacyService, type ConsentEvent, type ConsentPurpose, type GuardianPrivacy, type GuardianSubject,
  type PrivacyIdentity, type PrivacyId, type PrivacyLanguage, type PrivacyRequest, type ProcessorDisclosure, type RequestKind,
} from '../../services/privacyService';
import { isTelugu } from '../../utils/lang';
import StaffHeader from '../StaffHeader';
import StudentHeader from '../StudentHeader';
import {
  PrivacyActions, PrivacyButton, PrivacyField, PrivacyLoading, PrivacyPanel, PrivacyText, PrivacyWorkspace, usePrivacyIdentity,
} from './PrivacyWorkspace';

const copy = {
  en: {
    title: 'Privacy and consent',
    CHILD_PROCESSING: 'Child data consent',
    WHATSAPP: 'WhatsApp messages',
    ACCESS: 'Access my data',
    CORRECTION: 'Correct data',
    ERASURE: 'Request deletion',
    GRIEVANCE: 'Raise a privacy concern',
    SUBMITTED: 'Submitted', OPEN: 'Submitted', IN_REVIEW: 'In review', COMPLETED: 'Completed', DECLINED: 'Declined',
    agree: 'I agree', withdraw: 'Withdraw consent', active: 'Consent recorded', inactive: 'Consent required',
    verify: 'Contact the school office to verify your relationship and phone number.',
    whatHappened: 'Describe your request. Keep identity documents and identification numbers out of this form.',
    requests: 'My privacy requests', newRequest: 'New privacy request', requestFor: 'Whose data is this about?',
    self: 'Myself', submit: 'Submit request', empty: 'You have no privacy requests.', refresh: 'Refresh',
    help: 'For help with consent or a request, contact your school office.',
    loadError: 'Could not load privacy information. Try refreshing.', updateError: 'Could not save the change. Refresh and try again.',
    saved: 'Consent saved.', submitted: 'Your request was sent to the school.',
    suppliers: 'Service provider disclosures', noSuppliers: 'The school has yet to publish its disclosures. Contact the school office for details.',
  },
  te: {
    title: 'గోప్యత మరియు సమ్మతి',
    CHILD_PROCESSING: 'విద్యార్థి డేటాకు సమ్మతి',
    WHATSAPP: 'WhatsApp సందేశాలు',
    ACCESS: 'నా డేటాను పొందండి',
    CORRECTION: 'డేటాను సరిచేయండి',
    ERASURE: 'డేటా తొలగింపు కోరండి',
    GRIEVANCE: 'గోప్యత ఫిర్యాదు చేయండి',
    SUBMITTED: 'సమర్పించారు', OPEN: 'సమర్పించారు', IN_REVIEW: 'పరిశీలనలో ఉంది', COMPLETED: 'పూర్తయింది', DECLINED: 'తిరస్కరించారు',
    agree: 'నేను అంగీకరిస్తున్నాను', withdraw: 'సమ్మతిని ఉపసంహరించండి', active: 'సమ్మతి నమోదైంది', inactive: 'సమ్మతి అవసరం',
    verify: 'మీ సంబంధాన్ని, ఫోన్ నంబర్‌ను ధృవీకరించడానికి పాఠశాల కార్యాలయాన్ని సంప్రదించండి.',
    whatHappened: 'మీ అభ్యర్థనను వివరించండి. గుర్తింపు పత్రాలు లేదా వాటి నంబర్లను ఈ ఫారంలో ఇవ్వవద్దు.',
    requests: 'నా గోప్యత అభ్యర్థనలు', newRequest: 'కొత్త గోప్యత అభ్యర్థన', requestFor: 'ఇది ఎవరి డేటాకు సంబంధించినది?',
    self: 'నా డేటా', submit: 'అభ్యర్థనను పంపండి', empty: 'మీకు గోప్యత అభ్యర్థనలు లేవు.', refresh: 'మళ్లీ లోడ్ చేయండి',
    help: 'సమ్మతి లేదా అభ్యర్థన కోసం సహాయం కావాలంటే పాఠశాల కార్యాలయాన్ని సంప్రదించండి.',
    loadError: 'గోప్యత వివరాలను లోడ్ చేయలేకపోయాము. మళ్లీ ప్రయత్నించండి.', updateError: 'మార్పును సేవ్ చేయలేకపోయాము. మళ్లీ ప్రయత్నించండి.',
    saved: 'సమ్మతి నమోదైంది.', submitted: 'మీ అభ్యర్థన పాఠశాలకు పంపబడింది.',
    suppliers: 'సేవా సంస్థల వివరాలు', noSuppliers: 'పాఠశాల ఇంకా సేవా సంస్థల వివరాలను ప్రచురించలేదు. వివరాలకు పాఠశాల కార్యాలయాన్ని సంప్రదించండి.',
  },
};

const purposes: ConsentPurpose[] = ['CHILD_PROCESSING', 'WHATSAPP'];
const kinds: RequestKind[] = ['ACCESS', 'CORRECTION', 'ERASURE', 'GRIEVANCE'];

export default function FamilyPrivacy({ staff = false }: { staff?: boolean }) {
  const { i18n } = useTranslation();
  const { isStudent } = useAuth();
  const identity = usePrivacyIdentity();
  const language = isTelugu(i18n.language) ? 'te' : 'en';
  const title = localizedLabels(copy[language], i18n.language).title;
  const header = staff
    ? <StaffHeader title={title} showBackButton minimal />
    : <StudentHeader title={title} showBackButton showSettingsButton={false} />;
  return (
    <PrivacyWorkspace header={header}>
      {identity && <PrivacyDetails key={JSON.stringify(identity)} identity={identity} isFamily={isStudent} language={language} />}
    </PrivacyWorkspace>
  );
}

function PrivacyDetails({ identity, isFamily, language }: { identity: PrivacyIdentity; isFamily: boolean; language: PrivacyLanguage }) {
  const { i18n } = useTranslation();
  const labels = localizedLabels(copy[language], i18n.language);
  const [guardian, setGuardian] = useState<GuardianPrivacy | null>(null);
  const [requests, setRequests] = useState<PrivacyRequest[] | null>(null);
  const [studentId, setStudentId] = useState<PrivacyId | null>();
  const [kind, setKind] = useState<RequestKind>('ACCESS');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<'loadError' | 'updateError' | null>(null);
  const [feedback, setFeedback] = useState<'saved' | 'submitted' | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [guardianResult, requestsResult] = await Promise.allSettled([
      isFamily ? privacyService.guardian(identity) : Promise.resolve(null), privacyService.listRequests(identity),
    ]);
    if (guardianResult.status === 'fulfilled') {
      setGuardian(guardianResult.value);
      const students = guardianResult.value?.students ?? [];
      setStudentId((current) => current === null || students.some((student) => student.id === current) ? current : students[0]?.id);
    }
    if (requestsResult.status === 'fulfilled') setRequests(requestsResult.value.requests);
    if (guardianResult.status === 'rejected' || requestsResult.status === 'rejected') setError('loadError');
    setLoading(false);
  }, [identity, isFamily]);

  useEffect(() => { void load(); }, [load]);

  async function changeConsent(student: GuardianSubject, purpose: ConsentPurpose, event: ConsentEvent | null) {
    const noticeVersion = guardian?.notices[purpose].version;
    if (!noticeVersion || busy) return;
    setFeedback(null);
    setError(null);
    setBusy(true);
    try {
      await privacyService.consent(identity, { studentId: student.id, purpose, action: event?.active ? 'WITHDRAW' : 'GRANT', noticeVersion, language });
      setFeedback('saved');
      await load();
    } catch {
      setError('updateError');
    } finally {
      setBusy(false);
    }
  }

  async function submitRequest() {
    if (busy || !description.trim()) return;
    setFeedback(null);
    setError(null);
    setBusy(true);
    try {
      await privacyService.createRequest(identity, { studentId: studentId ?? undefined, kind, description: description.trim() });
      setDescription('');
      setFeedback('submitted');
      await load();
    } catch {
      setError('updateError');
    } finally {
      setBusy(false);
    }
  }

  const students = guardian?.students ?? [];
  return (
    <>
      <PrivacyText>{labels.help}</PrivacyText>
      {error && <PrivacyText tone="error">{labels[error]}</PrivacyText>}
      {feedback && <PrivacyText tone="status">{labels[feedback]}</PrivacyText>}
      <PrivacyActions><PrivacyButton label={labels.refresh} selected={false} disabled={busy || loading} onPress={() => void load()} /></PrivacyActions>
      {loading && <PrivacyLoading />}
      {guardian && students.map((student) => (
        <React.Fragment key={student.id}>
          {purposes.map((purpose) => {
            const event = student.consents[purpose];
            if (purpose === 'WHATSAPP' && !guardian.whatsappEnabled && !event?.active) return null;
            if (purpose === 'CHILD_PROCESSING' && !student.childEligible && !event?.active) return null;
            const grantEligible = student.verified && (purpose === 'CHILD_PROCESSING' ? student.childEligible : student.phoneVerified);
            return (
              <PrivacyPanel key={purpose} title={`${student.name} · ${labels[purpose]}`}>
                <PrivacyText>{guardian.notices[purpose].text[language]}</PrivacyText>
                {purpose === 'WHATSAPP' && student.verified && student.phone && <PrivacyText>{student.phone}</PrivacyText>}
                <PrivacyText>{labels[event?.active ? 'active' : 'inactive']}</PrivacyText>
                {!grantEligible && !event?.active && <PrivacyText>{labels.verify}</PrivacyText>}
                <PrivacyActions>
                  <PrivacyButton label={event?.active ? labels.withdraw : labels.agree} disabled={busy || loading || (!grantEligible && !event?.active)}
                    onPress={() => void changeConsent(student, purpose, event)} />
                </PrivacyActions>
              </PrivacyPanel>
            );
          })}
        </React.Fragment>
      ))}
      <PrivacyPanel title={labels.newRequest}>
        {students.length > 0 && <>
          <PrivacyText>{labels.requestFor}</PrivacyText>
          <PrivacyActions>
            <PrivacyButton label={labels.self} selected={studentId == null} onPress={() => setStudentId(null)} />
            {students.map((student) => <PrivacyButton key={student.id} label={student.name} selected={studentId === student.id} onPress={() => setStudentId(student.id)} />)}
          </PrivacyActions>
        </>}
        <PrivacyActions>
          {kinds.map((option) => <PrivacyButton key={option} label={labels[option]} selected={option === kind} onPress={() => setKind(option)} />)}
        </PrivacyActions>
        <PrivacyField label={labels.whatHappened} value={description} onChangeText={setDescription} multiline maxLength={1000} />
        <PrivacyActions><PrivacyButton label={labels.submit} disabled={busy || loading || !description.trim()} onPress={() => void submitRequest()} /></PrivacyActions>
      </PrivacyPanel>
      <PrivacyPanel title={labels.requests}>
        {requests?.length === 0 && <PrivacyText>{labels.empty}</PrivacyText>}
        {requests?.map((request) => (
          <ViewRequest key={request.id} request={request} labels={labels} language={language} />
        ))}
      </PrivacyPanel>
      <SupplierDisclosures identity={identity} labels={labels} />
    </>
  );
}

function SupplierDisclosures({ identity, labels }: { identity: PrivacyIdentity; labels: typeof copy.en }) {
  const [suppliers, setSuppliers] = useState<ProcessorDisclosure[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function load() {
    setBusy(true);
    setError(false);
    try {
      setSuppliers((await privacyService.processors(identity, false)).processors);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <PrivacyPanel title={labels.suppliers}>
      <PrivacyActions><PrivacyButton label={suppliers ? labels.refresh : labels.suppliers} selected={false} disabled={busy} onPress={() => void load()} /></PrivacyActions>
      {error && <PrivacyText tone="error">{labels.loadError}</PrivacyText>}
      {suppliers?.length === 0 && <PrivacyText>{labels.noSuppliers}</PrivacyText>}
      {suppliers?.map((supplier) => <PrivacyPanel key={supplier.id} title={supplier.legal_entity}>
        <PrivacyText>{supplier.service} · {supplier.data_categories} · {supplier.processing_location}</PrivacyText>
        <PrivacyText>{supplier.retention} · {supplier.change_contact}</PrivacyText>
      </PrivacyPanel>)}
    </PrivacyPanel>
  );
}

function ViewRequest({ request, labels, language }: { request: PrivacyRequest; labels: typeof copy.en; language: PrivacyLanguage }) {
  return (
    <PrivacyText>
      {labels[request.kind]} · {labels[request.status] ?? request.status} · {new Date(request.created_at).toLocaleDateString(language === 'te' ? 'te-IN' : 'en-IN')}
      {request.resolution ? `\n${request.resolution}` : ''}
    </PrivacyText>
  );
}
