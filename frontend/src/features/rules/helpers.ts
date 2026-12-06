import type {Rule} from '../../types/domain';export const activeRules=(rows:Rule[])=>rows.filter(r=>r.enabled);
