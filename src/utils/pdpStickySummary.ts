export interface StickyBarVisibilityInput {
  buyButtonTop: number;
  buyButtonBottom: number;
  viewportHeight: number;
  scrollY: number;
  /** Minimum scroll distance before showing the sticky bar when the buy button is still below the fold */
  earlyMobileScrollThreshold?: number;
}

export interface NextTierUpsellLike {
  diff: number;
  minQty: number;
  price: number;
  savingsPerPiece: number;
}

export interface StickySavingsNudge {
  targetQty: number;
  addQty: number;
  targetUnitPrice: number;
  savingsPerUnit: number;
  totalSavingsAtTarget: number;
  shortLabel: string;
}

/**
 * Determines whether the PDP sticky conversion bar should be visible:
 * - Always hidden when the primary buy button is currently visible inside the viewport (prevents duplicate CTAs).
 * - Visible once the user scrolls past the primary buy button (buyButtonBottom < 0).
 * - Also visible on tall/mobile screens once the user scrolls past the hero gallery (scrollY >= threshold)
 *   while the primary buy button is still off-screen below the fold.
 */
export function shouldShowStickyBuyBar({
  buyButtonTop,
  buyButtonBottom,
  viewportHeight,
  scrollY,
  earlyMobileScrollThreshold = 240,
}: StickyBarVisibilityInput): boolean {
  const isMainButtonVisible = buyButtonBottom > 0 && buyButtonTop < viewportHeight;
  if (isMainButtonVisible) return false;

  if (buyButtonBottom <= 0) return true;
  if (scrollY >= earlyMobileScrollThreshold && buyButtonTop >= viewportHeight) return true;

  return false;
}

/**
 * Computes a concise, honest bulk-tier upgrade nudge for the sticky PDP bar.
 * Returns null if the buyer is already on the highest bulk slab or exceeds max online quote qty.
 */
export function buildStickySavingsNudge(params: {
  nextTierUpsell?: NextTierUpsellLike | null;
  quantity: number;
  maxQty?: number;
  unitLabel?: string;
}): StickySavingsNudge | null {
  const { nextTierUpsell, quantity, maxQty = 100, unitLabel = 'pc' } = params;
  if (!nextTierUpsell) return null;
  if (quantity > maxQty) return null;
  if (nextTierUpsell.diff <= 0 || nextTierUpsell.savingsPerPiece <= 0) return null;

  const totalSavingsAtTarget = Math.round(nextTierUpsell.savingsPerPiece * nextTierUpsell.minQty);
  return {
    targetQty: nextTierUpsell.minQty,
    addQty: nextTierUpsell.diff,
    targetUnitPrice: nextTierUpsell.price,
    savingsPerUnit: nextTierUpsell.savingsPerPiece,
    totalSavingsAtTarget,
    shortLabel: `+${nextTierUpsell.diff} → ₹${nextTierUpsell.price.toLocaleString('en-IN')}/${unitLabel}`,
  };
}
