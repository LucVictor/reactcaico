import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "./authStore";

function createToken(payload: {
  sub: string;
  id: number;
  admin?: boolean;
  exp: number;
}) {
  const encode = (value: object) =>
    btoa(JSON.stringify(value))
      .replace(/=/g, "")
      .replace(/\+/g, "-")
      .replace(/\//g, "_");
  return `${encode({ alg: "none", typ: "JWT" })}.${encode(payload)}.`;
}

function resetStore() {
  localStorage.clear();
  useAuthStore.setState({
    user: null,
    token: null,
    isAuthenticated: false,
  });
}

describe("useAuthStore", () => {
  beforeEach(() => {
    resetStore();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("stores a valid token and loads the profile", async () => {
    const token = createToken({
      sub: "lucas",
      id: 42,
      admin: true,
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        username: "lucas",
        name: "Lucas",
        email: "lucas@example.com",
        local: 3,
        admin: true,
        profile_photo: null,
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    useAuthStore.getState().setUserFromToken(token);
    await useAuthStore.getState().loadProfile();

    expect(localStorage.getItem("token")).toBe(token);
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(useAuthStore.getState().user).toMatchObject({
      id: 42,
      username: "lucas",
      name: "Lucas",
      email: "lucas@example.com",
      local: 3,
      admin: true,
    });
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("/profile/");
  });

  it("rejects expired tokens", () => {
    const token = createToken({
      sub: "lucas",
      id: 42,
      exp: Math.floor(Date.now() / 1000) - 60,
    });
    localStorage.setItem("token", token);

    useAuthStore.getState().setUserFromToken(token);

    expect(localStorage.getItem("token")).toBeNull();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().user).toBeNull();
  });

  it("rejects malformed tokens", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    localStorage.setItem("token", "not-a-jwt");

    useAuthStore.getState().setUserFromToken("not-a-jwt");

    expect(localStorage.getItem("token")).toBeNull();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it("clears the session when profile loading returns 401", async () => {
    useAuthStore.setState({
      user: {
        sub: "lucas",
        id: 42,
        username: "lucas",
        name: "lucas",
        email: "",
        local: 0,
        admin: false,
        exp: Math.floor(Date.now() / 1000) + 3600,
        profile_photo: null,
      },
      token: "expired-token",
      isAuthenticated: true,
    });
    localStorage.setItem("token", "expired-token");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 401 }),
    );

    await useAuthStore.getState().loadProfile();

    expect(localStorage.getItem("token")).toBeNull();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().user).toBeNull();
  });

  it("clears local state on logout even if the request fails", async () => {
    useAuthStore.setState({
      user: {
        sub: "lucas",
        id: 42,
        username: "lucas",
        name: "Lucas",
        email: "lucas@example.com",
        local: 1,
        admin: false,
        exp: Math.floor(Date.now() / 1000) + 3600,
        profile_photo: null,
      },
      token: "valid-token",
      isAuthenticated: true,
    });
    localStorage.setItem("token", "valid-token");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));

    await useAuthStore.getState().logout();

    expect(localStorage.getItem("token")).toBeNull();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().user).toBeNull();
  });
});
