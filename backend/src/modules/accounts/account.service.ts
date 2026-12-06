
import {randomBytes} from "node:crypto";
import mongoose from "mongoose";
import Account from "./Account.model.js";
import Customer from "../customers/Customer.model.js";
import {ApiError} from "../../utils/ApiError.js";

type AccountFilters = {search?: unknown;customerId?: unknown;status?: unknown;accountType?: unknown;page?: unknown;limit?: unknown;
};

const getPageNumber = (value: unknown, fallback: number) => {
  const number = Number(value);
  return Number.isInteger(number) && number > 0
    ? number
      : fallback;
};

export const createAccount = async (
  data:{
    customerId: string;
    accountType: string;
    currency: string;
    branch?: string;
  },
  userId: string
) =>{
  const customer = await Customer.findOne({
    _id: data.customerId,
    isActive: true
  });

  if (!customer) {
    throw new ApiError(404, "Active customer not found");
  }

  if (customer.kycStatus !== "verified") {
    throw new ApiError(
      400,
      "Customer KYC must be verified before account opening"
    );
  }


  let accountNumber = "";
  let accountExists = true;

  while (accountExists) {
    accountNumber = `ACCT-${randomBytes(8)
      .toString("hex")
      .toUpperCase()}`;

    accountExists = Boolean(
      await Account.exists({ accountNumber })
    );
  }

  const account = await Account.create({
    accountNumber,
    customer: customer._id,
    accountType: data.accountType,
    currency: data.currency,
    branch: data.branch,
    balanceMinor: 0,
    status: "active",
    createdBy: userId
  });

  return account.populate("customer", "fullName customerCode email");
};

export const getAccounts = async (filters: AccountFilters) => {
  const page = getPageNumber(filters.page, 1);
  const limit = Math.min(getPageNumber(filters.limit, 10), 100);

  const query: Record<string, unknown> = {};

  if (typeof filters.search === "string" && filters.search.trim()) {
    const search = filters.search.trim().replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    query.$or = [
      { accountNumber: { $regex: search, $options: "i" } },
      { branch: { $regex: search, $options: "i" } }
    ];
  }

  if (filters.customerId !== undefined) {
    if (
      typeof filters.customerId !== "string" ||
      !mongoose.isValidObjectId(filters.customerId)
    ) {
      throw new ApiError(400, "Invalid customer ID");
    }

    query.customer = filters.customerId;
  }

  if (filters.status !== undefined) {
    if (
      typeof filters.status !== "string" ||
      !["active", "frozen", "closed"].includes(filters.status)
    ) {
      throw new ApiError(400, "Invalid account status");
    }

    query.status = filters.status;
  }

  if (filters.accountType !== undefined) {
    if (
      typeof filters.accountType !== "string" ||
      !["savings", "current", "business"].includes(filters.accountType)
    ) {
      throw new ApiError(400, "Invalid account type");
    }

    query.accountType = filters.accountType;
  }

  const skip = (page - 1) * limit;

  const [accounts, total] = await Promise.all([
    Account.find(query)
      .populate("customer", "fullName customerCode email")
      .populate("createdBy", "name email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),

    Account.countDocuments(query)
  ]);

  return {
    accounts,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    }
  };
};

export const getAccountById = async (id: string) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, "Invalid account ID");
  }

  const account = await Account.findById(id)
    .populate("customer", "fullName customerCode email")
    .populate("createdBy", "name email")
    .populate("updatedBy", "name email");

  if (!account) {
    throw new ApiError(404, "Account not found");
  }

  return account;
};

export const updateAccountStatus = async (
  id: string,
  status: "active" | "frozen" | "closed",
  userId: string
) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, "Invalid account ID");
  }

  const account = await Account.findById(id);

  if (!account) {
    throw new ApiError(404, "Account not found");
  }

 
  if (account.status === "closed") {
    throw new ApiError(
      400,
      "Closed accounts cannot be reopened"
    );
  }

 
  if (status === "closed" && account.balance !== 0) {
    throw new ApiError(
      400,
      "Account must have zero balance before closing"
    );
  }

  account.status = status;
  account.updatedBy = new mongoose.Types.ObjectId(userId);

  if (status === "closed") {
    account.closedAt = new Date();
  }

  await account.save();

  return account.populate("customer", "fullName customerCode email");
};
