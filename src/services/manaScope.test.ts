import AsyncStorage from '@react-native-async-storage/async-storage';
import { getSchoolScope, setActiveSchool, parseSchoolId } from '../constants/school';
import { apiClient } from './apiClient';
import { admissionService } from './admissionService';
import { visitorOfflineQueue } from './visitorOfflineQueue';
import { attendanceOfflineQueue } from './attendanceOfflineQueue';
import { AttendanceService, type MarkAttendanceRequest } from './attendanceService';

jest.mock('../config/brand.json', () => ({ mode: 'mana' }));
jest.mock('./apiClient', () => ({ apiClient: { get: jest.fn(), post: jest.fn() } }));
jest.mock('./attendanceService', () => ({ AttendanceService: { markAttendance: jest.fn() } }));
jest.mock('@react-native-community/netinfo', () => ({ fetch: async () => ({ isConnected: true }) }));

const first = { schoolId: 17, userId: 'parent' };
const second = { schoolId: 29, userId: 'teacher' };
beforeEach(async () => {
  setActiveSchool(null);
  await AsyncStorage.clear();
  jest.clearAllMocks();
});
afterEach(() => setActiveSchool(null));

it.each(['', 0, null, -3, 'abc', '19abc', '3.4', 2 ** 54])('rejects an invalid school ID %p', value => {
  expect(parseSchoolId(value)).toBeNull();
});

it('routes public admissions to the selected school without adopting it for authentication', async () => {
  const school = { id: 29, name: 'Demo Academy' };
  jest.mocked(apiClient.get).mockResolvedValueOnce({ school });
  jest.mocked(apiClient.post).mockResolvedValue({ success: true });
  await expect(admissionService.getPublicFormConfig()).rejects.toThrow('Choose a school');
  expect(apiClient.get).not.toHaveBeenCalled();
  await expect(admissionService.getPublicFormConfig(29)).resolves.toEqual({ school });
  await admissionService.checkDuplicate({ phone: '555' }, 29);
  await admissionService.resolveIdentifier('A1', 29);
  await admissionService.submitEnquiry({ parent_name: 'Test', student_name: 'Example', phone: '555' }, 29);
  for (const call of [...jest.mocked(apiClient.get).mock.calls, ...jest.mocked(apiClient.post).mock.calls]) {
    expect(call[2]).toMatchObject({ schoolId: 29, omitAuth: true });
  }
  expect(getSchoolScope().schoolId).toBeNull();
  jest.mocked(apiClient.get).mockResolvedValueOnce({ school });
  await expect(admissionService.getPublicFormConfig(17)).rejects.toThrow('School confirmation failed');
});

it('isolates visitor passes and pending gate events across accounts and schools', async () => {
  setActiveSchool(first);
  await visitorOfflineQueue.cacheApprovedPasses([{ number: 1 }]);
  await visitorOfflineQueue.enqueueEvent('CHECK_IN', { number: 1 });
  for (const user of [second, { ...second, schoolId: 17 }]) {
    setActiveSchool(user);
    expect(await visitorOfflineQueue.getCachedPasses()).toEqual([]);
    expect(await visitorOfflineQueue.getQueuedEvents()).toEqual([]);
  }
  setActiveSchool(first);
  expect(await visitorOfflineQueue.getQueueLength()).toBe(1);
  expect(await visitorOfflineQueue.getCachedPasses()).toEqual([{ number: 1 }]);
});

it('does not move pending attendance to another school during an in-flight upload', async () => {
  setActiveSchool(first);
  const data: MarkAttendanceRequest = { class_section_id: 'one', date: '2026-12-12', session: 'morning',
    records: [{ student_id: 'student', status: 'present' }] };
  await attendanceOfflineQueue.enqueue('staff', data);
  jest.mocked(AttendanceService.markAttendance).mockImplementationOnce(async () => {
    setActiveSchool(second);
    throw new Error('Interrupted');
  });
  await expect(attendanceOfflineQueue.flush('staff')).rejects.toThrow('Account changed');
  expect(await attendanceOfflineQueue.readQueue('staff')).toEqual([]);
  setActiveSchool(first);
  expect(await attendanceOfflineQueue.readQueue('staff')).toHaveLength(1);
});
