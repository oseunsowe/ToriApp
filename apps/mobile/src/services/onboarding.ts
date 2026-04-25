import { storage } from './storage';

const ONBOARDING_PERMISSIONS_KEY = 'onboarding_permissions_state';
const ONBOARDING_LOCATION_LABEL_KEY = 'onboarding_location_label';

export interface OnboardingPermissionsState {
  contactsGranted: boolean;
  locationGranted: boolean;
  completedAt: string;
}

export async function saveOnboardingPermissionsState(
  state: OnboardingPermissionsState
): Promise<void> {
  await storage.setItem(ONBOARDING_PERMISSIONS_KEY, JSON.stringify(state));
}

export async function getOnboardingPermissionsState(): Promise<OnboardingPermissionsState | null> {
  const raw = await storage.getItem(ONBOARDING_PERMISSIONS_KEY);
  if (!raw) return null;

  try {
    return JSON.parse(raw) as OnboardingPermissionsState;
  } catch {
    return null;
  }
}

export async function saveLocationLabel(label: string): Promise<void> {
  await storage.setItem(ONBOARDING_LOCATION_LABEL_KEY, label);
}

export async function getSavedLocationLabel(): Promise<string | null> {
  return storage.getItem(ONBOARDING_LOCATION_LABEL_KEY);
}
