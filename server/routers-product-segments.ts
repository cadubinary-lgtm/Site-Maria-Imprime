import { router, publicProcedure } from "./_core/trpc";
import { adminOrManusAuthProcedure } from "./routers-admin-auth";
import { z } from "zod";
import {
  addSegmentToProduct,
  removeSegmentFromProduct,
  getProductSegments,
  updateProductSegments,
  getAllSegments,
  getProductsBySegment,
  getActiveProductsBySegment,
  getAllActiveProducts,
} from "./db-product-segments";

const adminAnyProcedure = adminOrManusAuthProcedure;

export const productSegmentsRouter = router({
  // Obter todos os segmentos disponíveis (PÚBLICO - catálogo)
  getAllSegments: publicProcedure.query(async () => {
    return await getAllSegments();
  }),

  // Obter segmentos de um produto (PÚBLICO - catálogo)
  getProductSegments: publicProcedure
    .input(z.number())
    .query(async ({ input: productId }) => {
      return await getProductSegments(productId);
    }),

  // Adicionar segmento a um produto (ADMIN)
  addSegment: adminAnyProcedure
    .input(
      z.object({
        productId: z.number(),
        segmentId: z.number(),
      })
    )
    .mutation(async ({ input }) => {
      return await addSegmentToProduct(input.productId, input.segmentId);
    }),

  // Remover segmento de um produto (ADMIN)
  removeSegment: adminAnyProcedure
    .input(
      z.object({
        productId: z.number(),
        segmentId: z.number(),
      })
    )
    .mutation(async ({ input }) => {
      return await removeSegmentFromProduct(input.productId, input.segmentId);
    }),

  // Atualizar múltiplos segmentos de um produto (ADMIN)
  updateSegments: adminAnyProcedure
    .input(
      z.object({
        productId: z.number(),
        segmentIds: z.array(z.number()),
      })
    )
    .mutation(async ({ input }) => {
      return await updateProductSegments(input.productId, input.segmentIds);
    }),

  // Obter produtos por segmento (PÚBLICO - catálogo)
  getProductsBySegment: publicProcedure
    .input(z.number())
    .query(async ({ input: segmentId }) => {
      return await getActiveProductsBySegment(segmentId);
    }),

  getAllActiveProducts: publicProcedure.query(async () => {
    return await getAllActiveProducts();
  }),

  getProductsBySegmentAdmin: adminAnyProcedure
    .input(z.number())
    .query(async ({ input: segmentId }) => {
      return await getProductsBySegment(segmentId);
    }),
});
