/**
 * Commerce contracts shared by creator offers and future checkout integrations.
 * This repository currently has no server checkout or verified payment provider.
 */
export type CommerceProductType = "video" | "playlist" | "collection" | "course";
export type CommerceAccessType = "one_time" | "rental" | "subscription";

export interface CommerceOffer {
  /** Stable product identity, independent of the underlying content ID. */
  productId: string;
  productType: Exclude<CommerceProductType, "video" | "course">;
  enabled: boolean;
  accessType: "one_time" | "rental";
  price: number;
  currency: "INR";
  rentalDays?: number;
  updatedAt: string;
}

/** A verified payment record must be created server-side by a trusted provider webhook. */
export interface CommerceOrder {
  id: string;
  buyerProfileId: string;
  sellerProfileId: string;
  productId: string;
  productType: CommerceProductType;
  amount: number;
  currency: string;
  provider: string;
  providerTransactionId: string;
  status: "pending" | "paid" | "refunded" | "failed";
  createdAt: string;
}

/** Access is granted by an entitlement, never by a client-side price flag. */
export interface CommerceEntitlement {
  id: string;
  buyerProfileId: string;
  productId: string;
  productType: CommerceProductType;
  orderId: string;
  grantedAt: string;
  expiresAt?: string;
  revokedAt?: string;
}
