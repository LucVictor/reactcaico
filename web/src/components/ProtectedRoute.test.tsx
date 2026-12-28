import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ProtectedRoute from "./ProtectedRoute";
import { useAuthStore, type UserPayload } from "../store/authStore";

const baseUser: UserPayload = {
  sub: "lucas",
  id: 1,
  username: "lucas",
  name: "Lucas",
  email: "lucas@example.com",
  local: 1,
  admin: false,
  exp: Math.floor(Date.now() / 1000) + 3600,
  profile_photo: null,
};

const checkTokenValidity = vi.fn();

function renderProtected(initialPath: string, adminOnly = false) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/login" element={<div>Login page</div>} />
        <Route path="/" element={<div>Home page</div>} />
        <Route
          path="/protected"
          element={
            <ProtectedRoute>
              <div>Protected content</div>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute adminOnly={adminOnly}>
              <div>Admin content</div>
            </ProtectedRoute>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe("ProtectedRoute", () => {
  beforeEach(() => {
    localStorage.clear();
    checkTokenValidity.mockClear();
    useAuthStore.setState({
      user: null,
      token: null,
      isAuthenticated: false,
      checkTokenValidity,
    });
  });

  it("redirects to /login when there is no session", async () => {
    renderProtected("/protected");

    expect(await screen.findByText("Login page")).toBeInTheDocument();
    expect(screen.queryByText("Protected content")).not.toBeInTheDocument();
  });

  it("renders children and validates the token when authenticated", async () => {
    useAuthStore.setState({
      user: baseUser,
      token: "valid-token",
      isAuthenticated: true,
    });

    renderProtected("/protected");

    expect(await screen.findByText("Protected content")).toBeInTheDocument();
    expect(checkTokenValidity).toHaveBeenCalled();
  });

  it("redirects non-admin users from admin routes to home", async () => {
    useAuthStore.setState({
      user: baseUser,
      token: "valid-token",
      isAuthenticated: true,
    });

    renderProtected("/admin", true);

    expect(await screen.findByText("Home page")).toBeInTheDocument();
    expect(screen.queryByText("Admin content")).not.toBeInTheDocument();
  });

  it("allows admin users on admin routes", async () => {
    useAuthStore.setState({
      user: { ...baseUser, admin: true },
      token: "valid-token",
      isAuthenticated: true,
    });

    renderProtected("/admin", true);

    expect(await screen.findByText("Admin content")).toBeInTheDocument();
  });
});
