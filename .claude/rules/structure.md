# Structure rules
- Reuse before adding: search for an existing const, helper, type or component first. Add one only when it removes duplication (2+ uses); no one-off utils, consts or types.
- One file, one job, about 100 lines max. No folder for files under 40 lines. Keep module paths that tests mock (`ai/*.js`) stable.
- Zod schemas and their inferred types live in `packages/shared/src/schemas/<domain>.ts`, exported through `index.ts` only.
- Web: `features/<name>/{api.ts,components/}` for domain code; `lib/` for cross-feature helpers (`http.ts`, `use-load.ts`); `app/` pages stay thin.
- Components hold markup and local UI state; fetch calls live in the feature's `api.ts`, repeated load/redirect logic in a hook.
- Prompts live in `services/prompt.ts`; env names in `env.ts`; a constant used once stays next to its use.
