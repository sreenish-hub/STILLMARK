import { APP_VERSION } from '../../config/version.ts';
import { compareSemver } from '../releases/releaseService.ts';
import type {
  FeedbackDeviceCategory,
  FeedbackDiagnostics,
  FeedbackDraft,
  FeedbackRating,
  FeedbackSubmission,
  FeedbackTriggerState,
} from '../../types';

export const FEEDBACK_TRIGGER_STORAGE_KEY = 'stillmark_feedback_trigger_v1';
export const FEEDBACK_EXPORT_THRESHOLD = 3;
export const FEEDBACK_DISMISS_SUPPRESS_DAYS = 30;
export const FEEDBACK_SUBMIT_SUPPRESS_DAYS = 90;

const DAY_MS = 24 * 60 * 60 * 1000;
export const FEEDBACK_DISMISS_SUPPRESS_MS = FEEDBACK_DISMISS_SUPPRESS_DAYS * DAY_MS;
export const FEEDBACK_SUBMIT_SUPPRESS_MS = FEEDBACK_SUBMIT_SUPPRESS_DAYS * DAY_MS;
const MAX_PAYLOAD_BYTES = 16_384;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface FeedbackValidationErrors {
  rating?: string;
  message?: string;
  name?: string;
  email?: string;
}

export interface SupabaseFeedbackConfig {
  url: string;
  anonKey: string;
}

export type SubmitFeedbackResult =
  | { ok: true; submission: FeedbackSubmission }
  | {
      ok: false;
      reason: 'validation' | 'backend-unavailable' | 'network' | 'server';
      message: string;
      errors?: FeedbackValidationErrors;
    };

export function createDefaultFeedbackTriggerState(): FeedbackTriggerState {
  return {
    version: 1,
    successfulExports: 0,
    pendingInvite: false,
    dismissedUntil: null,
    dismissedVersion: null,
    submittedUntil: null,
    submittedVersion: null,
    lastAppVersion: null,
    lastPromptedAt: null,
  };
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function sanitizeFiniteTimestamp(val: unknown): number | null {
  return typeof val === 'number' && Number.isFinite(val) && val > 0 ? val : null;
}

function sanitizeVersionString(val: unknown): string | null {
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : null;
}

export function parseFeedbackTriggerState(raw: string | null): FeedbackTriggerState {
  if (!raw) return createDefaultFeedbackTriggerState();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return createDefaultFeedbackTriggerState();
    const exportsCount =
      typeof parsed.successfulExports === 'number' &&
      Number.isFinite(parsed.successfulExports) &&
      parsed.successfulExports >= 0
        ? Math.floor(parsed.successfulExports)
        : 0;
    return {
      version: 1,
      successfulExports: exportsCount,
      pendingInvite: parsed.pendingInvite === true,
      dismissedUntil: sanitizeFiniteTimestamp(parsed.dismissedUntil),
      dismissedVersion: sanitizeVersionString(parsed.dismissedVersion),
      submittedUntil: sanitizeFiniteTimestamp(parsed.submittedUntil),
      submittedVersion: sanitizeVersionString(parsed.submittedVersion),
      lastAppVersion: sanitizeVersionString(parsed.lastAppVersion),
      lastPromptedAt: sanitizeFiniteTimestamp(parsed.lastPromptedAt),
    };
  } catch {
    return createDefaultFeedbackTriggerState();
  }
}

export function loadFeedbackTriggerState(): FeedbackTriggerState {
  if (typeof localStorage === 'undefined') {
    return createDefaultFeedbackTriggerState();
  }
  try {
    return parseFeedbackTriggerState(localStorage.getItem(FEEDBACK_TRIGGER_STORAGE_KEY));
  } catch {
    return createDefaultFeedbackTriggerState();
  }
}

export function saveFeedbackTriggerState(state: FeedbackTriggerState): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(FEEDBACK_TRIGGER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Trigger suppression is non-critical; never block exports on storage failure.
  }
}

export function isDismissCooldownActive(
  state: FeedbackTriggerState,
  now: number = Date.now(),
  currentVersion: string = APP_VERSION
): boolean {
  if (state.dismissedUntil === null || now >= state.dismissedUntil) {
    return false;
  }
  // If the user upgraded to a newer app version after dismissing an older version,
  // allow the invitation to become eligible again (90-day submitted cooldown still applies).
  if (
    state.dismissedVersion !== null &&
    compareSemver(currentVersion, state.dismissedVersion) > 0
  ) {
    return false;
  }
  return true;
}

export function isSubmitCooldownActive(
  state: FeedbackTriggerState,
  now: number = Date.now()
): boolean {
  return state.submittedUntil !== null && now < state.submittedUntil;
}

export function getFeedbackDiagnosticsFromState(
  state: FeedbackTriggerState,
  now: number = Date.now(),
  currentVersion: string = APP_VERSION
): FeedbackDiagnostics {
  const base = {
    appVersion: currentVersion,
    successfulExports: state.successfulExports,
    exportThreshold: FEEDBACK_EXPORT_THRESHOLD,
    pendingInvite: state.pendingInvite,
    dismissedUntil: state.dismissedUntil ? new Date(state.dismissedUntil).toISOString() : null,
    dismissedVersion: state.dismissedVersion,
    submittedUntil: state.submittedUntil ? new Date(state.submittedUntil).toISOString() : null,
    submittedVersion: state.submittedVersion,
    lastAppVersion: state.lastAppVersion,
  };

  if (isSubmitCooldownActive(state, now)) {
    return {
      ...base,
      isEligible: false,
      ineligibleReason: 'submitted-cooldown',
      reasonDetail: `Review already submitted; suppressed until ${base.submittedUntil}.`,
    };
  }

  if (isDismissCooldownActive(state, now, currentVersion)) {
    return {
      ...base,
      isEligible: false,
      ineligibleReason: 'dismissed-cooldown',
      reasonDetail: `Invitation dismissed on v${state.dismissedVersion ?? 'unknown'}; suppressed until ${base.dismissedUntil}.`,
    };
  }

  if (state.successfulExports < FEEDBACK_EXPORT_THRESHOLD) {
    return {
      ...base,
      isEligible: false,
      ineligibleReason: 'below-export-threshold',
      reasonDetail: `${state.successfulExports}/${FEEDBACK_EXPORT_THRESHOLD} successful exports completed.`,
    };
  }

  return {
    ...base,
    isEligible: true,
    ineligibleReason: 'eligible',
    reasonDetail: state.pendingInvite
      ? 'Eligible with pending invitation waiting for export modal close.'
      : 'Eligible after next completed export.',
  };
}

export function getFeedbackDiagnostics(
  now: number = Date.now(),
  currentVersion: string = APP_VERSION
): FeedbackDiagnostics {
  return getFeedbackDiagnosticsFromState(loadFeedbackTriggerState(), now, currentVersion);
}

export function shouldShowFeedbackInvitation(
  state: FeedbackTriggerState,
  now: number = Date.now(),
  currentVersion: string = APP_VERSION
): boolean {
  return getFeedbackDiagnosticsFromState(state, now, currentVersion).isEligible;
}

export function recordSuccessfulExportInState(
  state: FeedbackTriggerState,
  now: number = Date.now(),
  currentVersion: string = APP_VERSION
): FeedbackTriggerState {
  const next: FeedbackTriggerState = {
    ...state,
    version: 1,
    successfulExports: state.successfulExports + 1,
    lastAppVersion: currentVersion,
  };
  return {
    ...next,
    pendingInvite: shouldShowFeedbackInvitation(next, now, currentVersion),
  };
}

export function clearPendingFeedbackInviteInState(
  state: FeedbackTriggerState
): FeedbackTriggerState {
  if (!state.pendingInvite) return state;
  return {
    ...state,
    version: 1,
    pendingInvite: false,
  };
}

export function dismissFeedbackInvitationInState(
  state: FeedbackTriggerState,
  now: number = Date.now(),
  currentVersion: string = APP_VERSION
): FeedbackTriggerState {
  return {
    ...state,
    version: 1,
    pendingInvite: false,
    dismissedUntil: now + FEEDBACK_DISMISS_SUPPRESS_MS,
    dismissedVersion: currentVersion,
    lastAppVersion: currentVersion,
    lastPromptedAt: now,
  };
}

export function markFeedbackSubmittedInState(
  state: FeedbackTriggerState,
  now: number = Date.now(),
  currentVersion: string = APP_VERSION
): FeedbackTriggerState {
  return {
    ...state,
    version: 1,
    pendingInvite: false,
    submittedUntil: now + FEEDBACK_SUBMIT_SUPPRESS_MS,
    submittedVersion: currentVersion,
    lastAppVersion: currentVersion,
    lastPromptedAt: now,
  };
}

export function recordSuccessfulExport(
  now: number = Date.now(),
  currentVersion: string = APP_VERSION
): FeedbackTriggerState {
  const next = recordSuccessfulExportInState(loadFeedbackTriggerState(), now, currentVersion);
  saveFeedbackTriggerState(next);
  return next;
}

export function clearPendingFeedbackInvite(): FeedbackTriggerState {
  const next = clearPendingFeedbackInviteInState(loadFeedbackTriggerState());
  saveFeedbackTriggerState(next);
  return next;
}

export function dismissFeedbackInvitation(
  now: number = Date.now(),
  currentVersion: string = APP_VERSION
): FeedbackTriggerState {
  const next = dismissFeedbackInvitationInState(loadFeedbackTriggerState(), now, currentVersion);
  saveFeedbackTriggerState(next);
  return next;
}

export function markFeedbackSubmitted(
  now: number = Date.now(),
  currentVersion: string = APP_VERSION
): FeedbackTriggerState {
  const next = markFeedbackSubmittedInState(loadFeedbackTriggerState(), now, currentVersion);
  saveFeedbackTriggerState(next);
  return next;
}

export function validateFeedbackDraft(draft: FeedbackDraft): {
  valid: boolean;
  errors: FeedbackValidationErrors;
} {
  const errors: FeedbackValidationErrors = {};
  if (
    typeof draft.rating !== 'number' ||
    !Number.isInteger(draft.rating) ||
    draft.rating < 1 ||
    draft.rating > 5
  ) {
    errors.rating = 'Please select a star rating from 1 to 5.';
  }

  const message = (draft.message ?? '').trim();
  if (message.length > 2000) {
    errors.message = 'Written review must be 2,000 characters or fewer.';
  }

  const name = (draft.name ?? '').trim();
  if (name.length > 120) {
    errors.name = 'Name must be 120 characters or fewer.';
  }

  const email = (draft.email ?? '').trim();
  if (email.length > 0 && (!EMAIL_PATTERN.test(email) || email.length > 254)) {
    errors.email = 'Please enter a valid email address or leave it blank.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function detectDeviceCategory(width?: number): FeedbackDeviceCategory {
  const w =
    typeof width === 'number'
      ? width
      : typeof window !== 'undefined'
      ? window.innerWidth
      : 1280;
  if (w < 768) return 'mobile';
  if (w < 1024) return 'tablet';
  return 'desktop';
}

export function detectSupabaseDeviceType(
  deviceCategory: FeedbackDeviceCategory
): 'Android phone' | 'iPhone' | 'Windows laptop' | 'Mac' | 'Tablet' | 'Other' {
  if (typeof navigator !== 'undefined') {
    const ua = navigator.userAgent || '';
    if (/iPhone/i.test(ua)) return 'iPhone';
    if (/iPad|Tablet/i.test(ua) || deviceCategory === 'tablet') return 'Tablet';
    if (/Android/i.test(ua)) return 'Android phone';
    if (/Macintosh|Mac OS X/i.test(ua)) return 'Mac';
    if (/Windows/i.test(ua)) return 'Windows laptop';
  }
  return deviceCategory === 'tablet' ? 'Tablet' : 'Other';
}

function createFeedbackId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function buildFeedbackSubmission(
  draft: FeedbackDraft,
  options?: {
    appVersion?: string;
    deviceCategory?: FeedbackDeviceCategory;
    timestamp?: string;
  }
): FeedbackSubmission {
  const rating = draft.rating as FeedbackRating;
  const message = draft.message?.replace(/\u0000/g, '').trim();
  const name = draft.name?.replace(/\u0000/g, '').trim();
  const email = draft.email?.replace(/\u0000/g, '').trim();

  return {
    id: createFeedbackId(),
    rating,
    ...(message ? { message } : {}),
    ...(name ? { name } : {}),
    ...(email ? { email } : {}),
    appVersion: options?.appVersion ?? APP_VERSION,
    deviceCategory: options?.deviceCategory ?? detectDeviceCategory(),
    timestamp: options?.timestamp ?? new Date().toISOString(),
  };
}

/**
 * Maps STILLMARK review submissions onto the existing `public.feedback_responses`
 * schema in STILLMARK INSIGHTS (`001_init_feedback.sql`) without breaking legacy records.
 */
export function buildSupabaseFeedbackPayload(submission: FeedbackSubmission) {
  const r = submission.rating;
  const reviewText = submission.message ?? null;
  const metadataNote = JSON.stringify({
    source: 'stillmark-app',
    appVersion: submission.appVersion,
    deviceCategory: submission.deviceCategory,
    submittedAt: submission.timestamp,
  });

  return {
    submission_token: submission.id,
    name: submission.name ?? null,
    email: submission.email ?? null,
    device_type: detectSupabaseDeviceType(submission.deviceCategory),
    access_method:
      submission.deviceCategory === 'desktop' ? 'Desktop browser' : 'Mobile browser',
    first_impression_rating: r,
    ease_of_use: 'Average',
    editing_start_clarity: 'Yes, immediately',
    editing_ratings: {
      upload_experience: r,
      template_selection: r,
      template_design_quality: r,
      cropping_positioning: r,
      background_customization: r,
      typography_customization: r,
      exif_display: r,
      camera_logo_accuracy: r,
      live_preview: r,
      export_experience: r,
    },
    editing_comments: metadataNote.slice(0, 2000),
    perceived_speed: 'Average',
    experienced_lag: 'No',
    loading_problems: { had_issues: false, details: null },
    bug_categories: ['No bugs'],
    bug_description: null,
    bug_context: null,
    expected_behavior: null,
    actual_behavior: null,
    screenshot_path: null,
    favourite_part: reviewText,
    disliked_part: null,
    confusing_part: null,
    requested_features: null,
    future_usage_intent: 'Maybe',
    recommendation_score: r * 2,
    final_comments: reviewText,
  };
}

export function getSupabaseFeedbackConfig(
  override?: Partial<SupabaseFeedbackConfig> | null
): SupabaseFeedbackConfig | null {
  if (override === null) return null;

  let envUrl = '';
  let envKey = '';
  try {
    const metaEnv = (import.meta as unknown as { env?: Record<string, unknown> }).env;
    if (typeof metaEnv?.VITE_SUPABASE_URL === 'string') {
      envUrl = metaEnv.VITE_SUPABASE_URL.trim();
    }
    if (typeof metaEnv?.VITE_SUPABASE_ANON_KEY === 'string') {
      envKey = metaEnv.VITE_SUPABASE_ANON_KEY.trim();
    }
  } catch {
    // Non-Vite test runtime
  }

  const url = (override?.url ?? envUrl).replace(/\/+$/, '');
  const anonKey = override?.anonKey ?? envKey;

  if (
    !url ||
    !anonKey ||
    url.includes('your-project-ref') ||
    anonKey.includes('your-supabase-anon-key')
  ) {
    return null;
  }

  return { url, anonKey };
}

export function isFeedbackBackendConfigured(
  override?: Partial<SupabaseFeedbackConfig> | null
): boolean {
  return getSupabaseFeedbackConfig(override) !== null;
}

export async function submitFeedback(
  draft: FeedbackDraft,
  options?: {
    supabaseConfig?: Partial<SupabaseFeedbackConfig> | null;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
  }
): Promise<SubmitFeedbackResult> {
  const validation = validateFeedbackDraft(draft);
  if (!validation.valid) {
    const firstError =
      validation.errors.rating ||
      validation.errors.email ||
      validation.errors.message ||
      validation.errors.name ||
      'Please check your review entries.';
    return {
      ok: false,
      reason: 'validation',
      message: firstError,
      errors: validation.errors,
    };
  }

  const config = getSupabaseFeedbackConfig(options?.supabaseConfig);
  if (!config) {
    return {
      ok: false,
      reason: 'backend-unavailable',
      message:
        'Review service is not connected yet. Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to submit reviews.',
    };
  }

  const submission = buildFeedbackSubmission(draft);
  const supabasePayload = buildSupabaseFeedbackPayload(submission);
  const body = JSON.stringify(supabasePayload);
  if (body.length > MAX_PAYLOAD_BYTES) {
    return {
      ok: false,
      reason: 'validation',
      message: 'Review payload exceeds maximum allowed size.',
    };
  }

  const fetchFn = options?.fetchImpl ?? (typeof fetch === 'function' ? fetch : null);
  if (!fetchFn) {
    return {
      ok: false,
      reason: 'network',
      message: 'Network client is unavailable in this environment.',
    };
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutMs = options?.timeoutMs ?? 12000;
  const timer =
    controller && typeof setTimeout === 'function'
      ? setTimeout(() => controller.abort(), timeoutMs)
      : null;

  try {
    const response = await fetchFn(`${config.url}/rest/v1/feedback_responses`, {
      method: 'POST',
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${config.anonKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body,
      ...(controller ? { signal: controller.signal } : {}),
    });

    if (!response.ok) {
      let detail = '';
      try {
        const errJson = (await response.json()) as { message?: string };
        if (errJson?.message) detail = errJson.message;
      } catch {
        // Ignore unparseable error body
      }
      return {
        ok: false,
        reason: 'server',
        message: detail
          ? `Could not submit review (${detail}). Your notes were kept so you can retry.`
          : `Review service returned an error (${response.status}). Your notes were kept so you can retry.`,
      };
    }

    markFeedbackSubmitted();
    return { ok: true, submission };
  } catch {
    return {
      ok: false,
      reason: 'network',
      message:
        'Network error while submitting your review. Your notes were preserved — please try again.',
    };
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}
