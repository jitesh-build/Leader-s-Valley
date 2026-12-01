import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../lib/AuthProvider";

/** Wrap routes that need a signed-in account. Redirects to /login, remembering where to come back to. */
export default function RequireAuth() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return <p className="p-12 text-center text-muted">Loading…</p>;
  }
  if (status === "anon") {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return <Outlet />;
}