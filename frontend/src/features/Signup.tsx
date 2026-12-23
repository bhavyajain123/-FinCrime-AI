
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { ShieldCheck } from "lucide-react";

import { useAppStore } from "../store/useAppStore";
import { authService } from "../services/authService";
import { getApiErrorMessage } from "../services/api";

export default function Signup() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const setUser = useAppStore((state) => state.setUser);
  const nav = useNavigate();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    if (password.length < 8) {
      setError("Password must contain at least 8 characters");
      return;
    }

    setLoading(true);

    try {
      const user = await authService.register(
        name.trim(),
        email.trim(),
        password
      );

      setUser(user);
      nav("/dashboard", { replace: true });
    } catch (err) {
      console.error("SIGNUP ERROR:", {
        message: err instanceof Error ? err.message : String(err),
        code:
          err && typeof err === "object" && "code" in err
            ? err.code
            : "unknown",
      });

      if (axios.isAxiosError(err)) {
        setError(getApiErrorMessage(err, "Account creation failed"));
      } else if (err instanceof Error && "code" in err) {
        setError("Firebase authentication failed. Please try again.");
      } else {
        setError(err instanceof Error ? err.message : "Account creation failed");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login">
      <form onSubmit={handleSubmit}>
        <ShieldCheck size={34} />

        <h1>
          FinCrime<span>AI</span>
        </h1>

        <p>Create your intelligence workspace account</p>

        <label>
          Full Name
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter your full name"
            minLength={2}
            maxLength={80}
            required
          />
        </label>

        <label>
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your email"
            required
          />
        </label>

        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 8 characters"
            minLength={8}
            maxLength={72}
            required
          />
        </label>

        <label>
          Confirm Password
          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm your password"
            minLength={8}
            maxLength={72}
            required
          />
        </label>

        {error && <small className="error">{error}</small>}

        <button className="primary full" type="submit" disabled={loading}>
          {loading ? "Creating account..." : "Create Account"}
        </button>

        <p>
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </form>
    </div>
  );
}
