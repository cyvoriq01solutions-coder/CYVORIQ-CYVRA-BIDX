import { SettlementsPanel } from "@cyvra/staff-web";

/** Live marketplace auctions oversight & manual close/settlement panel for Admin staff. */
export function MarketplacePage() {
  return (
    <SettlementsPanel
      kicker="Auction Floor & Clearing"
      title="Marketplace oversight"
      lead="Monitor live auctions, manually close ended lots, and review post-auction settlement status."
    />
  );
}
