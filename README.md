# RpsGame

A configurable single-player Rock Paper Scissors game built with C# and ASP.NET Core.

## Features

- Play against the computer.
- Support for an odd number of moves (minimum 3, maximum 99).
- Move name validation (unique names, maximum 20 characters).
- Cryptographically secure random computer move selection.
- HMAC-SHA256 commitment for verifiable computer move selection.
- Reveal the computer's move and verification key after the player makes a move.
- Round expiration after 10 minutes.
- Single-use game rounds.
- Docker support for containerized deployment.

## Help bot

I added a Help button for questions about the game. It works in two steps:

1. Common questions ("what beats Rock?", "best strategy?") are answered directly from the game rules, so no AI is needed.
2. Other questions are sent to an AI model, together with the current rules so that it has the correct facts.

The AI part needs the `HELPBOT_API_KEY` environment variable. Without it, the rule-based answers still work.

## Technologies

- C#
- .NET 11
- ASP.NET Core Minimal API
- HTML, CSS and JavaScript
- Docker
- HMAC-SHA256

## How to Run Locally

### Prerequisites

- .NET 11 SDK

### Run the application

```bash
git clone https://github.com/likhon7801/RpsGame.git
cd RpsGame
dotnet restore
dotnet run
```

Open the local URL displayed in the terminal.

## Docker

### Build the Docker image

```bash
docker build -t rpsgame:local .
```

### Run the container

```bash
docker run -d -p 10000:10000 --name rpsgame-container rpsgame:local
```

Open:

http://localhost:10000

## API Endpoints

### POST /api/start

Starts a new game round.

Request:

```json
{
  "moves": ["Rock", "Paper", "Scissors"]
}
```

Response includes a round ID and the HMAC-SHA256 commitment.

### POST /api/play

Submits the player's selected move.

Request:

```json
{
  "roundId": "your-round-id",
  "playerIndex": 0
}
```

Response includes the computer's move, verification key, and game result.

## HMAC Verification

The computer's move is selected before the player makes a choice.

The server generates a random secret key and calculates an HMAC-SHA256 hash of the selected move. After the player submits a move, the server reveals the computer's move and secret key so the commitment can be verified.

## Repository

https://github.com/likhon7801/RpsGame