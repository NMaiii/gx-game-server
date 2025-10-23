const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" } // cho phép tất cả kết nối, production có thể giới hạn lại
});

const MAX_PLAYERS_PER_ROOM = 2;
const rooms = new Map();

io.on("connection", (socket) => {
  console.log("Client connected:", socket.id);

  socket.on("create_room", ({ roomID }, cb) => {
    if (rooms.has(roomID)) return cb({ ok: false, error: "Room exists" });
    rooms.set(roomID, { players: {} });
    cb({ ok: true });
    console.log("Room created:", roomID);
  });

  socket.on("join_room", ({ roomID, name }, cb) => {
    if (!rooms.has(roomID)) return cb({ ok: false, error: "No such room" });
    const room = rooms.get(roomID);
    const numPlayers = Object.keys(room.players).length;
    if (numPlayers >= MAX_PLAYERS_PER_ROOM)
      return cb({ ok: false, error: "Room full" });

    room.players[socket.id] = { id: socket.id, name, x: 0, y: 0 };
    socket.join(roomID);
    socket.roomID = roomID;
    cb({ ok: true, players: room.players });

    socket.to(roomID).emit("player_joined", { id: socket.id, name });
    console.log(`${name} joined room ${roomID}`);
  });

  socket.on("input", (data) => {
    const roomID = socket.roomID;
    if (!roomID || !rooms.has(roomID)) return;
    const room = rooms.get(roomID);
    const player = room.players[socket.id];
    if (!player) return;

    // Xử lý đơn giản để test
    if (data.left) player.x -= 5;
    if (data.right) player.x += 5;
    if (data.up) player.y -= 5;
    if (data.down) player.y += 5;
  });

  socket.on("disconnect", () => {
    const roomID = socket.roomID;
    if (roomID && rooms.has(roomID)) {
      const room = rooms.get(roomID);
      delete room.players[socket.id];
      io.in(roomID).emit("player_left", { id: socket.id });
      if (Object.keys(room.players).length === 0) rooms.delete(roomID);
    }
    console.log("Client disconnected:", socket.id);
  });
});

setInterval(() => {
  rooms.forEach((room, roomID) => {
    io.in(roomID).emit("state", { players: room.players });
  });
}, 100);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
