export const nexCoinsEndpoint = '/admin/nex-coins';

export function useNexCoinsAvailabilityStatus(): 'unavailable' | 'checking' | 'available' {
  return 'unavailable';
}

export function useNexCoinsAvailability() {
  return false;
}
