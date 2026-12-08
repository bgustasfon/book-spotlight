// Every piece of on-screen text lives here so wording can change in one place (SPEC 15).
// No em dashes. Student text is short and warm; adult text is plain and specific.

export const STRINGS = {
  defaultBannerTitle: 'Book Spotlight',

  // Shown in demo mode so nobody mistakes sample books for the real collection.
  demoBadge: 'Demo books',

  // ?grid=1 overlay labels (for Brad, lining up art).
  grid: {
    sign: 'Sign area',
    bottomBar: 'Bottom bar',
    slot: (n) => `Slot ${n}`,
    standLine: (y) => `Stand line y = ${y}`,
  },
};
