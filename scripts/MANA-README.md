# Mana School from Nexsyrus

Generated from the shared SchoolIMS frontend. Make feature changes in SchoolIMS-Frontend and publish with its Mana release commands. The app uses the same backend and role permissions as the school apps. Email or school-issued QR login determines the active school.

## Local development

Use Node 20 or newer. Provide a private local `.env` with `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`. Never set a fixed school ID. Run `npm ci`, then `npm run web`, `npm run android` or `npm run ios`. Use `npm run build` for the web export. Serve the export at an origin allowed by the shared API, such as https://mana-school.nexsyrus.com.

An admissions invitation can use `/admission/enquiry?school_id=17` or `/admission/login?school_id=17`. Replace 17 with the intended school's numeric ID. Applicants confirm the school before continuing.

## Native builds

The Android and iOS identifier is `com.nexsyrus.manaschool`. Use the corresponding Firebase file via `MANA_ANDROID_GOOGLE_SERVICES_FILE` or `MANA_IOS_GOOGLE_SERVICES_FILE` when prebuilding locally. Regenerate native projects when registrations change. Production Android builds use the linked `@bhan_reddy/mana-school` project, its production environment and remote version codes. The internal profile produces an APK.
