// Cloudflare runs this for POST /api/pull. The work is in server/sync.ts.
import type { FunctionContext } from '../../server/cloudflare';
import { pull } from '../../server/sync';

export const onRequestPost = ({ request, env }: FunctionContext) => pull(request, env);
