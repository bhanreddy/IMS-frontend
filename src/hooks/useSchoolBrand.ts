import { IS_REGIONAL, REGIONAL_KEY } from '../config/appVariant';
import { useEffect, useState, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  APP_NAME, APP_TAGLINE, getSchoolScope, setSchoolProfile, subscribeToSchoolScope,
} from '../constants/school';
import { SCHOOL_CONFIG } from '../constants/schoolConfig';
import { APP_LOGO } from '../config/appLogo';
import { SchoolService, type SchoolProfile } from '../services/schoolService';
import { resolveApiAssetUrl } from '../utils/toBase64Uri';

export function useSchoolBrand() {
  const { schoolId, profile } = useSyncExternalStore(subscribeToSchoolScope, getSchoolScope, getSchoolScope);
  const logoUrl = resolveApiAssetUrl(profile?.logo_url);
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);
  if (!IS_REGIONAL) return {
    name: SCHOOL_CONFIG.name, logo: SCHOOL_CONFIG.logo, onLogoError: undefined,
    tagline: SCHOOL_CONFIG.tagline, address: SCHOOL_CONFIG.address,
    phone: SCHOOL_CONFIG.contact, email: SCHOOL_CONFIG.email,
  };
  return {
    name: profile?.name?.trim() || (schoolId ? 'School' : APP_NAME),
    logo: logoUrl && logoUrl !== failedLogoUrl ? { uri: logoUrl } : APP_LOGO,
    onLogoError: () => setFailedLogoUrl(logoUrl),
    tagline: schoolId ? '' : APP_TAGLINE,
    address: profile?.address?.trim() || '',
    phone: profile?.phone?.trim() || '',
    email: profile?.email?.trim() || '',
  };
}

export function useSchoolProfile(schoolId: number | null, userId: string | null) {
  useEffect(() => {
    if (!IS_REGIONAL || !schoolId || !userId) return;
    let cancelled = false;
    let receivedFreshProfile = false;
    const cacheKey = `${REGIONAL_KEY}-school:profile:${schoolId}`;

    void AsyncStorage.getItem(cacheKey).then(raw => {
      if (!raw || cancelled || receivedFreshProfile) return;
      const cached: SchoolProfile = JSON.parse(raw);
      if (cached && typeof cached === 'object') setSchoolProfile(schoolId, userId, cached);
    }).catch(() => {});

    void SchoolService.getProfile().then(profile => {
      if (!profile || cancelled) return;
      receivedFreshProfile = true;
      setSchoolProfile(schoolId, userId, profile);
      void AsyncStorage.setItem(cacheKey, JSON.stringify(profile)).catch(() => {});
    }).catch(() => {});

    return () => { cancelled = true; };
  }, [schoolId, userId]);
}
