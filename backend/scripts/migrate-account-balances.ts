
import mongoose from "mongoose";
import { connectDatabase } from "../src/config/database.js";
import Account from "../src/modules/accounts/Account.model.js";

async function migrateAccountBalances() {
  try {
    await connectDatabase();

    const result = await Account.collection.updateMany(
      {},
      [
        {
          $set: {
            balanceMinor: {
              $ifNull: [
                "$balanceMinor",
                {
                  $round: [
                    {
                      $multiply: [
                        { $ifNull: ["$balance", 0] },
                        100
                      ]
                    },
                    0
                  ]
                }
              ]
            }
          }
        },
        {
          $unset: "balance"
        }
      ]
    );

    console.log("Account balance migration completed!");
    console.log("Matched:", result.matchedCount);
    console.log("Modified:", result.modifiedCount);
  } catch (error) {
    console.error("Migration failed:", error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

void migrateAccountBalances();
