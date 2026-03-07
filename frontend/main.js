import { io } from 'socket.io-client';

// Configure server URL
// When running locally, assume backend is on port 3001
const socket = io(window.location.hostname === 'localhost' ? 'http://localhost:3001' : window.location.origin);

// DOM Elements
const errorMsg = document.getElementById('error-msg');
const screens = document.querySelectorAll('.screen');

// User Input
const playerNameInput = document.getElementById('player-name');
const roomCodeInput = document.getElementById('room-code-input');
const customScenarioInput = document.getElementById('custom-scenario');

// Item Inputs
const item1 = document.getElementById('item-1');
const item2 = document.getElementById('item-2');
const item3 = document.getElementById('item-3');

// Buttons
const btnCreateRoom = document.getElementById('btn-create-room');
const btnJoinRoom = document.getElementById('btn-join-room');
const btnStartGame = document.getElementById('btn-start-game');
const btnSubmitKit = document.getElementById('btn-submit-kit');
const btnWildcard = document.getElementById('btn-wildcard');
const btnNextRound = document.getElementById('btn-next-round');

// Display
const lobbyCode = document.getElementById('lobby-code');
const lobbyPlayers = document.getElementById('lobby-players');
const hostControls = document.getElementById('host-controls');
const waitingMsg = document.getElementById('waiting-msg');
const currentScenario = document.getElementById('current-scenario');
const voteScenario = document.getElementById('vote-scenario');
const submitTimer = document.getElementById('submit-timer');
const voteTimer = document.getElementById('vote-timer');
const kitsContainer = document.getElementById('kits-container');
const winnerDisplay = document.getElementById('winner-display');
const leaderboard = document.getElementById('leaderboard');
const hostNextControls = document.getElementById('host-next-controls');
const waitingNextMsg = document.getElementById('waiting-next-msg');
const submittedMsg = document.getElementById('submitted-msg');
const votedMsg = document.getElementById('voted-msg');

// Game State
let currentState = {
    playerName: '',
    roomCode: '',
    isHost: false,
    players: [],
    myId: null,
    wildcardUsed: false,
    myVotedKitId: null
};

// Utils
function showError(msg) {
    errorMsg.textContent = msg;
    setTimeout(() => errorMsg.textContent = '', 4000);
}

function showScreen(screenId) {
    screens.forEach(s => s.classList.remove('active'));
    document.getElementById(screenId).classList.add('active');
}

function resetInputs() {
    item1.value = '';
    item2.value = '';
    item3.value = '';
    item1.disabled = false;
    btnWildcard.disabled = false;
    btnSubmitKit.disabled = false;
    submittedMsg.classList.add('hidden');
    currentState.wildcardUsed = false;
    currentState.myVotedKitId = null;
    votedMsg.classList.add('hidden');
}

// Socket Events Setup
socket.on('connect', () => {
    currentState.myId = socket.id;
    console.log('Connected to server', currentState.myId);
});

socket.on('playerUpdate', (players) => {
    currentState.players = players;
    renderLobbyPlayers();
});

socket.on('hostUpdate', (newHostId) => {
    if (currentState.myId === newHostId) {
        currentState.isHost = true;
        updateHostControls();
    }
});

socket.on('phaseChange', (data) => {
    if (data.phase === 'lobby') {
        showScreen('screen-lobby');
        updateHostControls();
    } else if (data.phase === 'submission') {
        resetInputs();
        currentScenario.textContent = data.scenario;
        voteScenario.textContent = data.scenario;
        submitTimer.textContent = '60';
        showScreen('screen-submission');
    } else if (data.phase === 'voting') {
        voteTimer.textContent = '60';
        renderVotingPhase(data.submissions);
        showScreen('screen-voting');
    } else if (data.phase === 'reveal') {
        renderRevealPhase(data.submissions, data.players);
        if (currentState.isHost) {
            hostNextControls.classList.remove('hidden');
            waitingNextMsg.classList.add('hidden');
        } else {
            hostNextControls.classList.add('hidden');
            waitingNextMsg.classList.remove('hidden');
        }
        showScreen('screen-reveal');
    }
});

socket.on('timerUpdate', (timeLeft) => {
    submitTimer.textContent = timeLeft;
    voteTimer.textContent = timeLeft;
});

// UI Rendering logic
function renderLobbyPlayers() {
    lobbyPlayers.innerHTML = '';

    currentState.players.forEach((p, index) => {
        const li = document.createElement('li');
        li.className = 'player-card';
        li.textContent = p.name + (p.id === currentState.myId ? ' (You)' : '');

        // First player in list is usually host (if arrays maintained by server)
        if (index === 0) {
            const badge = document.createElement('span');
            badge.className = 'host-badge';
            badge.textContent = 'Host';
            li.appendChild(badge);
        }

        lobbyPlayers.appendChild(li);
    });
}

function updateHostControls() {
    if (currentState.isHost) {
        hostControls.classList.remove('hidden');
        waitingMsg.classList.add('hidden');
    } else {
        hostControls.classList.add('hidden');
        waitingMsg.classList.remove('hidden');
    }
}

function renderVotingPhase(submissions) {
    kitsContainer.innerHTML = '';
    votedMsg.classList.add('hidden');

    submissions.forEach((sub, index) => {
        // Hide names initially
        const card = document.createElement('div');
        card.className = 'kit-card';
        card.dataset.playerId = sub.playerId;

        // Cannot vote for self
        if (sub.playerId === currentState.myId) {
            card.classList.add('disabled');
            card.title = "This is your kit. You cannot vote for yourself.";
        }

        // Create kit item display
        sub.items.forEach(item => {
            const el = document.createElement('div');
            el.className = 'kit-item';
            el.textContent = item;
            card.appendChild(el);
        });

        card.addEventListener('click', () => {
            if (currentState.myVotedKitId || sub.playerId === currentState.myId) return;

            // Submit vote
            socket.emit('submitVote', { code: currentState.roomCode, votedPlayerId: sub.playerId }, (res) => {
                if (res && res.error) {
                    showError(res.error);
                } else {
                    currentState.myVotedKitId = sub.playerId;
                    card.classList.add('selected');
                    votedMsg.classList.remove('hidden');

                    // Disable other cards intuitively
                    Array.from(kitsContainer.children).forEach(c => c.classList.add('disabled'));
                }
            });
        });

        kitsContainer.appendChild(card);
    });
}

function renderRevealPhase(submissions, players) {
    // Reset
    leaderboard.innerHTML = '';

    // Display Winner(s)
    const highestVotes = submissions.length > 0 ? submissions[0].votes : 0;
    const winners = submissions.filter(s => s.votes === highestVotes && s.votes > 0);

    const winningKitCont = document.getElementById('winning-kit-items');
    const winnerNameNode = document.getElementById('winner-name');
    winningKitCont.innerHTML = '';

    if (winners.length > 0) {
        // Just show the top winner for simplicity if tie
        const winner = winners[0];
        const winningPlayer = players.find(p => p.id === winner.playerId);

        winner.items.forEach(item => {
            const el = document.createElement('div');
            el.className = 'kit-item';
            el.textContent = item;
            winningKitCont.appendChild(el);
        });

        winnerNameNode.textContent = `${winningPlayer ? winningPlayer.name : 'Unknown'} won with ${winner.votes} votes!`;
    } else {
        winnerNameNode.textContent = "Nobody won. Maybe nobody voted?";
    }

    // Display Leaderboard
    // Sort players by score
    const sortedPlayers = [...players].sort((a, b) => b.score - a.score);

    sortedPlayers.forEach((p, index) => {
        const row = document.createElement('div');
        row.className = `score-row ${index === 0 && p.score > 0 ? 'winner' : ''}`;

        const nameEl = document.createElement('div');
        nameEl.textContent = p.name + (p.id === currentState.myId ? ' (You)' : '');

        const scoreEl = document.createElement('div');
        scoreEl.className = 'score-pts';
        scoreEl.textContent = `${p.score} PTS`;

        row.appendChild(nameEl);
        row.appendChild(scoreEl);
        leaderboard.appendChild(row);
    });
}

// User Actions
btnCreateRoom.addEventListener('click', () => {
    const name = playerNameInput.value.trim() || 'Player A';
    currentState.playerName = name;

    socket.emit('createRoom', { playerName: name }, (res) => {
        currentState.roomCode = res.code;
        currentState.isHost = res.isHost;
        currentState.players = res.players;

        lobbyCode.textContent = res.code;
        renderLobbyPlayers();
        showScreen('screen-lobby');
        updateHostControls();
    });
});

btnJoinRoom.addEventListener('click', () => {
    const name = playerNameInput.value.trim() || 'Player B';
    const code = roomCodeInput.value.trim().toUpperCase();

    if (!code || code.length !== 4) {
        showError("Please enter a valid 4-digit room code.");
        return;
    }

    currentState.playerName = name;

    socket.emit('joinRoom', { playerName: name, code }, (res) => {
        if (res.error) {
            showError(res.error);
        } else {
            currentState.roomCode = res.code;
            currentState.isHost = res.isHost;
            currentState.players = res.players;

            lobbyCode.textContent = res.code;
            renderLobbyPlayers();
            showScreen('screen-lobby');
            updateHostControls();
        }
    });
});

btnStartGame.addEventListener('click', () => {
    const customStr = customScenarioInput.value.trim();
    socket.emit('startGame', {
        code: currentState.roomCode,
        customScenario: customStr || null
    });
    customScenarioInput.value = '';
});

btnWildcard.addEventListener('click', () => {
    socket.emit('getWildcard', (res) => {
        if (res && res.item) {
            item1.value = res.item;
            item1.disabled = true; // Lock the wildcard item
            btnWildcard.disabled = true;
            currentState.wildcardUsed = true;
        }
    });
});

btnSubmitKit.addEventListener('click', () => {
    const i1 = item1.value.trim();
    const i2 = item2.value.trim();
    const i3 = item3.value.trim();

    if (!i1 || !i2 || !i3) {
        showError("Please fill out all 3 items to submit your kit.");
        return;
    }

    btnSubmitKit.disabled = true;
    submittedMsg.classList.remove('hidden');

    socket.emit('submitKit', {
        code: currentState.roomCode,
        items: [i1, i2, i3]
    });
});

btnNextRound.addEventListener('click', () => {
    socket.emit('nextRound', { code: currentState.roomCode });
});
