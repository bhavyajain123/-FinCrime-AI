
import {FilterQuery, Types} from "mongoose";
import AMLReview, {IAMLReview,AMLReviewStatus,AMLRiskLevel,} from "./AMLReview.model.js";
import Customer from "../customers/Customer.model.js";
import Account from "../accounts/Account.model.js";
import Transaction from "../transactions/Transaction.model.js";
import Alert from "../alerts/Alert.model.js";
import User from "../users/User.model.js";
import {ApiError} from "../../utils/ApiError.js";

import {CreateAMLReviewInput,UpdateAMLReviewStatusInput,} from "./aml.validation.js";

const fail = (statusCode: number, message: string): never => {
  throw new ApiError(statusCode, message);
};

const populateReview = (reviewId: string | Types.ObjectId) =>
  AMLReview.findById(reviewId)
    .populate(
      "customer",
      "customerCode fullName country kycStatus riskLevel"
    )
    .populate(
      "account",
      "accountNumber accountType currency status branch"
    )
    .populate({
      path: "transactions",
      select:
        "transactionReference type amountMinor currency status description createdAt",
      populate: [
        {
          path: "sourceAccount",
          select: "accountNumber accountType currency",
        },
        {
          path: "destinationAccount",
          select: "accountNumber accountType currency",
        },
      ],
    })
    .populate(
      "alert",
      "alertNumber title category severity status"
    )
    .populate("assignedTo", "name email role")
    .populate("createdBy", "name email role")
    .populate("reviewedBy", "name email role");

interface AMLReviewFilters{
   page?: number;
  limit?: number;
    status?: AMLReviewStatus;
  riskLevel?: AMLRiskLevel;
  customer?: string;
  assignedTo?: string;
  search?: string;
}



export const createAMLReview = async (
  data: CreateAMLReviewInput,
  createdBy: string
) => {
  if (!Types.ObjectId.isValid(createdBy)) {
    return fail(400, "Invalid user ID");
  }

  const transactionIds = [...new Set(data.transactions ?? [])];

  const [customerExists, customerAccounts, alertExists] =
    await Promise.all([
      Customer.exists({ _id: data.customer }),

      Account.find({ customer: data.customer }).select("_id"),

      data.alert
        ? Alert.exists({ _id: data.alert })
        : Promise.resolve(true),
    ]);

  if (!customerExists) {
    return fail(404, "Customer not found");
  }

  if (!alertExists) {
    return fail(404, "Alert not found");
  }

  const customerAccountIds = new Set(
    customerAccounts.map((account) => account._id.toString())
  );

  if (data.account && !customerAccountIds.has(data.account)) {
    return fail(400, "Account does not belong to this customer");
  }

  
  if (transactionIds.length) {
    const transactions = await Transaction.find({
      _id: { $in: transactionIds },
    }).select("_id sourceAccount destinationAccount");

    if (transactions.length !== transactionIds.length) {
      return fail(404, "One or more transactions were not found");
    }

    const allowedAccountIds = data.account
      ? new Set([data.account])
      : customerAccountIds;

    for (const transaction of transactions) {
      const relatedAccounts = [
        transaction.sourceAccount,
        transaction.destinationAccount,
      ].filter((id) => id !== undefined && id !== null);

      const belongsToCustomer = relatedAccounts.some((accountId) =>
        allowedAccountIds.has(accountId.toString())
      );

      if (!belongsToCustomer) {
        return fail(
          400,
          `Transaction ${transaction._id} is not linked to this customer's account`
        );
      }
    }
  }

  const reviewNumber = `AML-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)
    .toUpperCase()}`;

  const review = await AMLReview.create({
    reviewNumber,
    customer: new Types.ObjectId(data.customer),
    account: data.account
      ? new Types.ObjectId(data.account)
      : undefined,
    transactions: transactionIds.map(
      (id) => new Types.ObjectId(id)
    ),
    alert: data.alert
      ? new Types.ObjectId(data.alert)
      : undefined,
    triggerType: data.triggerType,
    description: data.description,
    riskScore: data.riskScore,
    riskLevel: data.riskLevel,
    reasons: data.reasons ?? [],
    createdBy: new Types.ObjectId(createdBy),
  });

  return populateReview(review._id);
};


export const getAMLReviews = async (filters: AMLReviewFilters) => {
  const page = Number(filters.page ?? 1);
  const limit = Number(filters.limit ?? 20);

  if (!Number.isInteger(page) || page < 1) {
    return fail(400, "Page must be a positive integer");
  }

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    return fail(400, "Limit must be between 1 and 100");
  }

  const query: FilterQuery<IAMLReview> = {};

  if (filters.status) query.status = filters.status;
  if (filters.riskLevel) query.riskLevel = filters.riskLevel;

  if (filters.customer) {
    if (!Types.ObjectId.isValid(filters.customer)) {
      return fail(400, "Invalid customer ID");
    }

    query.customer = new Types.ObjectId(filters.customer);
  }

  if (filters.assignedTo) {
    if (!Types.ObjectId.isValid(filters.assignedTo)) {
      return fail(400, "Invalid assigned user ID");
    }

    query.assignedTo = new Types.ObjectId(filters.assignedTo);
  }

  if (filters.search?.trim()) {
    const search = filters.search.trim().replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    query.$or = [
      { reviewNumber: { $regex: search, $options: "i" } },
      { description: { $regex: search, $options: "i" } },
    ];
  }
const [reviews, total] = await Promise.all([
  AMLReview.find(query)
    .populate(
      "customer",
      "customerCode fullName country kycStatus riskLevel"
    )
    .populate(
      "account",
      "accountNumber accountType currency status branch"
    )
    .populate({
      path: "transactions",
      select:
        "transactionReference type amountMinor currency status description createdAt",
      populate: [
        {
          path: "sourceAccount",
          select: "accountNumber accountType currency",
        },
        {
          path: "destinationAccount",
          select: "accountNumber accountType currency",
        },
      ],
    })
    .populate(
      "alert",
      "alertNumber title category severity status"
    )
    .populate("assignedTo", "name email role")
    .populate("createdBy", "name email role")
    .populate("reviewedBy", "name email role")
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit),

  AMLReview.countDocuments(query),
]);

  return {
    reviews,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};


export const getAMLReviewById = async (reviewId: string) => {
  if (!Types.ObjectId.isValid(reviewId)) {
    return fail(400, "Invalid AML review ID");
  }

  const review = await populateReview(reviewId);

  if (!review) {
    return fail(404, "AML review not found");
  }

  return review;
};


export const assignAMLReview = async (
  reviewId: string,
  assignedTo: string
) => {
  if (
    !Types.ObjectId.isValid(reviewId) ||
    !Types.ObjectId.isValid(assignedTo)
  ) {
    return fail(400, "Invalid review or user ID");
  }

  const [review, user] = await Promise.all([
    AMLReview.findById(reviewId),

    User.findOne({
      _id: assignedTo,
      isActive: true,
      role: { $in: ["analyst", "investigator"] },
    }),
  ]);

  if (!review) {
    return fail(404, "AML review not found");
  }

  if (!user) {
    return fail(404, "Active analyst or investigator not found");
  }

  if (review.status === "cleared" || review.status === "closed") {
    return fail(400, "Cannot assign a completed AML review");
  }

  review.assignedTo = user._id;
  await review.save();

  return populateReview(reviewId);
};

const allowedTransitions: Record<AMLReviewStatus, AMLReviewStatus[]> = {
  open: ["under_review", "escalated"],
  under_review: ["escalated", "cleared", "closed"],
  escalated: ["under_review", "cleared", "closed"],
  cleared: ["closed"],
  closed: [],
};


export const updateAMLReviewStatus = async (
  reviewId: string,
  data: UpdateAMLReviewStatusInput,
  updatedBy: string
) => {
  if (
    !Types.ObjectId.isValid(reviewId) ||
    !Types.ObjectId.isValid(updatedBy)
  ) {
    return fail(400, "Invalid review or user ID");
  }

  const review = await AMLReview.findById(reviewId);

  if (!review) {
    return fail(404, "AML review not found");
  }

  if (review.status === data.status) {
    return populateReview(reviewId);
  }

  if (!allowedTransitions[review.status].includes(data.status)) {
    return fail(
      400,
      `Cannot change AML review from ${review.status} to ${data.status}`
    );
  }

  if (data.reviewNote?.trim()) {
    review.reviewNote = data.reviewNote.trim();
  }

  if (data.status === "cleared" || data.status === "closed") {
    if (!data.reviewNote?.trim()) {
      return fail(400, "Review note is required");
    }

    review.reviewedBy = new Types.ObjectId(updatedBy);
    review.reviewedAt = new Date();
  }

  review.status = data.status;

  await review.save();

  return populateReview(reviewId);
};
