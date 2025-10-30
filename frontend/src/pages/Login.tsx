// src/pages/Login.tsx
import { useState } from "react";
import { useAuth } from "../auth/AuthContext";

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    try {
      await login(email, password);
    } catch (e: any) {
      setErr(e?.message || "Échec de la connexion");
    }
  };

  return (
    <form onSubmit={submit} className="max-w-sm mx-auto mt-24 space-y-3">
      <h1 className="text-2xl font-semibold">Connexion</h1>
      <input className="border p-2 w-full" placeholder="Email" type="email"
             value={email} onChange={(e)=>setEmail(e.target.value)} />
      <input className="border p-2 w-full" placeholder="Mot de passe" type="password"
             value={password} onChange={(e)=>setPassword(e.target.value)} />
      {err && <p className="text-red-600 text-sm">{err}</p>}
      <button className="bg-blue-500 text-white px-4 py-2 rounded">Se connecter</button>
    </form>
  );
}
