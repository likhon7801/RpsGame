# RpsGame

Rock Paper Scissors in the browser, but you can use any odd number of moves (3 to 99). Built with ASP.NET Core Minimal API and plain JavaScript.

Live demo: https://rpsgame-fi9a.onrender.com/

## What you can do

- Play against the computer.
- Add, remove and rename moves in Settings, and drag them to change the order.
- Check that the computer did not change its move.
- Ask the help bot about the rules or strategy.

## Rules

The order of the moves decides who wins. Each move beats the half of the other moves that come before it in the list (wrapping around), and loses to the half that come after it.

## Fair play

Before you pick, the server chooses its move and shows you an HMAC-SHA256 of it. After the round it reveals the move and the key, so you can calculate the HMAC yourself and compare. The key is hex encoded.

Each round can be played once and expires after 10 minutes.

## Help bot

Questions go to an AI model along with the current rules. If the AI call fails, common questions are still answered from the game rules.

To turn on the AI, set the `HELPBOT_API_KEY` environment variable. The default provider is Groq. Don't commit the key.

## Run it

You need the .NET 11 SDK.

```bash
git clone https://github.com/likhon7801/RpsGame.git
cd RpsGame
dotnet run
```

Then open the URL shown in the terminal.

Or with Docker:

```bash
docker build -t rpsgame .
docker run -p 10000:10000 rpsgame
```

Then open http://localhost:10000
