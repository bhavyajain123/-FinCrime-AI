import type {AuditEvent} from '../../types/domain';export const searchAudit=(rows:AuditEvent[],q:string)=>rows.filter(a=>(a.actor+a.action+a.module).toLowerCase().includes(q.toLowerCase()));
