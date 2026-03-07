const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');
const cors = require('cors');
const gameManager = require('./gameManager');
const { scenarios, wildcards } = require('./data/scenarios');

const app = express();
app.use(cors());

// Serve static files from the React frontend app
app.use(express.static(path.join(__dirname, '../frontend/dist')));

const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST']
    }
});

io.on('connection', (socket) => {
    console.log(`User connected: ${socket.id}`);

    socket.on('createRoom', (data, callback) => {
        const code = gameManager.createRoom(socket.id);
        gameManager.joinRoom(code, socket.id, data.playerName);
        socket.join(code);
        callback({ code, players: gameManager.getPlayers(code), isHost: true });
        console.log(`Room created: ${code}`);
    });

    socket.on('joinRoom', (data, callback) => {
        const result = gameManager.joinRoom(data.code, socket.id, data.playerName);
        if (!result || result.error) {
            return callback({ error: result?.error || 'Room not found' });
        }

        socket.join(data.code);
        const room = gameManager.getRoom(data.code);
        callback({ code: data.code, players: gameManager.getPlayers(data.code), isHost: false, phase: room.phase });

        io.to(data.code).emit('playerUpdate', gameManager.getPlayers(data.code));
        console.log(`${data.playerName} joined room: ${data.code}`);
    });

    // Host starts the game
    socket.on('startGame', (data) => {
        const room = gameManager.getRoom(data.code);
        if (room && room.hostId === socket.id) {
            gameManager.startRound(data.code, data.customScenario);
            io.to(data.code).emit('phaseChange', {
                phase: 'submission',
                scenario: room.scenario
            });

            // Timer for submission - 60s
            let timeLeft = 60;
            room.timer = setInterval(() => {
                timeLeft--;
                io.to(data.code).emit('timerUpdate', timeLeft);
                if (timeLeft <= 0) {
                    clearInterval(room.timer);
                    gameManager.startVotingPhase(data.code);
                    io.to(data.code).emit('phaseChange', { phase: 'voting', submissions: room.submissions });
                    startVotingTimer(data.code);
                }
            }, 1000);
        }
    });

    socket.on('submitKit', (data) => {
        const { allSubmitted, room } = gameManager.submitKit(data.code, socket.id, data.items);
        if (room && room.phase === 'submission') {
            io.to(data.code).emit('playerUpdate', gameManager.getPlayers(data.code));

            if (allSubmitted) {
                clearInterval(room.timer);
                gameManager.startVotingPhase(data.code);
                io.to(data.code).emit('phaseChange', { phase: 'voting', submissions: room.submissions });
                startVotingTimer(data.code);
            }
        }
    });

    socket.on('getWildcard', (callback) => {
        const item = gameManager.getRandomWildcard();
        callback({ item });
    });

    socket.on('submitVote', (data, callback) => {
        const result = gameManager.submitVote(data.code, socket.id, data.votedPlayerId);

        if (result && result.error) {
            if (callback) callback({ error: result.error });
            return;
        }

        if (result && result.room && result.room.phase === 'voting') {
            io.to(data.code).emit('playerUpdate', gameManager.getPlayers(data.code));

            if (result.allVoted) {
                clearInterval(result.room.timer);
                gameManager.endRound(data.code);
                io.to(data.code).emit('phaseChange', {
                    phase: 'reveal',
                    submissions: result.room.submissions,
                    players: gameManager.getPlayers(data.code)
                });
            }
        }
    });

    function startVotingTimer(code) {
        const room = gameManager.getRoom(code);
        if (!room) return;

        let timeLeft = 60;
        room.timer = setInterval(() => {
            timeLeft--;
            io.to(code).emit('timerUpdate', timeLeft);
            if (timeLeft <= 0) {
                clearInterval(room.timer);
                gameManager.endRound(code);
                io.to(code).emit('phaseChange', {
                    phase: 'reveal',
                    submissions: room.submissions,
                    players: gameManager.getPlayers(code)
                });
            }
        }, 1000);
    }

    socket.on('nextRound', (data) => {
        const room = gameManager.getRoom(data.code);
        if (room && room.hostId === socket.id) {
            room.phase = 'lobby';
            io.to(data.code).emit('phaseChange', { phase: 'lobby' });
        }
    });

    socket.on('disconnect', () => {
        console.log(`User disconnected: ${socket.id}`);
        const code = gameManager.leaveRoom(socket.id);
        if (code) {
            io.to(code).emit('playerUpdate', gameManager.getPlayers(code));
            const room = gameManager.getRoom(code);
            if (room) {
                // Tell clients who the new host is
                io.to(code).emit('hostUpdate', room.hostId);
            }
        }
    });
});

// Anything that doesn't match the API, send back index.html
app.get('/*', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/dist/index.html'));
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
});
