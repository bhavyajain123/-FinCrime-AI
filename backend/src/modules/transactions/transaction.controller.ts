
import type {RequestHandler} from "express";

import {deposit as depositService,
  withdraw as withdrawService,
  transfer as transferService,
  getTransactions as getTransactionsService,
  getTransactionById as getTransactionByIdService
} from "./transaction.service.js";

import {analyzeTransaction as analyzeTransactionService} from "../fraud/fraud.service.js";
import type {ITransaction} from "./Transaction.model.js";
import {emitTransactionCompleted} from "../../sockets/transaction.socket.js";
import {fraudQueue} from "../../queues/fraud.queue.js";
import {logger} from "../../utils/logger.js";

const assessSafely = async (transactionId: string) => {
  try {
    return await analyzeTransactionService(transactionId);
  } catch (error) {
    console.error("Fraud assessment failed:", error);
    return null;
  }
};

const enqueueFraudJob = async (
  transactionId: string,
  actorId: string
) => {
  try {
    const job = await fraudQueue.add(
      "assess-transaction",
      {
        transactionId,
        actorId,
      },
      {
        jobId: `fraud-${transactionId}`,
      }
    );

    logger.info("Fraud processing job queued", {
      transactionId,
      jobId: job.id,
    });
  } catch (error) {
    logger.error("Failed to enqueue fraud job", {
      transactionId,
      error,
    });
  }
};
const publishTransaction = (transaction: ITransaction) => {
  const createdAt = transaction.get("createdAt") as Date | undefined;

  emitTransactionCompleted({
    transactionId: transaction._id.toString(),
    transactionReference: transaction.transactionReference,
    type: transaction.type,
    amountMinor: transaction.amountMinor,
    currency: transaction.currency,
    status: transaction.status,
    createdAt: (createdAt ?? new Date()).toISOString(),
  });
};


export const deposit: RequestHandler = async (req, res) => {
  const transaction = await depositService(
    req.body,
    req.user!.id
  );

  const transactionId = transaction._id.toString();

  const fraudAssessment = await assessSafely(transactionId);

  await enqueueFraudJob(transactionId, req.user!.id);
  publishTransaction(transaction);

  res.status(201).json({
    success: true,
    message: "Deposit completed successfully",
    data: transaction,
    fraudAssessment
  });
};

export const withdraw: RequestHandler = async (req, res) => {
  const transaction = await withdrawService(
    req.body,
    req.user!.id
  );

  const transactionId = transaction._id.toString();

  const fraudAssessment = await assessSafely(transactionId);

  await enqueueFraudJob(transactionId, req.user!.id);
  publishTransaction(transaction);

  res.status(201).json({
    success: true,
    message: "Withdrawal completed successfully",
    data: transaction,
    fraudAssessment
  });
};

export const transfer: RequestHandler = async (req, res) => {
  const transaction = await transferService(
    req.body,
    req.user!.id
  );

  const transactionId = transaction._id.toString();

  const fraudAssessment = await assessSafely(transactionId);

  await enqueueFraudJob(transactionId, req.user!.id);
  publishTransaction(transaction);

  res.status(201).json({
    success: true,
    message: "Transfer completed successfully",
    data: transaction,
    fraudAssessment
  });
};


export const getTransactions: RequestHandler = async (req, res) => {
  const result = await getTransactionsService({
    search: req.query.search,
    type: req.query.type,
    page: req.query.page,
    limit: req.query.limit
  });

  res.status(200).json({
    success: true,
    message: "Transactions fetched successfully",
    data: result
  });
};

export const getTransactionById: RequestHandler = async (req, res) => {
  const id = req.params.id;

  if (typeof id !== "string") {
    res.status(400).json({
      success: false,
      message: "Invalid transaction ID"
    });
    return;
  }

  const transaction = await getTransactionByIdService(id);

  res.status(200).json({
    success: true,
    message: "Transaction fetched successfully",
    data: transaction
  });
};
