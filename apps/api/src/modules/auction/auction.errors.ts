import { DomainError } from "../../shared/domain-error.js";

export const AuctionErrors = {
  deviceNotOwned: () =>
    new DomainError("AUCTION_DEVICE_NOT_OWNED", "You do not own this device.", 403),
  deviceNotActive: () =>
    new DomainError(
      "AUCTION_DEVICE_NOT_ACTIVE",
      "Device must be ACTIVE (see /devices/:id/activate) before an auction can be created for it.",
      409
    ),
  deviceAlreadyHasAuction: () =>
    new DomainError("AUCTION_DEVICE_HAS_AUCTION", "This device already has an auction.", 409),
  notFound: () => new DomainError("AUCTION_NOT_FOUND", "Auction not found.", 404),
  notSeller: () =>
    new DomainError("AUCTION_NOT_SELLER", "Only the auction's seller can perform this action.", 403),
  notDraft: () =>
    new DomainError("AUCTION_NOT_DRAFT", "Only DRAFT auctions can be published.", 409),
  notPublished: () =>
    new DomainError("AUCTION_NOT_PUBLISHED", "Auction is not open for bidding.", 409),
  ended: () =>
    new DomainError("AUCTION_ENDED", "Auction end time has passed.", 409),
  notYetEnded: () =>
    new DomainError(
      "AUCTION_NOT_YET_ENDED",
      "Auction end time has not passed yet - cannot close.",
      409
    ),
  alreadyClosed: () => new DomainError("AUCTION_ALREADY_CLOSED", "Auction is already closed.", 409),
  sellerCannotBid: () =>
    new DomainError("AUCTION_SELLER_CANNOT_BID", "You cannot bid on your own auction.", 403),
  bidTooLow: (minimum: string) =>
    new DomainError("AUCTION_BID_TOO_LOW", `Bid must be at least ${minimum}.`, 422),
  wrongRoleForBidding: () =>
    new DomainError("AUCTION_BUYER_ROLE_REQUIRED", "Only users registered as BUYER can bid.", 403),
};
