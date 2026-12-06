export const canManageRules=(role:string)=>role==='Admin';export const canInvestigate=(role:string)=>role==='Admin'||role==='Analyst';
