// src/store/authStore.ts
import { create } from "zustand";
import { jwtDecode } from "jwt-decode";

const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

interface TokenPayload {
  sub: string;
  id: number;
  admin?: boolean | number;
  exp: number;
}

interface ProfileResponse {
  username?: string;
  email?: string;
  name?: string;
  profile_photo?: string | null;
  local?: number;
  admin?: boolean | number;
}

export interface UserPayload {
  sub: string;
  id: number;
  username: string;
  name: string;
  email: string;
  local: number;
  admin: boolean;
  exp: number;
  profile_photo: string | null;
}

interface AuthState {
  user: UserPayload | null;
  token: string | null;
  isAuthenticated: boolean;
  updateUser: (newData: Partial<UserPayload>) => void;
  setUserFromToken: (token: string) => void;
  loadProfile: () => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  clearUser: () => void;
  checkTokenValidity: () => void;
}

function usuarioDoToken(decoded: TokenPayload): UserPayload {
  return {
    sub: decoded.sub,
    id: decoded.id,
    username: decoded.sub,
    name: decoded.sub,
    email: "",
    local: 0,
    admin: Boolean(decoded.admin),
    exp: decoded.exp,
    profile_photo: null,
  };
}

async function buscarPerfil(
  token: string,
): Promise<ProfileResponse | "unauthorized" | null> {
  try {
    const response = await fetch(`${API_BASE}/profile/`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (response.status === 401) return "unauthorized";
    if (!response.ok) return null;
    return (await response.json()) as ProfileResponse;
  } catch {
    return null;
  }
}

// Lê a sessão antes do primeiro render. Sem isso, no F5 o ProtectedRoute vê
// isAuthenticated=false e redireciona para /login.
function sessaoSalva() {
  const semSessao = { user: null, token: null, isAuthenticated: false };
  const token = localStorage.getItem("token");
  if (!token) return semSessao;
  try {
    const decoded = jwtDecode<TokenPayload>(token);
    if (decoded.exp < Date.now() / 1000) return semSessao;
    return { user: usuarioDoToken(decoded), token, isAuthenticated: true };
  } catch {
    return semSessao;
  }
}

let perfilEmAndamento: Promise<void> | null = null;

export const useAuthStore = create<AuthState>((set, get) => ({
  ...sessaoSalva(),

  setUserFromToken: (token) => {
    try {
      const decoded = jwtDecode<TokenPayload>(token);
      const now = Date.now() / 1000;

      if (decoded.exp < now) {
        localStorage.removeItem("token");
        set({ user: null, token: null, isAuthenticated: false });
        return;
      }

      localStorage.setItem("token", token);
      set({
        user: usuarioDoToken(decoded),
        token,
        isAuthenticated: true,
      });
      // Nome, e-mail, filial, admin e foto vêm de GET /profile/.
      void get().loadProfile();
    } catch (err) {
      console.error("Token inválido:", err);
      localStorage.removeItem("token");
      set({ user: null, token: null, isAuthenticated: false });
    }
  },

  loadProfile: async () => {
    if (perfilEmAndamento) return perfilEmAndamento;

    const token = get().token ?? localStorage.getItem("token");
    if (!token || !get().user) return;

    perfilEmAndamento = (async () => {
      const perfil = await buscarPerfil(token);
      if (perfil === "unauthorized") {
        localStorage.removeItem("token");
        set({ user: null, token: null, isAuthenticated: false });
        return;
      }
      if (!perfil) return;

      set((state) => {
        if (!state.user) return {};
        return {
          user: {
            ...state.user,
            username: perfil.username ?? state.user.username,
            name: perfil.name ?? perfil.username ?? state.user.name,
            email: perfil.email ?? state.user.email,
            local:
              perfil.local !== undefined && perfil.local !== null
                ? Number(perfil.local)
                : state.user.local,
            admin: Boolean(perfil.admin),
            profile_photo: perfil.profile_photo ?? null,
          },
        };
      });
    })().finally(() => {
      perfilEmAndamento = null;
    });

    return perfilEmAndamento;
  },

  updateUser: (newData: Partial<UserPayload>) =>
    set((state) => ({
      user: state.user ? { ...state.user, ...newData } : null,
    })),

  logout: async () => {
    const token = get().token ?? localStorage.getItem("token");
    try {
      if (token) {
        await fetch(`${API_BASE}/auth/logout`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
      }
    } catch {
      // Mesmo com falha de rede, a sessão local é encerrada.
    } finally {
      localStorage.removeItem("token");
      set({ user: null, token: null, isAuthenticated: false });
    }
  },

  logoutAll: async () => {
    const token = get().token ?? localStorage.getItem("token");
    try {
      if (token) {
        await fetch(`${API_BASE}/auth/logout-all`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
      }
    } catch {
      // Mesmo com falha de rede, a sessão local é encerrada.
    } finally {
      localStorage.removeItem("token");
      set({ user: null, token: null, isAuthenticated: false });
    }
  },

  clearUser: () => {
    localStorage.removeItem("token");
    set({ user: null, token: null, isAuthenticated: false });
  },

  checkTokenValidity: () => {
    const token = localStorage.getItem("token");
    if (!token) {
      set({ user: null, token: null, isAuthenticated: false });
      return;
    }

    try {
      const decoded = jwtDecode<TokenPayload>(token);
      const now = Date.now() / 1000;
      if (decoded.exp < now) {
        localStorage.removeItem("token");
        set({ user: null, token: null, isAuthenticated: false });
      } else {
        // Mantém o perfil já carregado (nome, filial, foto) na mesma sessão.
        if (get().token !== token || !get().user) {
          set({
            user: usuarioDoToken(decoded),
            token,
            isAuthenticated: true,
          });
        }
        void get().loadProfile();
      }
    } catch {
      localStorage.removeItem("token");
      set({ user: null, token: null, isAuthenticated: false });
    }
  },
}));
