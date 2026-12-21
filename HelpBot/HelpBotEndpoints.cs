#nullable enable
using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace RpsGame.HelpBot;

public sealed record HelpRequest(string? Question, List<string>? Moves);
public sealed record HelpResponse(string Answer, string Source);

public static class HelpBotEndpoints
{
    private static readonly ConcurrentDictionary<string, (DateTime windowStart, int count)> Hits = new();

    public static IServiceCollection AddHelpBot(this IServiceCollection services, IConfiguration config)
    {
        services.Configure<HelpBotOptions>(o =>
        {
            config.GetSection("HelpBot").Bind(o);
            var envKey = Environment.GetEnvironmentVariable("HELPBOT_API_KEY");
            if (!string.IsNullOrWhiteSpace(envKey)) o.ApiKey = envKey;
        });
        services.AddHttpClient<LlmClient>();
        return services;
    }

    public static IEndpointRouteBuilder MapHelpBot(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/help", async (HelpRequest req, HttpContext http, LlmClient llm, ILogger<LlmClient> log, CancellationToken ct) =>
        {
            if (TooManyRequests(http.Connection.RemoteIpAddress?.ToString() ?? "unknown"))
                return Results.Json(new HelpResponse("Too many questions. Please wait a minute.", "limit"), statusCode: 429);

            var question = (req.Question ?? "").Trim();
            if (question.Length == 0)
                return Results.BadRequest(new HelpResponse("Please type a question.", "error"));
            if (question.Length > 300)
                return Results.BadRequest(new HelpResponse("Please keep the question under 300 characters.", "error"));

            var rules = new GameRules(req.Moves ?? new List<string>());
            if (!rules.IsValid || rules.Count > 99 || rules.Moves.Any(m => m.Length > 40))
                return Results.BadRequest(new HelpResponse("The move list is not valid (odd number, at least 3, unique names).", "error"));

            var direct = RuleBasedAnswerer.TryAnswer(question, rules);
            if (direct is not null)
                return Results.Ok(new HelpResponse(direct, "rules"));

            try
            {
                var ai = await llm.AskAsync(BuildPrompt(rules), question, ct);
                if (ai is not null) return Results.Ok(new HelpResponse(ai, "ai"));
            }
            catch (Exception ex)
            {
                log.LogWarning(ex, "Help bot AI call failed");
            }

            return Results.Ok(new HelpResponse(
                "I can answer questions like \"What wins against " + rules.Moves[0] + "?\", \"Does " + rules.Moves[1 % rules.Count] +
                " beat " + rules.Moves[0] + "?\" or \"What is the best strategy?\". The AI helper is not available right now.", "fallback"));
        });

        return app;
    }

    private static string BuildPrompt(GameRules rules) => $@"You are the help bot of a Rock-Paper-Scissors style web game with {rules.Count} moves.
Answer only questions about this game: its moves, what beats what, the odds and strategy, how the fairness check works.
If the question is about something else, politely say you can only help with this game.
Use ONLY the rules below. Never invent rules and never contradict them.
You do not know the computer's move and nobody can predict it: it is chosen at random and committed with an HMAC before the player picks.
Be short (at most 4 sentences), friendly and plain.

Moves in order: {string.Join(", ", rules.Moves)}
Rules:
{rules.Describe()}

Odds against a fair computer: win {rules.WinChance:P1}, lose {rules.WinChance:P1}, draw {rules.DrawChance:P1} for every move. No strategy beats random play.
How fairness works: the computer shows an HMAC of its move before the player chooses. After the result it reveals the move and the secret key, so the player can recompute the HMAC (the Verify button on the result card does this) and check that the move did not change.";

    private static bool TooManyRequests(string ip)
    {
        var now = DateTime.UtcNow;
        var entry = Hits.AddOrUpdate(ip, _ => (now, 1),
            (_, old) => now - old.windowStart > TimeSpan.FromMinutes(1) ? (now, 1) : (old.windowStart, old.count + 1));
        return entry.count > 20;
    }
}
