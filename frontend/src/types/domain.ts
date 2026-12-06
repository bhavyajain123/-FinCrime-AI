export type Risk="Low"|"Medium"|"High"|"Critical";
export type AlertStatus="New"|"Investigating"|"Escalated"|"Closed";
export type CaseStatus="Open"|"In Review"|"Escalated"|"Closed";
export interface Transaction{id:string;customer:string;account:string;amount:number;channel:string;country:string;score:number;risk:Risk;status:"Cleared"|"Flagged"|"Blocked";date:string;description:string}
export interface Alert{id:string;title:string;entity:string;transactionId:string;amount:number;score:number;risk:Risk;status:AlertStatus;typology:string;assignee:string;date:string;description:string}
export interface CaseRecord{id:string;title:string;priority:Risk;status:CaseStatus;owner:string;alertIds:string[];date:string;notes:string}
export interface Entity{id:string;name:string;kind:string;country:string;score:number;risk:Risk;connections:number;date:string}
export interface Rule{id:string;name:string;category:string;severity:Risk;threshold:number;enabled:boolean;description:string}
export interface AuditEvent{id:string;actor:string;action:string;module:string;date:string;type:"User"|"System"}
export interface User {
  id: string;
  name: string;
  email: string;
  role: "Admin" | "Analyst" | "Investigator";
}
