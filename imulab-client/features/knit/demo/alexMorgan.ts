/**
 * The one fictional member used across demo screens, so no two screens disagree.
 * Demo builds only: see useDemo. None of this is a real result, offer or approved claim.
 */
export const alexMorgan = {
  genetics: { variants: 42, status: "Ready" },
  microbiome: { detail: "Kit posted / return by 20 November", status: "Due" },
  learn: { author: "Dr Karan Rajan", initials: "KR", title: "Why your lab range and your performance range differ", detail: "6 min / surgeon, educator and author" },
  retest: "Retest due 12 February / book now and save 15%",
} as const;
