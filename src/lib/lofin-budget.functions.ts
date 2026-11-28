import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { fetchLofinBudget } from "./lofin-budget.server";
import type { LofinBudgetResponse } from "./lofin-budget-utils";

const inputSchema = z.object({
  name: z.string().min(1),
  province: z.string().nullable().optional(),
  district: z.string().nullable().optional(),
});

export const getLofinBudget = createServerFn({ method: "POST" })
  .inputValidator((data: z.infer<typeof inputSchema>) => inputSchema.parse(data))
  .handler(async ({ data }): Promise<LofinBudgetResponse> => {
    const apiKey = process.env["LOFIN_API_KEY"];
    if (!apiKey) {
      throw new Error("LOFIN_API_KEY is not configured");
    }
    return fetchLofinBudget(
      {
        name: data.name,
        province: data.province ?? null,
        district: data.district ?? null,
      },
      apiKey,
    );
  });