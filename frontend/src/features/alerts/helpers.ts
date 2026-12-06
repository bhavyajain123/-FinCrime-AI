import type {Alert} from '../../types/domain';export const activeAlerts=(rows:Alert[])=>rows.filter(a=>a.status!=='Closed');
