import jwt,{type SignOptions} from "jsonwebtoken";
import {env} from "../config/env.js";
import type { UserRole } from "../modules/users/User.model.js";
export const generateToken=(
    userId:string,
    role:UserRole
): string=>{
    return jwt.sign(
        {userId, role}, env.JWT_SECRET,
        {   
            expiresIn:env.JWT_EXPIRES_IN as SignOptions["expiresIn"]
        }
    );
};