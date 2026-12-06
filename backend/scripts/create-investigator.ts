import mongoose from "mongoose";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

import { connectDatabase } from "../src/config/database.js";
import User from "../src/modules/users/User.model.js";
import { hashPassword } from "../src/security/password.js";

async function readHidden(question: string): Promise<string> {
  if (!stdin.isTTY) {
    throw new Error("Run this script in an interactive terminal.");
  }

  stdout.write(question);
  stdin.setRawMode(true);
  stdin.resume();

  return new Promise((resolve, reject) => {
    let password = "";

    const finish = (error?: Error) => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.off("data", onData);
      stdout.write("\n");

      if (error) reject(error);
      else resolve(password);
    };

    const onData = (chunk: Buffer | string) => {
      const input = chunk.toString();

      for (const char of input) {
        if (char === "\u0003") {
          finish(new Error("Investigator creation cancelled"));
          return;
        }

        if (char === "\r" || char === "\n") {
          finish();
          return;
        }

        if (char === "\u007f" || char === "\b") {
          password = password.slice(0, -1);
          stdout.write("\b \b");
          continue;
        }

        if (char >= " " && char <= "~") {
          password += char;
          stdout.write("*");
        }
      }
    };

    stdin.on("data", onData);
  });
}

async function createInvestigator(): Promise<void> {
  const terminal = createInterface({
    input: stdin,
    output: stdout
  });

  let name = "";
  let email = "";

  try {
    name = (await terminal.question("Investigator name: ")).trim();
    email = (await terminal.question("Investigator email: "))
      .trim()
      .toLowerCase();
  } finally {
    terminal.close();
  }

  const password = await readHidden("Investigator password: ");

  if (name.length < 2 || name.length > 80) {
    throw new Error("Name must contain 2 to 80 characters.");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Enter a valid email address.");
  }

  if (
    password.length < 12 ||
    Buffer.byteLength(password, "utf8") > 72 ||
    !/[a-z]/.test(password) ||
    !/[A-Z]/.test(password) ||
    !/[0-9]/.test(password)
  ) {
    throw new Error(
      "Password must have at least 12 characters, uppercase, lowercase and a number. Maximum 72 bytes."
    );
  }

  await connectDatabase();

  const activeAdmin = await User.exists({
    role: "admin",
    isActive: true
  });

  if (!activeAdmin) {
    throw new Error("An active admin must exist before creating investigators.");
  }

  const existingUser = await User.findOne({ email });

  if (existingUser) {
    throw new Error("This email is already registered.");
  }

  const hashedPassword = await hashPassword(password);

  const investigator = await User.create({
    name,
    email,
    password: hashedPassword,
    role: "investigator",
    isActive: true
  });

  console.log("\nInvestigator created successfully!");
  console.log("Name:", investigator.name);
  console.log("Email:", investigator.email);
  console.log("Role:", investigator.role);
  console.log("User ID:", investigator._id.toString());
}

createInvestigator()
  .catch((error: unknown) => {
    console.error("\nInvestigator creation failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });