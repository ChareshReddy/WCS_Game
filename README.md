# WCS Game

WCS Game is a multiplayer web-based gaming platform that combines classic and casual games into a single application. The project is built with a separate frontend and backend architecture using Vite, Express, and Socket.IO for real-time communication.

The application is designed to support interactive gameplay, multiplayer connectivity, and scalable game integration.

---

# Features

* Multiple games in a single platform
* Real-time multiplayer communication using Socket.IO
* Separate frontend and backend architecture
* Fast frontend development with Vite
* Responsive user interface
* Scalable project structure for adding more games
* Lightweight backend with Express.js
* Cross-device browser support

---

# Current Tech Stack

## Frontend

* Vite
* JavaScript
* HTML5
* CSS3
* Socket.IO Client

## Backend

* Node.js
* Express.js
* Socket.IO
* CORS

---

# Project Structure

```bash
WCS_Game/
│
├── frontend/                  # Frontend Vite application
│   ├── public/
│   ├── src/
│   ├── package.json
│   └── vite.config.js
│
├── backend/                   # Backend Express + Socket.IO server
│   ├── package.json
│   └── index.js
│
├── package.json               # Root package manager scripts
└── README.md
```

---

# Installation

## Clone the Repository

```bash
git clone https://github.com/ChareshReddy/WCS_Game.git
```

## Navigate to the Project Folder

```bash
cd WCS_Game
```

---

# Install Dependencies

The root project automatically installs both frontend and backend dependencies.

```bash
npm install
```

---

# Running the Project

## Start Frontend

```bash
cd frontend
npm run dev
```

The frontend runs using Vite.

---

## Start Backend

```bash
cd backend
node index.js
```

The backend server handles multiplayer communication and APIs.

---

# Root Scripts

The root `package.json` contains helper scripts:

```bash
npm install
```

Installs dependencies for both frontend and backend.

```bash
npm run build
```

Builds the frontend project.

```bash
npm start
```

Starts the backend server.

---

# Real-Time Communication

This project uses Socket.IO for:

* Multiplayer game events
* Real-time synchronization
* Live communication between players
* Interactive gameplay updates

---

# Future Improvements

* User authentication
* Game rooms and matchmaking
* Player profiles
* Leaderboards
* Game history tracking
* Chat system
* Mobile optimization
* Additional multiplayer games

---

# Author

## Charesh Reddy Guntakrindapalli

* GitHub: [https://github.com/ChareshReddy](https://github.com/ChareshReddy)
* LinkedIn: [https://linkedin.com/in/chareshreddy](https://linkedin.com/in/chareshreddy)

---

# License

This project is licensed under the MIT License.

---

# Support

If you found this project useful:

* Star the repository
* Share the project
* Contribute improvements
