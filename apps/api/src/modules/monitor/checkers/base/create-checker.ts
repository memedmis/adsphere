import type { CheckerContext, CheckerResult, MonitorChecker } from '../types';
import { buildResult } from '../types';

type CheckerRunFn = (
  ctx: CheckerContext,
) => Omit<CheckerResult, 'id' | 'category' | 'title' | 'description' | 'url' | 'checkedAt' | 'status'> & {
  severity: CheckerResult['severity'];
};

export function createChecker(def: {
  id: string;
  category: MonitorChecker['category'];
  title: string;
  description: string;
  run: CheckerRunFn;
}): MonitorChecker {
  return {
    id: def.id,
    category: def.category,
    title: def.title,
    description: def.description,
    run(ctx) {
      const partial = def.run(ctx);
      return buildResult(def, ctx, partial);
    },
  };
}
