import {create} from "zustand";export const useToastStore=create<{message:string;show:(s:string)=>void;clear:()=>void}>(set=>({message:"",show:message=>set({message}),clear:()=>set({message:""})}));
