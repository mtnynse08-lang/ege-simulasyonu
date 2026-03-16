const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http);

app.use(express.static(__dirname));

let players = {};
let gameStarted = false;

io.on('connection', (socket) => {
    socket.on('newPlayer', (userData) => {
        players[socket.id] = {
            id: socket.id,
            x: Math.random() * 10 - 5,
            z: Math.random() * 10 - 5,
            color: userData.color,
            name: userData.name || "Ege",
            inArena: false,
            isAlive: true
        };
        io.emit('updatePlayers', players);
    });

    socket.on('playerMove', (data) => {
        if (players[socket.id]) {
            players[socket.id].x = data.x;
            players[socket.id].z = data.z;
            players[socket.id].inArena = data.inArena;
            
            let allPlayers = Object.values(players);
            // Sunucuda oynarken senkronizasyon için en az 2 kişi kontrolü
            if (allPlayers.length >= 2 && allPlayers.every(p => p.inArena) && !gameStarted) {
                gameStarted = true;
                let count = 5;
                let timer = setInterval(() => {
                    io.emit('countdown', count);
                    if (count <= 0) { 
                        clearInterval(timer); 
                        io.emit('gameStart'); 
                    }
                    count--;
                }, 1000);
            }
            socket.broadcast.emit('updatePlayers', players);
        }
    });

    socket.on('hit', (data) => {
        // Oturaklı sumo fiziği
        io.emit('applyForce', { 
            targetId: data.targetId, 
            attackerId: socket.id, 
            force: data.force, 
            multiplier: 3.5 
        }); 
    });

    socket.on('playerFell', () => {
        if (players[socket.id]) {
            players[socket.id].isAlive = false;
            socket.emit('gameOver');
            let alive = Object.values(players).filter(p => p.isAlive);
            if (alive.length === 1 && gameStarted) {
                io.to(alive[0].id).emit('playerWin');
                gameStarted = false;
            }
        }
    });

    socket.on('disconnect', () => {
        delete players[socket.id];
        io.emit('updatePlayers', players);
    });
});

// ONLINE HOSTER UYUMLU PORT AYARI
const PORT = process.env.PORT || 3000;
http.listen(PORT, () => console.log(`EGE SİMÜLASYONU ${PORT} portunda aktif!`));