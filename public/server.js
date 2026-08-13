const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

const pcStates = {};

app.use(express.static(path.join(__dirname, 'public')));

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin', 'index.html'));
});

app.get('/pc:id', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'pc', 'index.html'));
});

io.on('connection', (socket) => {
  socket.on('register-pc', (pcId) => {
    socket.pcId = pcId;
    socket.join(pcId);
    if (!pcStates[pcId]) {
      pcStates[pcId] = { online: true, status: 'AGUARDANDO' };
    } else {
      pcStates[pcId].online = true;
    }
    io.to('admin-room').emit('state-update', pcStates);
  });

  socket.on('register-admin', () => {
    socket.join('admin-room');
    socket.emit('state-update', pcStates);
  });

  socket.on('admin-command', ({ pcId, command }) => {
    if (command === 'START') {
      if (!pcStates[pcId]) pcStates[pcId] = { online: true, status: 'AGUARDANDO' };
      pcStates[pcId].status = 'REPRODUZINDO';
      io.to(pcId).emit('play-video');
    } else if (command === 'STOP') {
      if (pcStates[pcId]) pcStates[pcId].status = 'AGUARDANDO';
      io.to(pcId).emit('pause-video');
    }
    io.to('admin-room').emit('state-update', pcStates);
  });

  socket.on('video-ended', () => {
    const pcId = socket.pcId;
    if (pcId && pcStates[pcId]) {
      pcStates[pcId].status = 'FINALIZADO';
      io.to('admin-room').emit('state-update', pcStates);
    }
  });

  socket.on('disconnect', () => {
    if (socket.pcId && pcStates[socket.pcId]) {
      pcStates[socket.pcId].online = false;
      io.to('admin-room').emit('state-update', pcStates);
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});
// Assim que abrir a página do Admin, ele dispara sozinho depois de 2 segundos:
window.onload = () => {
  setTimeout(() => {
    iniciarAutomacao();
  }, 2000);
};