import { useState } from "react";
import { API_URL } from "./config.js";

export default function Login({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const res = await fetch(`${API_URL}/api/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error || "Erreur");
      onLogin(data);
    } catch {
      setError("Serveur injoignable");
    }
  };

  return (
    <div className="center">
      <form className="card" onSubmit={submit}>
        <h2>{mode === "login" ? "Connexion" : "Inscription"}</h2>
        <input
          placeholder="Nom d'utilisateur"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
        />
        <input
          type="password"
          placeholder="Mot de passe"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error && <p className="error">{error}</p>}
        <button type="submit">{mode === "login" ? "Se connecter" : "Créer le compte"}</button>
        <p className="link" onClick={() => setMode(mode === "login" ? "register" : "login")}>
          {mode === "login" ? "Pas de compte ? S'inscrire" : "Déjà un compte ? Se connecter"}
        </p>
      </form>
    </div>
  );
}
