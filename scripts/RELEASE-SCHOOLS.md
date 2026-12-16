# Batch school releases

Run from `SchoolIMS-Frontend`. Requires Node.js 20+, Git, npm, the SSD mounted at
`/Volumes/PortableSSD`, GitHub push access through Git, and the project's dependencies
installed with `npm ci`. The runner uses the installed local EAS CLI. For Mana and Namma,
sign in to the GitHub CLI (`gh`) too so the runner can verify repository privacy.

## Namma School for Karnataka

Keep all feature development in `SchoolIMS-Frontend`. The SSD folder
`/Volumes/PortableSSD/Namma School File` supplies the Namma settings and content.
Use `com.nexsyrus.nammaschool` for both Android and iOS, `nammaschool` for deep
links and `@bhan_reddy/namma-school` for Expo. This app has its own project ID
and signing credentials. It shares the Expo account with Mana.

The first launch uses Kannada. Select **EN** or **KN** in the header or use
the language setting. The device remembers the selection. Staff and families
use the same verified email and QR login as Mana. Admissions accept a school
ID or a link such as `/admission/enquiry?school_id=17`. Applicants confirm the
school returned by the shared API. Branding does not restrict admission or
login by state. The existing backend, school curriculum and role permissions
still apply. Server features that only support English and Telugu receive
English requests. The app uses Kannada titles for known notifications and
keeps the original message details. Device narration needs a Kannada voice.

### Commands

Run the following commands from the shared frontend with the SSD mounted.
All three default to a local preview. Namma is excluded from both the default
and account batches. Release it separately.

| Command | Action |
|---|---|
| `npm run push:namma` | Check the SSD, language pack and destination settings. |
| `npm run push:namma -- --execute` | Generate the app, push to private [Namma main](https://github.com/bhanreddy/Namma-School-Nexsyrus) and verify the commit. |
| `npm run setup:namma-eas` | Preview setup without signing in or creating a project. |
| `npm run setup:namma-eas -- --execute` | Create or link the Namma Expo project and update production variables. |
| `npm run setup:namma-eas -- --execute --credentials` | Configure Namma Android signing interactively after linking. |
| `npm run release:namma` | Check production prerequisites. An unlinked project stops this preview. |
| `npm run release:namma -- --execute` | Push and queue the production Android AAB on EAS. This consumes build quota. |

The entry point is `scripts/namma-release.cjs`. GitHub-only publication
works before Expo setup. A successful release removes the temporary code
copies and retains a receipt in `.school-releases`. Use the generic resume
command below for interrupted runs. Store submission is separate.

### Updating Namma content

- Keep the three shared public backend settings in the SSD `.env`. The
  `google-services.json` on this SSD must contain only the Namma Android client
  from Firebase project `testapp-7dd9e`. Repeat the setup command after changes.
  It records the verified Expo project ID on the SSD and in the release
  configuration, then uploads the production values and the secret file
  `NAMMA_ANDROID_GOOGLE_SERVICES_FILE`. iOS would require a separate
  `NAMMA_IOS_GOOGLE_SERVICES_FILE` and Apple signing setup.
- Maintain `Locale/kn.json` alongside the shared English keys. Keep all
  interpolation placeholders intact. Use `Locale/en-overrides.json` for
  Namma-specific English copy, `Locale/extras.json` for local interface and diary
  copy, `Locale/notifications.json` for notification titles, and
  `Locale/tours/kn.json` for tour translations keyed by their English text.
  Preview again after shared strings or guided tour steps change. The runner
  verifies keys, placeholders, tours, notification titles and audio files.
- Keep the wordmark, adaptive icon, splash and notification assets in
  `assets/images`. The seven Kannada WAVs in `assets/sounds` use the shared
  event filenames. The default bell comes from the base app. Voice credits
  and scripts are in `VOICE-CREDITS.md`. The wordmark uses Noto Sans Kannada
  outlines. Its license is in `assets/images/OFL.txt`.
- Translation drafts used IndicTrans2 (Gala et al., 2023) locally. Check new
  Kannada terminology with school staff, particularly before a public release.

## Mana School

Keep all feature work in `SchoolIMS-Frontend`. The SSD folder
`/Volumes/PortableSSD/Mana School File` holds the app identity, five branding
images, theme data, Expo and web configuration, and a private `.env`. The
generated app uses the shared routes and role permissions, including admissions,
privacy, WhatsApp and Nex Coins. It keeps the shared app version.

Mana uses `com.nexsyrus.manaschool` on Android and iOS and the `manaschool`
URL scheme. Email and QR login determine the active school. Do not set a fixed
school ID, name, code or logo. The SSD `.env` must contain only
`EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
Public applicants can enter a school ID or follow a link such as
`/admission/enquiry?school_id=17` or `/admission/login?school_id=17`. They confirm
the school returned by the API before continuing. This choice applies only to
the admissions flow.

Mana is excluded from all default and account batches, including `bhan_reddy`.
Use the dedicated commands below or select `--schools mana` explicitly.

| Command | Action |
| --- | --- |
| `npm run push:mana` | Preview the GitHub inputs locally. |
| `npm run push:mana -- --execute` | Generate Mana and push to the private [Mana repository](https://github.com/bhanreddy/Mana-School-app-nexsyrus) on `main`. |
| `npm run setup:mana-eas` | Preview the Expo setup without changing any project. |
| `npm run release:mana` | Check local build prerequisites. Missing project or Firebase configuration stops the preview. |
| `npm run release:mana -- --execute` | Verify project access, push and submit a production Android AAB to EAS. |

The GitHub-only command works before EAS setup. The runner verifies the private
destination, initializes `main` for an empty repository, preserves subsequent
history and verifies the remote commit. The generated repository excludes
deployment tooling, database utilities, other schools' registrations and local
environment files. Never maintain separate features there. A successful
Mana-only run removes its working copies and keeps the release receipt in
`.school-releases`. Resume interrupted runs using the generic command below.

### One-time Android setup

1. Register `com.nexsyrus.manaschool` in the shared Firebase project
   `testapp-7dd9e`. Put its matching `google-services.json` at the root of
   `Mana School File` on the SSD. Do not reuse another school's registration.
2. Run `npm run setup:mana-eas -- --execute`. Complete the interactive prompts
   as `bhan_reddy` to create or link `@bhan_reddy/mana-school`. The command
   verifies the project, records its ID in the SSD `app.json` and local
   `scripts/school-release.config.json`, and configures the three public
   production variables and the secret file `MANA_ANDROID_GOOGLE_SERVICES_FILE`
   on that project. Repeat after changing the SSD environment or Firebase file.
3. Run `npm run setup:mana-eas -- --execute --credentials` and configure Android
   signing in EAS. These setup commands do not submit a build.
4. Preview the release, then use the execute command when ready to consume
   build quota. Store submission remains separate. An iOS build needs its own
   matching `MANA_IOS_GOOGLE_SERVICES_FILE` and Apple credentials.

## Configure

Edit `scripts/school-release.config.json`:

- `sourceDir`, `ssdRoot`, and `outputRoot` are resolved relative to the config file.
- Each school has a key, SSD folder, GitHub repository, account group, production
  profile, and optional branch. `branch: null` discovers the remote default branch.
- Set `enabled: false` to disable a school. Set `explicitOnly: true` to require
  explicit selection.
- `groupByAccount: true` groups schools to reduce account switching. Set it to false
  to follow the order of `schools` in the config.
- `accounts.<group>.username` is the actual Expo **login username**. Defaults were
  inferred from each SSD `app.json` owner. If you log in as an organization member,
  replace this with your member username. A project owner and a login username may
  differ.
- Assign a school's `account` to another configured group to use a different login.
  Add as many account groups as needed. GitHub authentication is separate and uses
  the normal Git credential helper or SSH agent.
- `preserveSourceVersion: true` keeps the master `app.json`'s `expo.version` while
  applying each school's app configuration. Android version codes use the school's
  existing EAS remote version and `autoIncrement: true`.
- Each school has an `expected` identity: owner, Expo project ID, Android package,
  and school ID. These are checked against the SSD app/profile files before any
  release work. Update these deliberately when moving or reconfiguring a school.

Account-specific files extend this shared configuration and restrict the batch to
one account. They contain only `extends` and `account`; school settings and login
usernames remain in the shared file. Paths continue to resolve relative to the
shared file. An account file cannot be overridden to release another account.

- `scripts/school-release.nexsyrus.json`: GHS, Global, Samskruthe, Slate, VMS.
- `scripts/school-release.nexsyrus1.json`: Bhashayam, Chaitanya, NMMS, Chanakya.
- `scripts/school-release.bhan_reddy.json`: Default/demo.

Signing credentials must already be configured for each school's EAS project;
noninteractive builds stop if credentials or access are missing. To configure them
manually, use `eas credentials --platform android` in that school's prepared workspace
while logged in to an account with access.

Logging into another account does not transfer an existing Expo project or change
its owner/billing. Its `extra.eas.projectId` must belong to the intended owner.
If a project has been transferred, update its SSD configuration to the actual
owner/project information first. The runner checks access with `eas project:info`
before pushing.

## Preview first

```bash
node scripts/release-schools.cjs --dry-run
```

This validates local inputs for the selected schools without changing login,
creating release folders, accessing GitHub, running prebuild, or submitting builds.
It cannot verify network access or remote signing credentials.

Preview checks the PNG signatures of the effective source and SSD assets. A JPEG
renamed to `.png` fails Android resource compilation; convert the file to PNG
before releasing. SSD overlays take precedence over source assets during this check.

## Run

Two separate entry files select the workflow:

- `scripts/github-push.cjs`: school overlays, commit and GitHub push only.
- `scripts/github-eas-release.cjs`: school overlays, dependency install, typecheck,
  GitHub push, clean Android prebuild and EAS production AAB submission.

Both use the existing shared/account configuration files. Examples from the frontend:

```bash
# GitHub only
node scripts/github-push.cjs --account nexsyrus --execute

# GitHub + EAS
node scripts/github-eas-release.cjs --account nexsyrus --execute
```

Use `--account nexsyrus1` or `--account bhan_reddy` for another account, and
`--schools ghs,slate` to narrow a batch. Omit `--execute` to preview. Both files
support `--config` and `--resume`. Resume through the same workflow file:

```bash
node scripts/github-push.cjs --resume "/absolute/path/to/git-only-run" --execute
node scripts/github-eas-release.cjs --resume "/absolute/path/to/build-run" --execute
```

Each file rejects resuming the other workflow. The full release file also rejects
`--git-only`. The older `release-schools.cjs` remains the shared engine for existing
commands. All `push:*` npm shortcuts use `github-push.cjs`; all `release:*` shortcuts
use `github-eas-release.cjs`.

For a Git-only batch under `bhan_reddy`:

```bash
# Preview the school-specific changes/configuration
npm run push:bhan-reddy

# Prepare, commit and push the latest school-specific source
npm run push:bhan-reddy -- --execute
```

For the `nexsyrus1` schools (Bhashayam, Chaitanya, NMMS, and Chanakya), use:

```bash
# Preview
npm run push:nexsyrus1

# Apply school files, commit and push; no Expo or EAS commands
npm run push:nexsyrus1 -- --execute
```

For the `nexsyrus` schools (GHS, Global, Samskruthe, Slate, and VMS), use:

```bash
# Preview
npm run push:nexsyrus

# Apply school files, commit and push; no Expo or EAS commands
npm run push:nexsyrus -- --execute
```

This uses the existing school/account mapping and preserves repository history.
It skips dependency installation, Expo login/logout, project access checks, Android
prebuild and EAS build submission. Only GitHub authentication is needed. The master
source stays intact; school overlays are applied in an isolated release copy.

`--git-only` is also available with any account configuration on the generic runner.
The mode is saved in `state.json`: resuming a Git-only run remains Git-only even
without repeating the flag. Resume with the generic runner (omit `--config`).
Already-pushed schools are skipped, and a build run cannot be switched to Git-only.

Each account has its own command. All commands preview by default:

```bash
npm run release:nexsyrus
npm run release:nexsyrus1
npm run release:bhan-reddy
```

Append `-- --execute` to push and submit builds for that account:

```bash
npm run release:nexsyrus -- --execute
npm run release:nexsyrus1 -- --execute
npm run release:bhan-reddy -- --execute
```

For example, the `bhan_reddy` command:

```bash
# Preview only
npm run release:bhan-reddy

# Push and submit production AAB builds
npm run release:bhan-reddy -- --execute
```

This selects enabled schools whose `account` is `bhan_reddy` in the shared config.
Currently that is only `default` (`Default File` → `bhanreddy/IMS-frontend`, profile
`school-1-production`). It uses manual login as `bhan_reddy`. If a different username
is logged in, the script pauses for logout/login or a recheck. No password or token
needs to be added to the config.

To add another school to this batch, change its `account` in the shared config to
`bhan_reddy` after ensuring that login has access to the existing Expo project.
This does not change the project's SSD owner or project ID.

The equivalent generic command supports any configured account group:

```bash
node scripts/release-schools.cjs --account bhan_reddy --execute
```

An optional `--schools` list further narrows the batch. Schools outside the selected
account cause an error before any release work starts.

One school:

```bash
node scripts/release-schools.cjs --schools ghs --execute
```

Selected schools:

```bash
node scripts/release-schools.cjs --schools ghs,slate,samskruthe --execute
```

All enabled schools:

```bash
node scripts/release-schools.cjs --execute
```

Without `--execute`, the command always previews. With it, the command pushes to
the configured branches and submits production builds, which may consume EAS quota.
It does not submit AABs to Google Play.

The default config covers `ghs`, `global`, `samskruthe`, `slate`, `vms`, `bhashayam`,
`chaitanya`, `nmms`, `chanakya`, and `default`.

## Manual account switching

Before processing a school, the runner checks `eas whoami` against the configured
login username. When they differ, it pauses:

```text
[l] run EAS logout/login, [r] recheck after logging in elsewhere, [q] stop:
```

Type `l` to have the script run `eas logout` and `eas login`. Complete the standard
Expo login in the terminal/browser; the script never handles or stores your
password. It rechecks the username before continuing. Schools sharing the same
login continue without another checkpoint.

Alternatively, log in from another terminal, then type `r`. Use the same local
EAS CLI, for example from the frontend:

```bash
npx --no-install eas logout
npx --no-install eas login
```

The runner deliberately ignores an inherited `EXPO_TOKEN` for manual-login groups,
because a token overrides session login and prevents EAS logout/login from selecting
the intended account. The login selected at the end remains the active local login.

## Optional: avoid logout/login with one token per account

Set `tokenEnv` to an environment variable name, for example:

```json
"accounts": {
  "nexsyrus": { "username": "nexsyrus", "tokenEnv": "EXPO_TOKEN_NEXSYRUS" },
  "nexsyrus1": { "username": "nexsyrus1", "tokenEnv": "EXPO_TOKEN_NEXSYRUS1" },
  "bhan_reddy": { "username": "bhan_reddy", "tokenEnv": "EXPO_TOKEN_BHAN" }
}
```

Export the variables in the terminal using your Expo tokens. Store token values in
your password manager or environment, never in this JSON file. The selected token
is passed as `EXPO_TOKEN` only to that account's child processes. The script checks
the token's username and stops on a mismatch. Token groups can run without an
interactive terminal; manual groups require a terminal whenever login must change.

## What happens per release

1. Freeze the latest working frontend files, including tracked modifications and
   untracked files not ignored by Git. Deleted files stay deleted. The master source
   and its Git index are never changed. Avoid editing source/SSD files during this
   initial snapshot.
2. Freeze each school's overlays. `constants/` maps to `src/constants/`, `assets/`
   merges into `assets/`, and `app.json`, `eas.json`, optional `wrangler.jsonc`, and
   optional `google-services.json` replace their counterparts. Shared files absent
   from the SSD remain in the master copy. The runner ignores old SSD copies of
   `src/constants/school.ts` so the shared school selection logic is always current.
   Mana and Namma each use their own overlay list in the release config.
   Shared runtime exports belong outside `src/constants/` (for example,
   `src/config/adminCoreQuickActions.ts`), so an older school catalogue cannot
   erase a new export needed during startup.
3. Read `.env` or, for VMS, `env`. SSD environment files must contain public Expo
   values only. The production profile wins on conflicting values. The resolved
   public values go into both a private workspace `.env` and the selected EAS
   profile for fixed schools. Mana and Namma use project-scoped EAS variables for remote builds.
4. Check the selected login. Clone the school's repo and preserve its history.
   Replace the clone's source with the frozen frontend plus school overlays.
   Files only present in the destination repo are removed from the new commit.
   Changes are committed and pushed normally; there is no force push. A concurrent
   remote change makes Git reject the push.
5. Install with `npm ci`, generate Expo's ignored type declarations and run
   `tsc --noEmit` against the final school source using
   `node scripts/check-release-types.cjs`. Missing exports or other type errors
   stop the run before push or build submission. Verify project access, push,
   then run the workspace's local
   `expo prebuild --platform android --clean --no-install`. Prebuild changing source
   files stops the run for inspection rather than uploading different source from
   the pushed commit.
6. Run `eas build --platform android --profile <school-profile> --non-interactive
   --no-wait --json`. Wait for upload and submission, save the build response, and
   continue. Cloud compilation can overlap with later submissions, subject to the
   account's EAS concurrency limits. Submitted does not mean successfully compiled.

Root generated native folders are excluded from Git and the EAS upload; EAS
regenerates native projects from the app configuration. Tracked native code inside
custom `modules/` is retained. `.env` files, `secrets/`, signing files, `credentials.json`,
`node_modules`, generated build output, `.DS_Store`, and AppleDouble files are excluded.
Other Git-tracked files and nonignored new files are included; inspect the frontend's
Git status before releases. A tracked `.npmrc` is excluded as well; private package
registry authentication needs to be provided separately.

## Resume and inspect

Each execution prints a run directory under `SchoolIMS/.school-releases/`. It holds
the frozen source and overlays, per-school Git working directories, private env
files, `<school>.build.json` responses, and `state.json` with commits, stages and build
links. Keep it private; completed run directories may be deleted once no longer
needed.

```bash
node scripts/release-schools.cjs --resume "/absolute/path/to/run-directory" --execute
```

Resume uses frozen inputs and selection, even if the SSD or master source changes.
It checks a snapshot digest, skips submitted schools, and continues incomplete
steps. Do not combine `--resume` with `--config`, `--schools` or `--account`. For an
account-scoped run, resume using the generic command above rather than the npm
account shortcut. To fix the login
mapping of an existing run, edit `config.accounts` in its `state.json`.

For an EAS build that was accepted and then failed during compilation, fix the
source/SSD inputs and start a new release run. Resume skips submitted schools and
retains their frozen assets, so it will not rebuild them with your corrections.

If a process was killed and left `running.lock`, inspect the PID/hostname in that
file and remove it only after verifying that process is no longer active.

If EAS was interrupted during submission, the build might already be queued. The
runner recovers a valid saved build response automatically. Otherwise it stops
instead of creating a duplicate. Check the Expo dashboard:

- If accepted, enter the known build in `state.json` under `progress.<key>.builds`
  as `[{"id":"actual-build-id","url":"actual-build-url","status":"IN_QUEUE"}]`
  and change that school's `phase` to `submitted`, then resume.
- Only after confirming **no build was accepted**, explicitly retry:

```bash
node scripts/release-schools.cjs --resume "/absolute/path/to/run-directory" \
  --retry-school ghs --execute
```

For a push rejected because the remote branch advanced, inspect the prepared
workspace and resolve its Git history normally, then set its new commit hash in
`state.json` at `progress.<key>.commit` before resuming. For source changes made by
prebuild, review/commit/push those changes in that workspace and update the same
commit field. The runner never force-pushes or silently discards a remote update.

## Verification

```bash
node --test scripts/release-schools.test.cjs
```

Tests use disposable local Git repositories and simulated EAS/npm commands. They
cover dirty-source capture, private file exclusion, custom native module preservation,
version preservation, environment precedence, safe dry runs, wrong-account blocking,
successful submission, resume skipping, and uncertain-upload recovery. They perform
no real GitHub pushes or Expo builds.
