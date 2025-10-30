import { createContext, useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import { getMe } from "../api";

type User = {
  id: number;
  email: string;
  full_name?: string;
  equipe_id?: number | null;
  roles: string[];
};

type AuthCtx = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
};

const Ctx = createContext<AuthCtx>(null!);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    // ⚡ bootstrap instantané depuis localStorage pour éviter le "flash"
    const raw = localStorage.getItem("me");
    return raw ? JSON.parse(raw) : null;
  });
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  // Boot session complète (valide le token + rafraîchit /users/me)
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) { setLoading(false); return; }
    api.get("/users/me")
      .then(r => {
        setUser(r.data);
        localStorage.setItem("me", JSON.stringify(r.data));
      })
      .catch(() => {
        localStorage.removeItem("token");
        localStorage.removeItem("me");
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    const r = await api.post("/auth/login", { email, password });
    const token = r.data.access_token;
    localStorage.setItem("token", token);

    const me = await getMe();
    setUser(me);
    localStorage.setItem("me", JSON.stringify(me));

    navigate("/");
  };

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("me");
    setUser(null);
    navigate("/login");
  };

  return (
    <Ctx.Provider value={{ user, loading, login, logout }}>
      {children}
    </Ctx.Provider>
  );
}
