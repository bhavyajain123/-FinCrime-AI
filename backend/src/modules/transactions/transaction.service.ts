
import mongoose from "mongoose";
import { randomBytes } from "node:crypto";
import AuditLog from "../audit/AuditLog.model.js";
import Transaction, {type ITransaction} from "./Transaction.model.js";
import Account from "../accounts/Account.model.js";
import Customer from "../customers/Customer.model.js";
import { ApiError } from "../../utils/ApiError.js";

type TransactionIntent = {
  type: "deposit" | "withdrawal" | "transfer";
  sourceAccountId?: string;
  destinationAccountId?: string;
  amountMinor: number;
};

type TransactionFilters = {
  search?: unknown;
  type?: unknown;
  page?: unknown;
  limit?: unknown;
};

const parseAmount = (amount: string): number => {
  const [whole = "0", fraction = ""] = amount.split(".");

  const amountMinor =
    Number(whole) * 100 +
    Number(fraction.padEnd(2, "0"));

  if (
    !Number.isSafeInteger(amountMinor) ||
    amountMinor <= 0
  ) {
    throw new ApiError(400, "Invalid transaction amount");
  }

  return amountMinor;
};

const getPageNumber = (value: unknown, fallback: number) => {
  const number = Number(value);

  return Number.isInteger(number) && number > 0
    ? number
    : fallback;
};

const getActiveAccount = async (
  accountId: string,
  session: mongoose.ClientSession
) => {
  
  await Account.updateOne(
    {
      _id: accountId,
      balanceMinor: { $exists: false }
    },
    {
      $set: { balanceMinor: 0 }
    },
    { session }
  );

  const account = await Account.findById(accountId).session(session);

  if (!account) {
    throw new ApiError(404, "Account not found");
  }

  if (account.status !== "active") {
    throw new ApiError(400, "Account is not active");
  }

  if (account.currency !== "INR") {
    throw new ApiError(400, "Only INR accounts are supported");
  }

  const customer = await Customer.findOne({
    _id: account.customer,
    isActive: true,
    kycStatus: "verified"
  }).session(session);

  if (!customer) {
    throw new ApiError(
      400,
      "Customer must be active with verified KYC"
    );
  }

  return account;
};


const saveTransaction = async (
  session: mongoose.ClientSession,
  data: {
    type: "deposit" | "withdrawal" | "transfer";
    sourceAccount?: mongoose.Types.ObjectId;
    destinationAccount?: mongoose.Types.ObjectId;
    amountMinor: number;
    idempotencyKey: string;
    description?: string;
    userId: string;
  }
): Promise<ITransaction> => {
  const [transaction] = await Transaction.create(
    [{
      transactionReference:
        `TXN-${randomBytes(8).toString("hex").toUpperCase()}`,
      idempotencyKey: data.idempotencyKey,
      type: data.type,
      sourceAccount: data.sourceAccount,
      destinationAccount: data.destinationAccount,
      amountMinor: data.amountMinor,
      currency: "INR",
      status: "completed",
      description: data.description,
      initiatedBy: data.userId
    }],
    { session }
  );

  if (!transaction) {
    throw new ApiError(
      500,
      "Transaction record could not be created"
    );
  }
    await AuditLog.create(
    [
      {
        actor: new mongoose.Types.ObjectId(data.userId),
        action: "created",
        entityType: "transaction",
        entityId: transaction._id,
        description: `${data.type} transaction completed`,
        changes: [
          {
            field: "type",
            newValue: data.type,
          },
          {
            field: "amountMinor",
            newValue: String(data.amountMinor),
          },
          {
            field: "currency",
            newValue: "INR",
          },
          ...(data.sourceAccount
            ? [{
                field: "sourceAccount",
                newValue: data.sourceAccount.toString(),
              }]
            : []),
          ...(data.destinationAccount
            ? [{
                field: "destinationAccount",
                newValue: data.destinationAccount.toString(),
              }]
            : []),
        ],
      },
    ],
    { session }
  );

  return transaction;
};



const executeTransaction = async (
  idempotencyKey: string,
  intent: TransactionIntent,
  operation: (
    session: mongoose.ClientSession
  ) => Promise<ITransaction>
): Promise<ITransaction> => {
  const session = await mongoose.startSession();

  let result: ITransaction | undefined;

  try {
    await session.withTransaction(async () => {
      const existing = await Transaction.findOne({
        idempotencyKey
      }).session(session);

      if (existing) {
        const sameRequest =
          existing.type === intent.type &&
          existing.amountMinor === intent.amountMinor &&
          existing.sourceAccount?.toString() ===
            intent.sourceAccountId &&
          existing.destinationAccount?.toString() ===
            intent.destinationAccountId;

        if (!sameRequest) {
          throw new ApiError(
            409,
            "Idempotency key already used for another transaction"
          );
        }

        result = existing;
        return;
      }

      result = await operation(session);
    });

    if (!result) {
      throw new ApiError(
        500,
        "Transaction could not be completed"
      );
    }

    return result;
  } finally {
    await session.endSession();
  }
};


export const deposit = async (
  data: {
    accountId: string;
    amount: string;
    idempotencyKey: string;
    description?: string;
  },
  userId: string
) => {
  const amountMinor = parseAmount(data.amount);

  return executeTransaction(
    data.idempotencyKey,
    {
      type: "deposit",
      destinationAccountId: data.accountId,
      amountMinor
    },
    async (session) => {
      const account = await getActiveAccount(
        data.accountId,
        session
      );

      if (
        account.balanceMinor >
        Number.MAX_SAFE_INTEGER - amountMinor
      ) {
        throw new ApiError(400, "Account balance limit exceeded");
      }

      const updated = await Account.findOneAndUpdate(
        {
          _id: account._id,
          status: "active",
          balanceMinor: {
            $lte: Number.MAX_SAFE_INTEGER - amountMinor
          }
        },
        {
          $inc: { balanceMinor: amountMinor }
        },
        {
          new: true,
          session
        }
      );

      if (!updated) {
        throw new ApiError(409, "Account balance update failed");
      }

      return saveTransaction(session, {
        type: "deposit",
        destinationAccount: account._id,
        amountMinor,
        idempotencyKey: data.idempotencyKey,
        description: data.description,
        userId
      });
    }
  );
};


export const withdraw = async (
  data: {
    accountId: string;
    amount: string;
    idempotencyKey: string;
    description?: string;
  },
  userId: string
) => {
  const amountMinor = parseAmount(data.amount);

  return executeTransaction(
    data.idempotencyKey,
    {
      type: "withdrawal",
      sourceAccountId: data.accountId,
      amountMinor
    },
    async (session) => {
      const account = await getActiveAccount(
        data.accountId,
        session
      );

      if (account.balanceMinor < amountMinor) {
        throw new ApiError(400, "Insufficient account balance");
      }

      const updated = await Account.findOneAndUpdate(
        {
          _id: account._id,
          status: "active",
          balanceMinor: { $gte: amountMinor }
        },
        {
          $inc: { balanceMinor: -amountMinor }
        },
        {
          new: true,
          session
        }
      );

      if (!updated) {
        throw new ApiError(400, "Insufficient account balance");
      }

      return saveTransaction(session, {
        type: "withdrawal",
        sourceAccount: account._id,
        amountMinor,
        idempotencyKey: data.idempotencyKey,
        description: data.description,
        userId
      });
    }
  );
};

export const transfer = async (
  data: {
    fromAccountId: string;
    toAccountId: string;
    amount: string;
    idempotencyKey: string;
    description?: string;
  },
  userId: string
) => {
  if (data.fromAccountId === data.toAccountId) {
    throw new ApiError(
      400,
      "Source and destination accounts must be different"
    );
  }

  const amountMinor = parseAmount(data.amount);

  return executeTransaction(
    data.idempotencyKey,
    {
      type: "transfer",
      sourceAccountId: data.fromAccountId,
      destinationAccountId: data.toAccountId,
      amountMinor
    },
    async (session) => {
      const source = await getActiveAccount(
        data.fromAccountId,
        session
      );

      const destination = await getActiveAccount(
        data.toAccountId,
        session
      );

      if (source.currency !== destination.currency) {
        throw new ApiError(400, "Account currencies must match");
      }

      if (source.balanceMinor < amountMinor) {
        throw new ApiError(400, "Insufficient account balance");
      }

      if (
        destination.balanceMinor >
        Number.MAX_SAFE_INTEGER - amountMinor
      ) {
        throw new ApiError(400, "Destination balance limit exceeded");
      }

      const debit = await Account.updateOne(
        {
          _id: source._id,
          status: "active",
          balanceMinor: { $gte: amountMinor }
        },
        {
          $inc: { balanceMinor: -amountMinor }
        },
        { session }
      );

      if (debit.modifiedCount !== 1) {
        throw new ApiError(400, "Unable to debit source account");
      }

      const credit = await Account.updateOne(
        {
          _id: destination._id,
          status: "active",
          balanceMinor: {
            $lte: Number.MAX_SAFE_INTEGER - amountMinor
          }
        },
        {
          $inc: { balanceMinor: amountMinor }
        },
        { session }
      );

      if (credit.modifiedCount !== 1) {
        throw new ApiError(400, "Unable to credit destination account");
      }

      return saveTransaction(session, {
        type: "transfer",
        sourceAccount: source._id,
        destinationAccount: destination._id,
        amountMinor,
        idempotencyKey: data.idempotencyKey,
        description: data.description,
        userId
      });
    }
  );
};


export const getTransactions = async (
  filters: TransactionFilters
) => {
  const page = getPageNumber(filters.page, 1);
  const limit = Math.min(getPageNumber(filters.limit, 10), 100);

  const query: Record<string, unknown> = {};

  if (filters.type !== undefined) {
    if (
      typeof filters.type !== "string" ||
      !["deposit", "withdrawal", "transfer"].includes(filters.type)
    ) {
      throw new ApiError(400, "Invalid transaction type");
    }

    query.type = filters.type;
  }

  if (typeof filters.search === "string" && filters.search.trim()) {
    const search = filters.search.trim().replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    query.transactionReference = {
      $regex: search,
      $options: "i"
    };
  }

  const skip = (page - 1) * limit;

  const [transactions, total] = await Promise.all([
    Transaction.find(query)
    .populate({
  path: "sourceAccount",
  select: "accountNumber accountType customer",
  populate: {
    path: "customer",
    select: "fullName country",
  },
})
.populate({
  path: "destinationAccount",
  select: "accountNumber accountType customer",
  populate: {
    path: "customer",
    select: "fullName country",
  },
})
      .populate("initiatedBy", "name email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),

    Transaction.countDocuments(query)
  ]);

  return {
    transactions,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    }
  };
};


export const getTransactionById = async (id: string) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, "Invalid transaction ID");
  }

  const transaction = await Transaction.findById(id)
    .populate("sourceAccount", "accountNumber accountType")
    .populate("destinationAccount", "accountNumber accountType")
    .populate("initiatedBy", "name email");

  if (!transaction) {
    throw new ApiError(404, "Transaction not found");
  }

  return transaction;
};
