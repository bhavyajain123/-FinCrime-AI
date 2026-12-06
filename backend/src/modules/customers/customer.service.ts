import {randomUUID} from "node:crypto";
import mongoose from "mongoose";
import Customer from "./Customer.model.js";
import {ApiError} from "../../utils/ApiError.js";

type CustomerFilters={
     search?: unknown;
  riskLevel?: unknown;
  kycStatus?: unknown;
  page?: unknown;
  limit?: unknown;
};
const getPageNumber=(value:unknown, fallback:number)=>{
    const number= Number(value);
    return Number.isInteger(number) && number>0 ? number:fallback;
};

export const createCustomer= async(
    data:{
         fullName: string;
    email?: string;
    phone?: string;
    country: string;
    occupation?: string;
    address?: string;
    },
    userId:string
)=>{
    const customer= await Customer.create({
        ...data,
            customerCode: `CUST-${randomUUID().slice(0, 8).toUpperCase()}`,
    createdBy: userId,
    kycStatus: "pending",
    riskLevel: "low"
    });
    return customer;
};


export const getCustomers = async (filters: CustomerFilters) => {
  const page = getPageNumber(filters.page, 1);
  const limit = Math.min(getPageNumber(filters.limit, 10), 100);

  const query: Record<string, unknown> = {
    isActive: true
  };

  if (typeof filters.search === "string" && filters.search.trim()) {
    const search = filters.search.trim().replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    query.$or = [
      { fullName: { $regex: search, $options: "i" } },
      { email: { $regex: search, $options: "i" } },
      { customerCode: { $regex: search, $options: "i" } }
    ];
  }

  if (filters.riskLevel !== undefined) {
    if (
      typeof filters.riskLevel !== "string" ||
      !["low", "medium", "high", "critical"].includes(filters.riskLevel)
    ) {
      throw new ApiError(400, "Invalid risk level");
    }

    query.riskLevel = filters.riskLevel;
  }

  if (filters.kycStatus !== undefined) {
    if (
      typeof filters.kycStatus !== "string" ||
      !["pending", "verified", "rejected"].includes(filters.kycStatus)
    ) {
      throw new ApiError(400, "Invalid KYC status");
    }

    query.kycStatus = filters.kycStatus;
  }

  const skip = (page - 1) * limit;

  const [customers, total] = await Promise.all([
    Customer.find(query)
      .populate("createdBy", "name email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),

    Customer.countDocuments(query)
  ]);

  return {
    customers,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    }
  };
};

export const getCustomerById= async(id:string)=>{
    if(!mongoose.isValidObjectId(id)){
        throw new ApiError(400,"invalid customer id");
    }

    const customer= await Customer.findOne({
        _id:id,
        isActive:true
    }).populate("createdBy","name email");

    if(!customer){
        throw new ApiError(404,"customer not found");
    }
    return customer;
};
export const updateCustomer= async(
    id:String,
    data: Record<string,unknown>
)=>{
    if(!mongoose.isValidObjectId(id)){
        throw new ApiError(400,"invalid customer id");
    }
      const customer = await Customer.findOne({
    _id: id,
    isActive: true
  });
  if(!customer){
    throw new ApiError(404,"customer not found");
  }
  Object.assign(customer,data);
  await customer.save();
  return customer;
};
export const deactivateCustomer = async (id: string) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, "Invalid customer ID");
  }

  const customer = await Customer.findOneAndUpdate(
    { _id: id, isActive: true },
    { $set: { isActive: false } },
    { new: true }
  );

  if (!customer) {
    throw new ApiError(404, "Customer not found or already inactive");
  }

  return customer;
};