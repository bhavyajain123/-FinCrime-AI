import mongoose, {Schema, Document} from "mongoose";
export type KycStatus="pending"|"verified"|"rejected";
export type RiskLevel= "low"| "medium"| "high"|"critical";

export interface ICustomer extends Document{
     customerCode: string;
  fullName: string;
  email?: string;
  phone?: string;
  country: string;
  occupation?: string;
  address?: string;
  kycStatus: KycStatus;
  riskLevel: RiskLevel;
  isActive: boolean;
  createdBy: mongoose.Types.ObjectId;
}
const customerSchema= new Schema<ICustomer>({

    customerCode:{type:String, required:true, unique:true, index:true},
    fullName:{type:String, required:true, trim:true, minlength:2, maxlength:120},
    email:{type:String, lowercase:true, trim:true, sparse:true},
    phone:{type:String, trim:true},
    country:{type:String, required:true, trim:true},

    occupation:{type:String, trim:true},
    address:{type:String, trim:true},
    kycStatus:{type:String, enum:["pending","verified","rejected"], default:"pending"},
    riskLevel:{type:String, enum:["low","medium","high","critical"], default:"low"},
    isActive:{type:Boolean, default:true},
    createdBy:{type:Schema.Types.ObjectId, ref:"User", required:true}
},{timestamps:true}


);
customerSchema.index({ fullName: 1 });
customerSchema.index({ riskLevel: 1, kycStatus: 1 });

const Customer = mongoose.model<ICustomer>(
  "Customer",
  customerSchema
);

export default Customer;