import { ApiError } from "./ApiError.js";

export interface PaginationOptions {
  page: number;
  limit: number;
  skip: number;
}

export interface PaginationInfo {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export const getPagination = (
  pageValue: unknown = 1,
  limitValue: unknown = 20,
  maxLimit = 100
): PaginationOptions => {
  const page = Number(pageValue);
  const limit = Number(limitValue);

  if (!Number.isInteger(page) || page < 1) {
    throw new ApiError(400, "Page must be a positive integer");
  }

  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > maxLimit
  ) {
    throw new ApiError(
      400,
      `Limit must be between 1 and ${maxLimit}`
    );
  }

  return {
    page,
    limit,
    skip: (page - 1) * limit,
  };
};

export const getPaginationInfo = (
  page: number,
  limit: number,
  total: number
): PaginationInfo => ({
  total,
  page,
  limit,
  totalPages: Math.ceil(total / limit),
});