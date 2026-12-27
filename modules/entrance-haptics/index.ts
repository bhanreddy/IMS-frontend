import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';

interface EntranceHaptics {
  prepare(): Promise<void>;
  play(times: number[], strengths: number[]): Promise<void>;
  cancel(): Promise<void>;
}

// Browsers, Expo Go and pre-module builds must still open Login normally.
const native = Platform.OS === 'android' || Platform.OS === 'ios'
  ? requireOptionalNativeModule<EntranceHaptics>('EntranceHaptics')
  : null;

export function prepareEntrance() {
  void native?.prepare().catch(() => {});
}

export function playEntrance(times: number[], strengths: number[]) {
  void native?.play(times, strengths).catch(() => {});
}

export function cancelEntrance() {
  void native?.cancel().catch(() => {});
}
