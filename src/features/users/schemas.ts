import { z } from "zod";
import { APP_ROLES } from "@/lib/roles";

export const userAccessSchema = z.object({
  userId: z.uuid(),
  role: z.enum(APP_ROLES, "Elegí un rol válido"),
  active: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
});
