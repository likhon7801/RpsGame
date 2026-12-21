#nullable enable
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;

namespace RpsGame.HelpBot;

public static class RuleBasedAnswerer
{
    public static string? TryAnswer(string question, GameRules rules)
    {
        var q = question.Trim();
        var lower = q.ToLowerInvariant();
        var mentioned = FindMoves(lower, rules);

        if (Regex.IsMatch(lower, @"\b(fair|fairness|cheat|cheats|cheating|hmac|verify)\b"))
        {
            return "Before you pick, the computer shows an HMAC of its move. After the round it reveals the move and the secret key. " +
                   "Press Verify fairness (or recompute the HMAC yourself) to check that the move was not changed.";
        }

        if (mentioned.Count == 2 && Regex.IsMatch(lower, @"\b(lose|loses) to\b"))
        {
            var (a, b) = (mentioned[0], mentioned[1]);
            var (x, y) = (rules.Moves[a], rules.Moves[b]);
            return rules.Compare(a, b) == -1 ? $"Yes. {x} loses to {y}." : $"No. {x} beats {y}.";
        }

        if (mentioned.Count == 2 && Regex.IsMatch(lower, @"\b(beat|beats|defeat|defeats|win|wins|stronger|win against)\b"))
        {
            var (a, b) = (mentioned[0], mentioned[1]);
            var r = rules.Compare(a, b);
            var (x, y) = (rules.Moves[a], rules.Moves[b]);
            return r switch
            {
                1 => $"Yes. {x} beats {y}.",
                -1 => $"No. {y} beats {x}, so {x} loses to {y}.",
                _ => $"No. {x} and {y} are the same move, so it is a draw."
            };
        }

        // true when the named move is the subject, e.g. "what can Rock beat"
        var moveAttacks = mentioned.Count == 1 && Regex.IsMatch(lower,
            @"\b(does|do|can|will)\s+" + Regex.Escape(rules.Moves[mentioned[0]].ToLowerInvariant()) + @"\s+(beat|defeat|win)");

        if (mentioned.Count == 1 && Regex.IsMatch(lower, @"\b(wins? against|beats?|defeats?|counter|best against|good against)\b") && !moveAttacks)
        {
            var i = mentioned[0];
            var winners = rules.BeatenBy(i).ToList();
            return $"These moves win against {rules.Moves[i]}: {string.Join(", ", winners)}.";
        }

        if (mentioned.Count == 1 && Regex.IsMatch(lower, @"\b(beat|beats|defeat|defeats|win)\b"))
        {
            var i = mentioned[0];
            return $"{rules.Moves[i]} beats: {string.Join(", ", rules.Beaten(i))}. It loses to: {string.Join(", ", rules.BeatenBy(i))}.";
        }

        if (mentioned.Count == 1 && Regex.IsMatch(lower, @"\b(lose|loses|lost|weak)\b"))
        {
            var i = mentioned[0];
            return $"{rules.Moves[i]} loses to: {string.Join(", ", rules.BeatenBy(i))}.";
        }

        if (Regex.IsMatch(lower, @"\b(strategy|strategies|tactic|tips?|best move|how to win|always win)\b"))
        {
            return Strategy(rules);
        }

        if (Regex.IsMatch(lower, @"\b(rules?|how does|how do|how to play|explain)\b"))
        {
            return "Pick a move. The computer has already chosen its move in secret. " +
                   "Each move beats the " + (rules.Count / 2) + " moves before it in the settings list and loses to the " + (rules.Count / 2) + " moves after it:\n" +
                   rules.Describe();
        }

        return null;
    }

    public static string Strategy(GameRules rules) =>
        $"There is no winning strategy against a fair computer. Its move is chosen at random and committed with an HMAC before you pick, so it cannot react to you. " +
        $"With {rules.Count} moves, every one of your moves has the same odds: {rules.WinChance:P1} to win, {rules.WinChance:P1} to lose and {rules.DrawChance:P1} to draw. " +
        "The best you can do is pick randomly, because any pattern you follow can only help an opponent who is trying to predict you.";

    private static List<int> FindMoves(string lowerQuestion, GameRules rules)
    {
        var found = new List<(int pos, int index)>();
        var taken = new bool[lowerQuestion.Length];
        foreach (var i in Enumerable.Range(0, rules.Count).OrderByDescending(i => rules.Moves[i].Length))
        {
            var name = rules.Moves[i].ToLowerInvariant();
            var m = Regex.Match(lowerQuestion, @"(?<![\p{L}\p{N}])" + Regex.Escape(name) + @"(?![\p{L}\p{N}])");
            if (!m.Success) continue;
            if (Enumerable.Range(m.Index, m.Length).Any(p => taken[p])) continue;
            for (var p = m.Index; p < m.Index + m.Length; p++) taken[p] = true;
            found.Add((m.Index, i));
        }
        return found.OrderBy(f => f.pos).Select(f => f.index).ToList();
    }
}
