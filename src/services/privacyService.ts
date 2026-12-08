import { api, downloadFile, type APIOptions } from './apiClient';

export type PrivacyIdentity = NonNullable<APIOptions['transportIdentity']>;
export type PrivacyId = string | number;
export type PrivacyLanguage = 'en' | 'te';
export type ConsentPurpose = 'CHILD_PROCESSING' | 'WHATSAPP';
export type RequestKind = 'ACCESS' | 'CORRECTION' | 'ERASURE' | 'GRIEVANCE';
export type RequestStatus = 'SUBMITTED' | 'OPEN' | 'IN_REVIEW' | 'COMPLETED' | 'DECLINED';
export type ErasureOutcome = 'ELIGIBLE' | 'HOLD' | 'RETAIN';
export type ProcessorRole = 'PROCESSOR' | 'SUBPROCESSOR' | 'INDEPENDENT_FIDUCIARY';

export interface PrivacyStudentResult {
  id: string;
  display_name: string;
  admission_no: string;
}

export interface RetentionRule {
  id: string;
  category: string;
  review_reference: string;
  retention_trigger: string;
  retention_period: string;
  justification: string;
}

export interface ProcessorDisclosure {
  id: string;
  processor_key: string;
  legal_entity: string;
  role: ProcessorRole;
  service: string;
  data_categories: string;
  processing_location: string;
  retention: string;
  change_contact: string;
  disclosure_date: string;
  status?: 'ACTIVE' | 'RETIRED';
}

export interface ConsentEvent {
  id: PrivacyId;
  action: 'GRANT' | 'WITHDRAW';
  active: boolean;
  created_at: string;
}

export interface ConsentHistoryEvent extends Omit<ConsentEvent, 'active'> {
  purpose: ConsentPurpose;
  notice_version: string;
  notice_text: string;
  language: PrivacyLanguage;
  source: 'SELF_SERVICE' | 'SCHOOL_ASSISTED';
  verification_reference: string | null;
}

export interface ConsentNotice {
  version: string;
  text: Record<PrivacyLanguage, string>;
}

export interface GuardianSubject {
  id: PrivacyId;
  name: string;
  phone: string | null;
  verified: boolean;
  phoneVerified: boolean;
  childEligible: boolean;
  consents: Record<ConsentPurpose, ConsentEvent | null>;
}

export interface GuardianPrivacy {
  students: GuardianSubject[];
  notices: Record<ConsentPurpose, ConsentNotice>;
  whatsappEnabled?: boolean;
}

export interface PrivacyRequest {
  id: PrivacyId;
  kind: RequestKind;
  student_id: PrivacyId | null;
  student_name?: string | null;
  requester_name?: string | null;
  authority_verified?: boolean;
  erasure_review?: ErasureOutcome | null;
  database_purged?: boolean;
  database_purge_approved?: boolean;
  finance_purge_approved?: boolean;
  due_at?: string | null;
  description: string;
  status: RequestStatus;
  resolution: string | null;
  created_at: string;
  updated_at: string;
}

export interface ConsentInput {
  studentId: PrivacyId;
  purpose: ConsentPurpose;
  action: 'GRANT' | 'WITHDRAW';
  noticeVersion: string;
  language: PrivacyLanguage;
}

export function privacyOptions(identity: PrivacyIdentity): APIOptions {
  return { silent: true, transportIdentity: identity };
}

export const privacyService = {
  guardian: (identity: PrivacyIdentity) =>
    api.get<GuardianPrivacy>('/privacy/guardian', undefined, privacyOptions(identity)),

  consent: (identity: PrivacyIdentity, input: ConsentInput) =>
    api.post('/privacy/consents', input, privacyOptions(identity)),

  listRequests: (identity: PrivacyIdentity, admin = false, query?: { status: RequestStatus; limit: number; offset: number }) =>
    api.get<{requests: PrivacyRequest[]}>(admin ? '/privacy/admin/requests' : '/privacy/requests', query, privacyOptions(identity)),

  createRequest: (identity: PrivacyIdentity, input: { studentId?: PrivacyId; kind: RequestKind; description: string }) =>
    api.post('/privacy/requests', input, privacyOptions(identity)),

  reviewRequest: (identity: PrivacyIdentity, id: PrivacyId, input: {
    status: 'IN_REVIEW' | 'COMPLETED' | 'DECLINED';
    resolution: string;
    verificationReference?: string;
    evidenceReference?: string;
    erasureEvidenceReference?: string;
  }) => api.patch(`/privacy/admin/requests/${encodeURIComponent(id)}`, input, privacyOptions(identity)),

  reviewErasure: (identity: PrivacyIdentity, id: PrivacyId, input: {
    outcome: ErasureOutcome; reviewReference: string; retentionRuleIds: string[]; databasePurgeApproved: boolean; financePurgeApproved: boolean;
  }) =>
    api.post(`/privacy/admin/requests/${encodeURIComponent(id)}/erasure-review`, input, privacyOptions(identity)),

  purgePreview: (identity: PrivacyIdentity, id: PrivacyId) =>
    api.get<{preview: {has_fee_records: boolean; fee_record_count: number; receipt_count: number; payment_transaction_count: number}}>(
      `/privacy/admin/requests/${encodeURIComponent(id)}/purge-preview`, undefined, privacyOptions(identity),
    ),

  purgeStudent: (identity: PrivacyIdentity, id: PrivacyId, confirmFeeDeletion: boolean) =>
    api.post<{databasePurged: boolean; authFollowUp: number; externalErasureEvidenceRequired: boolean}>(
      `/privacy/admin/requests/${encodeURIComponent(id)}/purge-student`, { confirm: true, confirm_fee_deletion: confirmFeeDeletion }, privacyOptions(identity),
    ),

  retentionRules: (identity: PrivacyIdentity) =>
    api.get<{rules: RetentionRule[]}>('/privacy/admin/retention', undefined, privacyOptions(identity)),

  saveRetentionRule: (identity: PrivacyIdentity, category: string, input: {
    reviewReference: string; trigger: string; period: string; justification: string;
  }) => api.put(`/privacy/admin/retention/${encodeURIComponent(category)}`, input, privacyOptions(identity)),

  processors: (identity: PrivacyIdentity, admin: boolean, history?: boolean) =>
    api.get<{processors: ProcessorDisclosure[]}>(admin ? '/privacy/admin/processors' : '/privacy/processors', history ? { history: true } : undefined, privacyOptions(identity)),

  saveProcessor: (identity: PrivacyIdentity, key: string, input: {
    status: 'ACTIVE' | 'RETIRED'; role: ProcessorRole; legalEntity: string; service: string; dataCategories: string;
    processingLocation: string; retention: string; changeContact: string;
  }) => api.put(`/privacy/admin/processors/${encodeURIComponent(key)}`, input, privacyOptions(identity)),

  incidents: (identity: PrivacyIdentity) => api.get<{incidents: {id: string; reference: string; awareness_at: string}[]}>(
    '/privacy/admin/incidents', undefined, privacyOptions(identity),
  ),

  recordIncident: (identity: PrivacyIdentity, input: { reference: string; awarenessAt: string }) =>
    api.post('/privacy/admin/incidents', input, privacyOptions(identity)),

  searchStudents: (identity: PrivacyIdentity, query: string) =>
    api.post<{students: PrivacyStudentResult[]}>('/privacy/admin/students/search', { query }, privacyOptions(identity)),

  guardiansForStudent: (identity: PrivacyIdentity, studentId: PrivacyId) =>
    api.get<{guardians: GuardianSubject[]; notices: GuardianPrivacy['notices']; whatsappEnabled: boolean}>(
      `/privacy/admin/students/${encodeURIComponent(studentId)}/guardians`, undefined, privacyOptions(identity),
    ),

  verifyGuardian: (identity: PrivacyIdentity, input: { studentId: PrivacyId; parentId: PrivacyId; verificationReference: string; phoneVerified: boolean }) =>
    api.post('/privacy/admin/guardian-verifications', input, privacyOptions(identity)),

  assistedConsent: (identity: PrivacyIdentity, input: ConsentInput & { parentId: PrivacyId }) =>
    api.post('/privacy/admin/consents', input, privacyOptions(identity)),

  consentHistory: (identity: PrivacyIdentity, studentId: PrivacyId, parentId: PrivacyId) =>
    api.get<{events: ConsentHistoryEvent[]}>(
      `/privacy/admin/students/${encodeURIComponent(studentId)}/guardians/${encodeURIComponent(parentId)}/consent-history`,
      undefined, privacyOptions(identity),
    ),

  exportSchool: async (identity: PrivacyIdentity, authorizationReference: string) => {
    const result = await api.post<{exportId: string}>('/privacy/admin/exports', { authorizationReference }, privacyOptions(identity));
    await downloadFile(`/privacy/admin/exports/${encodeURIComponent(result.exportId)}/download`, 'school-privacy-export.json', {
      discardTemporaryFile: true,
      transportIdentity: identity,
    });
  },
};
