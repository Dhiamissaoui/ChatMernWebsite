require("dotenv").config();
const express = require("express");
const http = require("http");
const cors = require("cors");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");
const User = require("./models/User");
const Message = require("./models/Message");

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/chat_app";
const JWT_SECRET = process.env.JWT_SECRET || "dev_secret";
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";
const ROOMS = ["general", "tech", "random"];

const app = express();
app.use(cors({ origin: CLIENT_URL }));
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: CLIENT_URL } });

const signToken = (user) =>
  jwt.sign({ id: user._id, username: user.username }, JWT_SECRET, { expiresIn: "7d" });

// ---------- REST : authentification ----------
app.post("/api/register", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password || username.length < 3 || password.length < 4)
      return res.status(400).json({ error: "Nom (3+) et mot de passe (4+) requis" });
    if (await User.findOne({ username }))
      return res.status(409).json({ error: "Nom d'utilisateur déjà pris" });
    const user = await User.create({ username, password: await bcrypt.hash(password, 10) });
    res.status(201).json({ token: signToken(user), username: user.username });
  } catch (e) {
    res.status(500).json({ error: "Erreur serveur" });
  }
});

app.post("/api/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = await User.findOne({ username });
    if (!user || !(await bcrypt.compare(password, user.password)))
      return res.status(401).json({ error: "Identifiants incorrects" });
    res.json({ token: signToken(user), username: user.username });
  } catch (e) {
    res.status(500).json({ error: "Erreur serveur" });
  }
});

app.get("/api/rooms", (req, res) => res.json(ROOMS));

// ---------- Socket.IO : authentification par token ----------
io.use((socket, next) => {
  try {
    const payload = jwt.verify(socket.handshake.auth.token, JWT_SECRET);
    socket.user = { id: payload.id, username: payload.username };
    next();
  } catch {
    next(new Error("Non authentifié"));
  }
});

const broadcastOnline = () => {
  const names = [...new Set([...io.sockets.sockets.values()].map((s) => s.user.username))];
  io.emit("online_users", names);
};

io.on("connection", (socket) => {
  broadcastOnline();

  socket.on("join_room", async (room, cb) => {
    if (!ROOMS.includes(room)) return;
    ROOMS.forEach((r) => socket.leave(r));
    socket.join(room);
    const history = await Message.find({ room }).sort({ createdAt: -1 }).limit(50).lean();
    cb?.(history.reverse());
  });

  socket.on("send_message", async ({ room, text }) => {
    if (!ROOMS.includes(room) || !text || !text.trim()) return;
    const msg = await Message.create({ room, username: socket.user.username, text: text.trim() });
    io.to(room).emit("new_message", msg);
  });

  socket.on("disconnect", broadcastOnline);
});

mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log("MongoDB connecté");
    server.listen(PORT, () => console.log(`Serveur sur http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error("Erreur MongoDB:", err.message);
    process.exit(1);
  });
