jest.mock('../config/brand.json', () => ({ mode: 'mana' }));
/* eslint-disable import/first */
jest.mock('../constants/school', () => ({ ...jest.requireActual('../constants/school'), API_URL: 'https://pilot.invalid/api/v1' }));
jest.mock('../components/CustomAlert', () => ({ showAlert: jest.fn() }));
jest.mock('@react-native-community/netinfo', () => ({ fetch: jest.fn(async () => ({ isConnected: true, isInternetReachable: true })) }));
jest.mock('./supabaseConfig', () => ({ supabase: { auth: { getSession: jest.fn(), refreshSession: jest.fn() } } }));
jest.mock('./deviceId', () => ({ getOrCreateDeviceId: jest.fn(async () => 'installation-1') }));
jest.mock('./activeContextStore', () => ({ getActiveContextId: jest.fn(async () => 'outgoing-context') }));
jest.mock('./staffBiometricService', () => ({ staffBiometricService: {
  getStoredRegistration: jest.fn(async () => ({ devicePublicKey: 'device-key', keyAlias: 'alias' })),
} }));

import { api, downloadFile, registerSessionRecoveryCallback } from './apiClient';
import { setActiveSchool } from '../constants/school';
import { supabase } from './supabaseConfig';
import { getActiveContextId } from './activeContextStore';
const fetchMock = global.fetch as jest.Mock;
const options = { headers: { Authorization: 'Bearer target-token' }, omitAuth: true, silent: true, schoolId: null };
beforeEach(() => { jest.clearAllMocks(); setActiveSchool({ userId: 'staff-1', schoolId: 12 }); });

it('validates the target directly without waiting for the live auth lock or sending the outgoing portal context', async () => {
  (supabase.auth.getSession as jest.Mock).mockImplementation(() => new Promise(() => {}));
  fetchMock.mockResolvedValue({
    ok: true, status: 200, headers: { get: () => null },
    json: async () => ({ success: true, school_id: 29, data: { userId: 'target', schoolId: 29 } }),
  });
  await expect(api.post('/auth/validate-school-user', {}, options)).resolves.toEqual({ userId: 'target', schoolId: 29 });
  const [url, request] = fetchMock.mock.calls[0];
  expect(url).toBe('https://pilot.invalid/api/v1/auth/validate-school-user');
  expect(request.headers.Authorization).toBe('Bearer target-token');
  expect(request.headers['X-Device-Id']).toBe('installation-1');
  expect(request.headers['X-Device-Public-Key']).toBe('device-key');
  expect(request.headers['X-Active-Context']).toBeUndefined();
  expect(JSON.parse(request.body)).toEqual({});
  expect(getActiveContextId).not.toHaveBeenCalled();
  expect(supabase.auth.getSession).not.toHaveBeenCalled();
});

it.each([401, 403])('returns a target validation failure (%s) without recovering the outgoing account', async (status) => {
  fetchMock.mockResolvedValue({
    ok: false, status, headers: { get: () => null },
    json: async () => ({ error: 'Target rejected', code: 'ACCOUNT_NOT_ACTIVE' }),
  });
  await expect(api.post('/auth/validate-school-user', {}, options)).rejects.toMatchObject({ statusCode: status });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(supabase.auth.getSession).not.toHaveBeenCalled();
  expect(supabase.auth.refreshSession).not.toHaveBeenCalled();
});

it('holds cold-start dashboard requests behind shared session recovery without blocking the UI', async () => {
  (supabase.auth.getSession as jest.Mock).mockResolvedValue({ data: { session: null } });
  let finish!: (session: any) => void;
  const recover = jest.fn(() => new Promise<any>((resolve) => { finish = resolve; }));
  registerSessionRecoveryCallback(recover);
  fetchMock.mockResolvedValue({
    ok: true, status: 200, headers: { get: () => null },
    json: async () => ({ success: true, school_id: 12, data: { ready: true } }),
  });
  const first = api.get('/dashboard/startup-metrics', undefined, { silent: true });
  const second = api.get('/dashboard/startup-notices', undefined, { silent: true });
  // Both requests can wait asynchronously while the cached dashboard renders.
  await Promise.resolve();
  await Promise.resolve();
  expect(recover).toHaveBeenCalledTimes(1);
  expect(fetchMock).not.toHaveBeenCalled();
  finish({ access_token: 'restored-token', refresh_token: 'refresh', expires_at: Date.now() / 1000 + 3600, user: { id: 'staff-1' } });
  await expect(Promise.all([first, second])).resolves.toEqual([{ ready: true }, { ready: true }]);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  for (const [, request] of fetchMock.mock.calls) {
    expect(request.headers.Authorization).toBe('Bearer restored-token');
  }
});

it('scopes identical profile reads to their accounts and discards a late response after switching schools', async () => {
  const liveSession = (userId: string) => ({
    data: { session: { user: { id: userId }, access_token: userId, expires_at: Date.now() / 1000 + 3600 } },
  });
  const response = (schoolId: number, name: string) => ({
    ok: true, status: 200, headers: { get: () => null },
    json: async () => ({ success: true, school_id: schoolId, data: { name } }),
  });
  let finishOld!: (value: unknown) => void;
  let markStarted!: () => void;
  const oldStarted = new Promise<void>(resolve => { markStarted = resolve; });
  (supabase.auth.getSession as jest.Mock).mockResolvedValue(liveSession('staff-1'));
  fetchMock.mockImplementationOnce(() => new Promise(resolve => {
    finishOld = resolve;
    markStarted();
  }));
  const oldRequest = api.get('/schools/profile', undefined, { silent: true });
  await oldStarted;

  setActiveSchool({ schoolId: 29, userId: 'staff-2' });
  (supabase.auth.getSession as jest.Mock).mockResolvedValue(liveSession('staff-2'));
  fetchMock.mockResolvedValueOnce(response(29, 'Second School'));
  await expect(api.get('/schools/profile', undefined, { silent: true })).resolves.toEqual({ name: 'Second School' });
  const rejected = expect(oldRequest).rejects.toMatchObject({ statusCode: 409 });
  finishOld(response(12, 'First School'));
  await rejected;
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
    'https://pilot.invalid/api/v1/schools/profile?school_id=12',
    'https://pilot.invalid/api/v1/schools/profile?school_id=29',
  ]);
});

it('does not request a privacy export after leaving the authorised context', async () => {
  (supabase.auth.getSession as jest.Mock).mockResolvedValue({
    data: { session: { access_token: 'test-token', user: { id: 'admin-1' } } },
  });
  (getActiveContextId as jest.Mock).mockResolvedValueOnce('different-context');

  await expect(downloadFile('/privacy/admin/exports/test/download', 'school-privacy-export.json', {
    transportIdentity: { authUserId: 'admin-1', contextId: 'outgoing-context' },
  })).rejects.toThrow('The active account changed');

  expect(fetchMock).not.toHaveBeenCalled();
});
