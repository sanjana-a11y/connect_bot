/** Shared by the greeting and the pre-open teaser, so both personalize the same way. */
export function firstNameOf(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? "";
}
