const { scenarios, wildcards } = require('./data/scenarios');

class GameManager {
    constructor() {
        this.rooms = new Map();
    }

    generateRoomCode() {
        let code;
        do {
            code = Math.floor(1000 + Math.random() * 9000).toString();
        } while (this.rooms.has(code));
        return code;
    }

    createRoom(hostId) {
        const code = this.generateRoomCode();
        this.rooms.set(code, {
            code,
            hostId,
            players: new Map(), // socketId -> { id, name, score, currentItems, votedFor }
            phase: 'lobby', // lobby, submission, voting, reveal
            scenario: '',
            submissions: [],
            timer: null
        });
        return code;
    }

    joinRoom(code, socketId, playerName) {
        const room = this.rooms.get(code);
        if (!room) return null;
        if (room.phase !== 'lobby') return { error: 'Game already in progress' };

        room.players.set(socketId, {
            id: socketId,
            name: playerName,
            score: 0,
            currentItems: [],
            votedFor: null
        });

        return room;
    }

    leaveRoom(socketId) {
        for (const [code, room] of this.rooms.entries()) {
            if (room.players.has(socketId)) {
                room.players.delete(socketId);
                if (room.players.size === 0) {
                    this.rooms.delete(code);
                } else if (room.hostId === socketId) {
                    // Reassign host
                    room.hostId = Array.from(room.players.keys())[0];
                }
                return code;
            }
        }
        return null;
    }

    getRoom(code) {
        return this.rooms.get(code);
    }

    getPlayers(code) {
        const room = this.rooms.get(code);
        if (!room) return [];
        return Array.from(room.players.values());
    }

    startRound(code, customScenario = null) {
        const room = this.rooms.get(code);
        if (!room) return null;

        room.phase = 'submission';
        room.scenario = customScenario || scenarios[Math.floor(Math.random() * scenarios.length)];
        room.submissions = [];

        // Reset player states for the round
        for (const player of room.players.values()) {
            player.currentItems = [];
            player.votedFor = null;
        }

        return room;
    }

    submitKit(code, socketId, items) {
        const room = this.rooms.get(code);
        if (!room || room.phase !== 'submission') return false;

        const player = room.players.get(socketId);
        if (!player) return false;

        player.currentItems = items;

        // Check if everyone submitted
        const allSubmitted = Array.from(room.players.values()).every(p => p.currentItems.length > 0);
        return { allSubmitted, room };
    }

    startVotingPhase(code) {
        const room = this.rooms.get(code);
        if (!room) return null;

        room.phase = 'voting';

        room.submissions = Array.from(room.players.values()).map(p => ({
            playerId: p.id,
            items: p.currentItems,
            votes: 0
        }));

        return room;
    }

    submitVote(code, socketId, votedPlayerId) {
        const room = this.rooms.get(code);
        if (!room || room.phase !== 'voting') return false;

        if (socketId === votedPlayerId) return { error: "Cannot vote for yourself" };

        const player = room.players.get(socketId);
        if (!player || player.votedFor) return false; // Already voted or not in room

        player.votedFor = votedPlayerId;

        const submission = room.submissions.find(s => s.playerId === votedPlayerId);
        if (submission) submission.votes += 1;

        const allVoted = Array.from(room.players.values()).every(p => p.votedFor !== null);

        return { allVoted, room };
    }

    endRound(code) {
        const room = this.rooms.get(code);
        if (!room) return null;

        room.phase = 'reveal';

        // Calculate scores
        for (const sub of room.submissions) {
            const player = room.players.get(sub.playerId);
            if (player) {
                player.score += sub.votes * 10;
            }
        }

        // Sort submissions by votes to find winner(s)
        room.submissions.sort((a, b) => b.votes - a.votes);

        return room;
    }

    getRandomWildcard() {
        return wildcards[Math.floor(Math.random() * wildcards.length)];
    }
}

module.exports = new GameManager();
