
import type {Request, RequestHandler} from "express";

import {
  createAccount as createAccountService,
  getAccounts as getAccountsService,
  getAccountById as getAccountByIdService,
  updateAccountStatus as updateAccountStatusService,
} from "./account.service.js";

import {createAuditLog} from "../audit/audit.service.js";

const saveAuditLog = async (
  req: Request,
  action: "created" | "status_changed",
  accountId: string,
  description: string,
  changes: {
    field: string;
    oldValue?: string;
    newValue?: string;
  }[] = []
) => {
  try {
    await createAuditLog(
      {
        action,
        entityType: "account",
        entityId: accountId,
        description,
        changes,
      },
      req.user!.id,
      {
        ipAddress: req.ip,
        userAgent: req.get("user-agent")?.slice(0, 500),
      }
    );
  } catch (error) {
    console.error("Account audit logging failed:", error);
  }
};

export const createAccount: RequestHandler = async (req, res) => {
  const account = await createAccountService(
    req.body,
    req.user!.id
  );

  await saveAuditLog(
    req,
    "created",
    account._id.toString(),
    "New account created"
  );

  res.status(201).json({
    success: true,
    message: "Account created successfully",
    data: account,
  });
};


export const getAccounts: RequestHandler = async (req, res) => {
  const result = await getAccountsService({
    search: req.query.search,
    customerId: req.query.customerId,
    status: req.query.status,
    accountType: req.query.accountType,
    page: req.query.page,
    limit: req.query.limit,
  });

  res.status(200).json({
    success: true,
    message: "Accounts fetched successfully",
    data: result,
  });
};


export const getAccountById: RequestHandler = async (req, res) => {
  const id = req.params.id;

  if (typeof id !== "string") {
    res.status(400).json({
      success: false,
      message: "Invalid account ID",
    });
    return;
  }

  const account = await getAccountByIdService(id);

  res.status(200).json({
    success: true,
    message: "Account fetched successfully",
    data: account,
  });
};


export const updateAccountStatus: RequestHandler = async (req, res) => {
  const id = req.params.id;

  if (typeof id !== "string") {
    res.status(400).json({
      success: false,
      message: "Invalid account ID",
    });
    return;
  }

  const existingAccount = await getAccountByIdService(id);
  const oldStatus = existingAccount.status;

  const account = await updateAccountStatusService(
    id,
    req.body.status,
    req.user!.id
  );

  if (oldStatus !== account.status) {
    await saveAuditLog(
      req,
      "status_changed",
      id,
      "Account status updated",
      [
        {
          field: "status",
          oldValue: oldStatus,
          newValue: account.status,
        },
      ]
    );
  }

  res.status(200).json({
    success: true,
    message: "Account status updated successfully",
    data: account,
  });
};
