import type {CaseRecord} from '../../types/domain';export const activeCases=(rows:CaseRecord[])=>rows.filter(c=>c.status!=='Closed');
