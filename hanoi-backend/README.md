# Hanoi Backend

Express.js backend server for the Tower of Hanoi mobile application.

## Features

- RESTful API endpoint for solving Tower of Hanoi puzzles
- Route-controller pattern architecture
- CORS enabled for mobile app integration
- Input validation and error handling
- Recursive algorithm implementation

## Installation

```bash
cd hanoi-backend
npm install
```

## Running the Server

Development mode (with nodemon):
```bash
npm run dev
```

Production mode:
```bash
npm start
```

The server will run on `http://localhost:3000`

## API Endpoints

### POST /api/hanoi/solve

Solves the Tower of Hanoi puzzle for the given number of disks.

**Request Body:**
```json
{
  "disks": 4,
  "source": "A",
  "destination": "C",
  "auxiliary": "B",
  "algorithm": "recursive",
  "clientId": "react-native-app",
  "timestamp": "2023-12-07T10:30:00.000Z"
}
```

**Response:**
```json
{
  "success": true,
  "disks": 4,
  "totalMoves": 15,
  "initialState": {
    "A": [4, 3, 2, 1],
    "B": [],
    "C": []
  },
  "moves": [
    { "disk": 1, "from": "A", "to": "B" },
    { "disk": 2, "from": "A", "to": "C" },
    // ... more moves
  ]
}
```

### GET /health

Health check endpoint that returns server status.

## Project Structure

```
hanoi-backend/
├── controllers/
│   └── hanoiController.js    # Business logic for Hanoi solver
├── routes/
│   └── hanoiRoutes.js        # Route definitions
├── server.js                 # Main server file
├── package.json
└── README.md
```