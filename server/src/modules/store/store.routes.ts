import { Router } from "express";
import { z } from "zod";
import { authenticate, authorize } from "../../middleware/authenticate";
import { validate } from "../../middleware/validate";
import { userLimiter } from "../../middleware/rateLimiter";
import { Role } from "../../types";
import * as StoreController from "./store.controller";

export const storeRouter = Router();
storeRouter.use(authenticate, userLimiter);

const purchaseSchema = z.object({
  itemId: z.string().min(1, "معرّف العنصر مطلوب"),
});

const equipSchema = z.object({
  itemId: z.string().min(1).nullable(),
  kind: z.enum(["theme", "animation"]),
});

// GET  /api/store                  — student's balance, owned items & catalog
storeRouter.get("/", authorize(Role.STUDENT), StoreController.getStoreOverview);

// POST /api/store/purchase         — student buys & auto-equips a theme/animation
storeRouter.post(
  "/purchase",
  authorize(Role.STUDENT),
  validate(purchaseSchema),
  StoreController.purchaseItem
);

// PATCH /api/store/equip           — student equips or unequips an owned item
storeRouter.patch(
  "/equip",
  authorize(Role.STUDENT),
  validate(equipSchema),
  StoreController.equipItem
);

// GET /api/store/profile/:userId   — anyone views a student's themed profile
storeRouter.get("/profile/:userId", StoreController.getPublicProfile);
