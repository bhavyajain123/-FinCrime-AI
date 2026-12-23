
import {useState} from "react";
import axios from "axios";
import {ShieldCheck} from "lucide-react";
import {Link, useNavigate} from "react-router-dom";
import {useAppStore} from "../store/useAppStore";
import {authService} from "../services/authService";
import {getApiErrorMessage} from "../services/api";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const setUser = useAppStore((state) => state.setUser);
  const nav = useNavigate();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setError("");
    setLoading(true);

    try {
      const user = await authService.login(email.trim(), password);

      setUser(user);
      nav("/dashboard", { replace: true });

    } catch (err) {
      console.error("LOGIN ERROR:", {
        message: err instanceof Error ? err.message : String(err),
        code:
          err && typeof err === "object" && "code" in err
            ? err.code
            : "unknown",
      });

      if (axios.isAxiosError(err)) {
        setError(getApiErrorMessage(err, "Login failed"));

      } else if (err instanceof Error && "code" in err) {
        const code = (err as Error & { code: string }).code;

        const messages: Record<string, string> = {
          "auth/invalid-credential": "Invalid email or password",
          "auth/user-not-found": "Account not found",
          "auth/wrong-password": "Invalid email or password",
          "auth/too-many-requests": "Too many attempts. Try again later",
          "auth/network-request-failed":
            "Firebase network connection failed",
        };

        setError(messages[code] || `${code}: ${err.message}`);

      } else {
        setError(err instanceof Error ? err.message : "Login failed");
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

        <p>Sign in to your intelligence workspace</p>

        <label>
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your registered email"
            required
          />
        </label>

        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            required
          />
        </label>

        {error && (
          <small className="error">{error}</small>
        )}

        <button
          className="primary full"
          type="submit"
          disabled={loading}
        >
          {loading ? "Signing in..." : "Sign in"}
        </button>

        <p className="signup-link">
          Don't have an account?{" "}
          <Link to="/signup">Create an account</Link>
        </p>
      </form>
    </div>
  );
}
