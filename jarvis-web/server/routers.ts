import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { completeWithProvider, deleteProviderConfig, listProviderConfigs, saveProviderConfig } from "./providerVault";

export const appRouter = router({
    // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  providers: router({
    list: protectedProcedure.query(({ ctx }) => listProviderConfigs(ctx.user.openId)),
    choose: protectedProcedure.input(z.object({ task: z.enum(["chat", "coding", "voice", "video"]) })).query(async ({ ctx, input }) => {
      const providers = await listProviderConfigs(ctx.user.openId);
      return providers.find(provider => provider.enabled === 1 && provider.taskTypes.includes(input.task)) ?? null;
    }),
    complete: protectedProcedure.input(z.object({
      task: z.enum(["chat", "coding"]),
      messages: z.array(z.object({ role: z.enum(["system", "user", "assistant"]), content: z.string().min(1).max(10000) })).min(1).max(30),
    })).mutation(({ ctx, input }) => completeWithProvider({ ...input, ownerOpenId: ctx.user.openId })),
    save: protectedProcedure.input(z.object({
      id: z.number().int().positive().optional(),
      provider: z.string().min(1).max(64),
      label: z.string().min(1).max(120),
      baseUrl: z.string().max(500).optional(),
      model: z.string().max(180).optional(),
      apiKey: z.string().max(2000).optional(),
      taskTypes: z.array(z.enum(["chat", "coding", "voice", "video"])).min(1),
      priority: z.number().int().min(1).max(999),
      enabled: z.boolean(),
    })).mutation(({ ctx, input }) => saveProviderConfig({ ...input, ownerOpenId: ctx.user.openId })),
    remove: protectedProcedure.input(z.object({ id: z.number().int().positive() })).mutation(({ ctx, input }) => deleteProviderConfig(ctx.user.openId, input.id).then(() => ({ success: true }))),
  }),

  // TODO: add feature routers here, e.g.
  // todo: router({
  //   list: protectedProcedure.query(({ ctx }) =>
  //     db.getUserTodos(ctx.user.id)
  //   ),
  // }),
});

export type AppRouter = typeof appRouter;
