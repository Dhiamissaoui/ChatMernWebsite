import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { API_URL } from "./config.js";

const ROOMS = ["general", "tech", "random"];

export default function Chat({ auth, onLogout }) {
  const [room, setRoom] = useState("general");
  const [messages, setMessages] = useState([]);
  const [online, setOnline] = useState([]);
  const [text, setText] = useState("");
  const socketRef = useRef(null);
  const roomRef = useRef(room);
  const bottomRef = useRef(null);

  // Connexion socket (une seule fois)
  useEffect(() => {
    const socket = io(API_URL, { auth: { token: auth.token } });
    socketRef.current = socket;

    socket.on("connect_error", (err) => {
      if (err.message === "Non authentifié") onLogout();
    });
    socket.on("online_users", setOnline);
    socket.on("new_message", (msg) => {
      if (msg.room === roomRef.current) setMessages((prev) => [...prev, msg]);
    });
    socket.on("connect", () => {
      socket.emit("join_room", roomRef.current, setMessages);
    });

    return () => socket.disconnect();
  }, []);

  // Changement de salon
  useEffect(() => {
    roomRef.current = room;
    setMessages([]);
    socketRef.current?.emit("join_room", room, setMessages);
  }, [room]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    socketRef.current.emit("send_message", { room, text });
    setText("");
  };

  return (
    <div className="chat">
      <aside className="sidebar">
        <h3>Salons</h3>
        {ROOMS.map((r) => (
          <button key={r} className={r === room ? "room active" : "room"} onClick={() => setRoom(r)}>
            # {r}
          </button>
        ))}
        <h3>En ligne ({online.length})</h3>
        <ul>
          {online.map((u) => (
            <li key={u}>● {u}</li>
          ))}
        </ul>
        <button className="logout" onClick={onLogout}>
          Déconnexion ({auth.username})
        </button>
      </aside>

      <main className="main">
        <header># {room}</header>
        <div className="messages">
          {messages.map((m) => (
            <div key={m._id} className={m.username === auth.username ? "msg mine" : "msg"}>
              <b>{m.username}</b>
              <span>{m.text}</span>
              <small>{new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</small>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>
        <form className="composer" onSubmit={send}>
          <input
            placeholder={`Message dans #${room}`}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button type="submit">Envoyer</button>
        </form>
      </main>
    </div>
  );
}
