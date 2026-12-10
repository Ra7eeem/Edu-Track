import { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import { sendSuccess } from "../../utils/response";
import * as StoreService from "./store.service";

export const getStoreOverview = asyncHandler(async (req: Request, res: Response) => {
  const result = await StoreService.getStoreOverview(req.user!.userId);
  sendSuccess(res, result);
});

export const purchaseItem = asyncHandler(async (req: Request, res: Response) => {
  const { itemId } = req.body as { itemId: string };
  const result = await StoreService.purchaseShopItem(req.user!.userId, itemId);
  sendSuccess(res, result, 200, "تم الشراء والتفعيل بنجاح!");
});

export const equipItem = asyncHandler(async (req: Request, res: Response) => {
  const { itemId, kind } = req.body as { itemId: string | null; kind: "theme" | "animation" };
  const result = await StoreService.equipShopItem(req.user!.userId, itemId, kind);
  sendSuccess(res, result, 200, itemId ? "تم تفعيل المظهر بنجاح" : "تم إلغاء التفعيل");
});

export const getPublicProfile = asyncHandler(async (req: Request, res: Response) => {
  const result = await StoreService.getPublicStudentProfile(String(req.params.userId));
  sendSuccess(res, result);
});
