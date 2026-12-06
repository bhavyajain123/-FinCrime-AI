import type {Transaction,Alert,CaseRecord,Entity,Rule,AuditEvent} from "../types/domain";
export const transactions:Transaction[]=[
{id:"TX-90231",customer:"Aarav Mehta",account:"AC-***-1842",amount:482000,channel:"Wire",country:"India",score:96,risk:"Critical",status:"Blocked",date:"2026-12-04T10:42:00+05:30",description:"Rapid transfers to new beneficiaries"},
{id:"TX-90230",customer:"Northstar Imports",account:"AC-***-9921",amount:128500,channel:"SWIFT",country:"Singapore",score:88,risk:"High",status:"Flagged",date:"2026-12-04T10:18:00+05:30",description:"Cross-border transfer anomaly"},
{id:"TX-90229",customer:"Priya Sharma",account:"AC-***-4018",amount:78500,channel:"UPI",country:"India",score:72,risk:"High",status:"Flagged",date:"2026-12-04T09:55:00+05:30",description:"Unusual transaction velocity"},
{id:"TX-90228",customer:"Meridian Trading",account:"AC-***-2219",amount:9400,channel:"Card",country:"Germany",score:43,risk:"Medium",status:"Cleared",date:"2026-12-04T09:31:00+05:30",description:"Within expected activity"},
{id:"TX-90227",customer:"Kabir Enterprises",account:"AC-***-0981",amount:2200,channel:"UPI",country:"India",score:18,risk:"Low",status:"Cleared",date:"2026-12-04T09:02:00+05:30",description:"Routine payment"},
{id:"TX-90226",customer:"BluePeak Holdings",account:"AC-***-3307",amount:215000,channel:"Wire",country:"United Kingdom",score:91,risk:"Critical",status:"Blocked",date:"2026-12-04T08:46:00+05:30",description:"Potential layering via related entities"},
{id:"TX-90225",customer:"Orchid Retail Pvt Ltd",account:"AC-***-7720",amount:66500,channel:"NEFT",country:"India",score:58,risk:"Medium",status:"Cleared",date:"2026-12-03T17:24:00+05:30",description:"Moderate deviation from baseline"},
{id:"TX-90224",customer:"Rohan Kapoor",account:"AC-***-1930",amount:510000,channel:"Wire",country:"UAE",score:94,risk:"Critical",status:"Flagged",date:"2026-12-03T16:50:00+05:30",description:"Large transfer to higher-risk jurisdiction"},
{id:"TX-90223",customer:"Silverline Exports",account:"AC-***-7002",amount:18400,channel:"SWIFT",country:"France",score:27,risk:"Low",status:"Cleared",date:"2026-12-03T15:12:00+05:30",description:"Expected supplier settlement"},
{id:"TX-90222",customer:"Nisha Verma",account:"AC-***-1154",amount:99000,channel:"UPI",country:"India",score:77,risk:"High",status:"Flagged",date:"2026-12-03T14:03:00+05:30",description:"Repeated transfers near review threshold"},
{id:"TX-90221",customer:"Cedar Finance",account:"AC-***-4410",amount:305000,channel:"Wire",country:"Hong Kong",score:86,risk:"High",status:"Flagged",date:"2026-12-03T12:42:00+05:30",description:"Unusual beneficiary network"},
{id:"TX-90220",customer:"Aman Gupta",account:"AC-***-5588",amount:7200,channel:"Card",country:"India",score:12,risk:"Low",status:"Cleared",date:"2026-12-03T11:15:00+05:30",description:"Routine card activity"}];
export const alerts:Alert[]=[
{id:"ALT-2048",title:"Potential layering pattern detected",entity:"Aarav Mehta",transactionId:"TX-90231",amount:482000,score:96,risk:"Critical",status:"New",typology:"Layering",assignee:"Unassigned",date:"2026-12-04T10:43:00+05:30",description:"Rapid movement across related accounts requires analyst review."},
{id:"ALT-2047",title:"High-risk beneficiary relationship",entity:"Northstar Imports",transactionId:"TX-90230",amount:128500,score:88,risk:"High",status:"Investigating",typology:"Beneficiary risk",assignee:"M. Singh",date:"2026-12-04T10:19:00+05:30",description:"Beneficiary links to entities with elevated risk indicators."},
{id:"ALT-2046",title:"Transaction velocity anomaly",entity:"Priya Sharma",transactionId:"TX-90229",amount:78500,score:72,risk:"High",status:"Escalated",typology:"Velocity",assignee:"A. Verma",date:"2026-12-04T09:56:00+05:30",description:"Frequency exceeds the customer's historical baseline."},
{id:"ALT-2045",title:"Unusual cross-border activity",entity:"BluePeak Holdings",transactionId:"TX-90226",amount:215000,score:91,risk:"Critical",status:"New",typology:"Cross-border",assignee:"Unassigned",date:"2026-12-04T08:47:00+05:30",description:"Funds moved across multiple jurisdictions in a short period."},
{id:"ALT-2044",title:"Threshold structuring indicator",entity:"Nisha Verma",transactionId:"TX-90222",amount:99000,score:77,risk:"High",status:"Investigating",typology:"Structuring",assignee:"S. Rao",date:"2026-12-03T14:04:00+05:30",description:"Repeated payments appear close to a review threshold."}];
export const cases:CaseRecord[]=[
{id:"CASE-771",title:"Layering investigation — Aarav Mehta",priority:"Critical",status:"Open",owner:"M. Singh",alertIds:["ALT-2048"],date:"2026-12-04T10:50:00+05:30",notes:"Review connected accounts and beneficiary history."},
{id:"CASE-770",title:"Beneficiary risk review",priority:"High",status:"In Review",owner:"A. Verma",alertIds:["ALT-2047"],date:"2026-12-03T12:20:00+05:30",notes:"Validate business ownership information."},
{id:"CASE-769",title:"Cross-border activity assessment",priority:"Critical",status:"Escalated",owner:"S. Rao",alertIds:["ALT-2045","ALT-2046"],date:"2026-12-02T09:15:00+05:30",notes:"Enhanced review required."}];
export const entities:Entity[]=[
{id:"ENT-1001",name:"Aarav Mehta",kind:"Individual",country:"India",score:96,risk:"Critical",connections:18,date:"2026-12-04T10:42:00+05:30"},
{id:"ENT-1002",name:"Northstar Imports",kind:"Business",country:"Singapore",score:88,risk:"High",connections:12,date:"2026-12-04T10:18:00+05:30"},
{id:"ENT-1003",name:"BluePeak Holdings",kind:"Business",country:"United Kingdom",score:91,risk:"Critical",connections:9,date:"2026-12-04T08:46:00+05:30"},
{id:"ENT-1004",name:"Priya Sharma",kind:"Individual",country:"India",score:72,risk:"High",connections:6,date:"2026-12-04T09:55:00+05:30"},
{id:"ENT-1005",name:"Meridian Trading",kind:"Business",country:"Germany",score:43,risk:"Medium",connections:4,date:"2026-12-04T09:31:00+05:30"},
{id:"ENT-1006",name:"Kabir Enterprises",kind:"Business",country:"India",score:18,risk:"Low",connections:2,date:"2026-12-04T09:02:00+05:30"}];
export const rules:Rule[]=[
{id:"RULE-001",name:"Rapid movement across accounts",category:"Velocity",severity:"Critical",threshold:90,enabled:true,description:"Flags rapid movement between linked accounts."},
{id:"RULE-002",name:"High-risk jurisdiction exposure",category:"Geography",severity:"High",threshold:75,enabled:true,description:"Flags transfers involving elevated jurisdiction risk."},
{id:"RULE-003",name:"Dormant account reactivation",category:"Behavioral",severity:"Medium",threshold:55,enabled:true,description:"Detects sudden activity after a dormant period."},
{id:"RULE-004",name:"Unusual cash structuring",category:"Structuring",severity:"High",threshold:80,enabled:false,description:"Detects repeated deposits near configured thresholds."}];
export const audit:AuditEvent[]=[
{id:"AUD-1001",actor:"System AI",action:"Risk score recalculated for TX-90231",module:"Risk engine",date:"2026-12-04T10:42:18+05:30",type:"System"},
{id:"AUD-1002",actor:"M. Singh",action:"Alert ALT-2047 assigned",module:"Alert management",date:"2026-12-04T10:28:04+05:30",type:"User"},
{id:"AUD-1003",actor:"A. Verma",action:"Case CASE-770 opened",module:"Case management",date:"2026-12-04T10:20:00+05:30",type:"User"},
{id:"AUD-1004",actor:"System AI",action:"Model health check completed",module:"Model monitoring",date:"2026-12-04T09:51:33+05:30",type:"System"}];
