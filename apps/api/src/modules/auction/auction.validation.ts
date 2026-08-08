import { z } from "zod";

export const createAuctionSchema = z.object({
  deviceId: z.string().uuid(),
  reservePrice: z.number().positive(),
  bidIncrement: z.number().positive().optional(),
  startTime: z.string().datetime(),
  endTime: z.string().datetime(),
});
export type CreateAuctionInput = z.infer<typeof createAuctionSchema>;

export const placeBidSchema = z.object({
  amount: z.number().positive(),
});
export type PlaceBidInput = z.infer<typeof placeBidSchema>;
