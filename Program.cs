using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Caching.Memory;
using RpsGame.HelpBot;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddMemoryCache();
builder.Services.AddHelpBot(builder.Configuration);

var port = Environment.GetEnvironmentVariable("PORT");
if (port != null) builder.WebHost.UseUrls($"http://0.0.0.0:{port}");

var app = builder.Build();
app.UseDefaultFiles();
app.UseStaticFiles();

const int MaxMoves = 99;
const int MaxNameLength = 20;

static string? ValidateMoves(string[]? moves)
{
    if (moves is null) return "Moves are required";
    if (moves.Length < 3) return "At least 3 moves are required";
    if (moves.Length > MaxMoves) return $"At most {MaxMoves} moves are allowed";
    if (moves.Length % 2 == 0) return "The number of moves must be odd";

    var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
    foreach (var m in moves)
    {
        if (string.IsNullOrWhiteSpace(m)) return "Move names must not be empty";
        if (m.Length > MaxNameLength) return $"Move names must be at most {MaxNameLength} characters";
        if (!seen.Add(m.Trim())) return "Move names must be unique";
    }
    return null;
}

app.MapPost("/api/start", (StartRequest req, IMemoryCache cache) =>
{
    var error = ValidateMoves(req.Moves);
    if (error is not null) return Results.BadRequest(error);
    var moves = req.Moves!;
    var index = RandomNumberGenerator.GetInt32(moves.Length);
    var key = RandomNumberGenerator.GetBytes(32);
    var hmac = HMACSHA256.HashData(key, Encoding.UTF8.GetBytes(moves[index]));

    var id = Guid.NewGuid().ToString("N");
    cache.Set(id, new Round(index, key, moves), TimeSpan.FromMinutes(10));

    return Results.Ok(new { roundId = id, hmac = Convert.ToHexString(hmac) });
});

app.MapPost("/api/play", (PlayRequest req, IMemoryCache cache) =>
{
    if (string.IsNullOrEmpty(req.RoundId) ||
        !cache.TryGetValue(req.RoundId, out Round? r) || r is null)
        return Results.NotFound("Round not found or expired");

    var n = r.Moves.Length;
    if (req.PlayerIndex < 0 || req.PlayerIndex >= n)
        return Results.BadRequest("Invalid move");

    cache.Remove(req.RoundId);

    var d = (r.ComputerIndex - req.PlayerIndex + n) % n;
    var result = d == 0 ? "draw" : d <= (n - 1) / 2 ? "lose" : "win";

    return Results.Ok(new
    {
        computerIndex = r.ComputerIndex,
        computerMove = r.Moves[r.ComputerIndex],
        key = Convert.ToHexString(r.Key),
        result
    });
});

app.MapHelpBot();

app.Run();

record StartRequest(string[]? Moves);
record PlayRequest(string? RoundId, int PlayerIndex);
record Round(int ComputerIndex, byte[] Key, string[] Moves);