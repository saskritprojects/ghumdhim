/**
 * Public catalog: verified + approved (pending/rejected/suspended hidden).
 */
export function publicListingFilter(extra = {}) {
  return {
    $and: [
      { verified: true },
      { listingStatus: 'approved' },
      ...(Object.keys(extra).length ? [extra] : []),
    ],
  };
}
