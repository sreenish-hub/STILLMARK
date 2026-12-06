import { APP_VERSION } from '../../config/version.ts';
import { RELEASE_NOTES } from '../../data/releases/releaseNotes.ts';
import type { ReleaseAnnouncementState, ReleaseNoteEntry } from '../../types';

export const WHATS_NEW_STORAGE_KEY = 'stillmark_whats_new_state_v1';

export interface ReleaseAnnouncementEvaluation {
  shouldShow: boolean;
  isFirstLaunch: boolean;
  currentVersion: string;
  latestRelease: ReleaseNoteEntry | null;
  unseenReleases: ReleaseNoteEntry[];
}

export function createDefaultReleaseAnnouncementState(): ReleaseAnnouncementState {
  return {
    version: 1,
    lastAcknowledgedVersion: null,
    dismissedVersion: null,
    updatedAt: 0,
  };
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function parseVersionParts(version: string): [number, number, number] {
  const cleaned = version.trim().replace(/^v/i, '').split('-')[0] ?? '';
  const parts = cleaned.split('.').map((part) => {
    const num = Number.parseInt(part, 10);
    return Number.isFinite(num) && num >= 0 ? num : 0;
  });
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
}

export function compareSemver(a: string, b: string): -1 | 0 | 1 {
  const pa = parseVersionParts(a);
  const pb = parseVersionParts(b);
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] > pb[i]) return 1;
    if (pa[i] < pb[i]) return -1;
  }
  return 0;
}

function isValidVersionString(val: unknown): val is string {
  return typeof val === 'string' && /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(val.trim());
}

export function parseReleaseAnnouncementState(raw: string | null): ReleaseAnnouncementState {
  if (!raw) return createDefaultReleaseAnnouncementState();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return createDefaultReleaseAnnouncementState();
    return {
      version: 1,
      lastAcknowledgedVersion: isValidVersionString(parsed.lastAcknowledgedVersion)
        ? parsed.lastAcknowledgedVersion.trim()
        : null,
      dismissedVersion: isValidVersionString(parsed.dismissedVersion)
        ? parsed.dismissedVersion.trim()
        : null,
      updatedAt:
        typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
          ? parsed.updatedAt
          : 0,
    };
  } catch {
    return createDefaultReleaseAnnouncementState();
  }
}

export function loadReleaseAnnouncementState(): ReleaseAnnouncementState {
  if (typeof localStorage === 'undefined') {
    return createDefaultReleaseAnnouncementState();
  }
  try {
    return parseReleaseAnnouncementState(localStorage.getItem(WHATS_NEW_STORAGE_KEY));
  } catch {
    return createDefaultReleaseAnnouncementState();
  }
}

export function saveReleaseAnnouncementState(state: ReleaseAnnouncementState): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(WHATS_NEW_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Non-critical preference storage; never break app boot.
  }
}

export function evaluateReleaseAnnouncement(
  currentVersion: string = APP_VERSION,
  storedState: ReleaseAnnouncementState = loadReleaseAnnouncementState(),
  releases: ReleaseNoteEntry[] = RELEASE_NOTES
): ReleaseAnnouncementEvaluation {
  const sorted = [...releases].sort((a, b) => compareSemver(b.version, a.version));
  const currentRelease =
    sorted.find((r) => compareSemver(r.version, currentVersion) === 0) ?? sorted[0] ?? null;

  if (!currentRelease) {
    return {
      shouldShow: false,
      isFirstLaunch: storedState.lastAcknowledgedVersion === null,
      currentVersion,
      latestRelease: null,
      unseenReleases: [],
    };
  }

  if (
    storedState.lastAcknowledgedVersion !== null &&
    compareSemver(storedState.lastAcknowledgedVersion, currentVersion) >= 0
  ) {
    return {
      shouldShow: false,
      isFirstLaunch: false,
      currentVersion,
      latestRelease: currentRelease,
      unseenReleases: [],
    };
  }

  if (
    storedState.dismissedVersion !== null &&
    compareSemver(storedState.dismissedVersion, currentVersion) >= 0
  ) {
    return {
      shouldShow: false,
      isFirstLaunch: storedState.lastAcknowledgedVersion === null,
      currentVersion,
      latestRelease: currentRelease,
      unseenReleases: [],
    };
  }

  if (storedState.lastAcknowledgedVersion === null) {
    return {
      shouldShow: true,
      isFirstLaunch: true,
      currentVersion,
      latestRelease: currentRelease,
      unseenReleases: [currentRelease],
    };
  }

  const unseen = sorted.filter(
    (entry) =>
      compareSemver(entry.version, storedState.lastAcknowledgedVersion as string) > 0 &&
      compareSemver(entry.version, currentVersion) <= 0
  );

  return {
    shouldShow: unseen.length > 0,
    isFirstLaunch: false,
    currentVersion,
    latestRelease: unseen[0] ?? currentRelease,
    unseenReleases: unseen,
  };
}

export function acknowledgeReleaseVersionInState(
  state: ReleaseAnnouncementState,
  version: string = APP_VERSION,
  now: number = Date.now()
): ReleaseAnnouncementState {
  return {
    ...state,
    version: 1,
    lastAcknowledgedVersion: version,
    dismissedVersion: version,
    updatedAt: now,
  };
}

export function dismissReleaseAnnouncementInState(
  state: ReleaseAnnouncementState,
  version: string = APP_VERSION,
  now: number = Date.now()
): ReleaseAnnouncementState {
  return {
    ...state,
    version: 1,
    dismissedVersion: version,
    updatedAt: now,
  };
}

export function acknowledgeReleaseVersion(version: string = APP_VERSION): ReleaseAnnouncementState {
  const next = acknowledgeReleaseVersionInState(loadReleaseAnnouncementState(), version);
  saveReleaseAnnouncementState(next);
  return next;
}

export function dismissReleaseAnnouncement(version: string = APP_VERSION): ReleaseAnnouncementState {
  const next = dismissReleaseAnnouncementInState(loadReleaseAnnouncementState(), version);
  saveReleaseAnnouncementState(next);
  return next;
}
