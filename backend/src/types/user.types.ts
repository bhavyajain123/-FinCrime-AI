import type {UserRole} from "../modules/users/User.model.js";
export type {UserRole};

export interface AuthenticateUser{id:string, role:UserRole;}

export interface UserSummary{
    id:string;
    name:string;
    email:string;
    role:UserRole;
    isActive:boolean;
}
export interface JwtUserPayload{
    userId:string;
    role:UserRole;
}