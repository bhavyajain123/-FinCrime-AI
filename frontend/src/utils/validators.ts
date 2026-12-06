export const isValidEmail=(s:string)=>/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(s);export const isPositive=(n:number)=>Number.isFinite(n)&&n>0;
