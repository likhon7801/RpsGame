#nullable enable
using System;
using System.Collections.Generic;
using System.Linq;

namespace RpsGame.HelpBot;

public sealed class GameRules
{
    public const bool BeatsPrevious = true;

    public IReadOnlyList<string> Moves { get; }

    public GameRules(IEnumerable<string> moves)
    {
        Moves = moves.Select(m => m.Trim()).Where(m => m.Length > 0).ToList();
    }

    public int Count => Moves.Count;

    public bool IsValid => Count >= 3 && Count % 2 == 1 && Moves.Distinct(StringComparer.OrdinalIgnoreCase).Count() == Count;

    public int Compare(int a, int b)
    {
        if (a == b) return 0;
        var half = Count / 2;
        var d = BeatsPrevious ? ((a - b) % Count + Count) % Count : ((b - a) % Count + Count) % Count;
        return d <= half ? 1 : -1;
    }

    public IEnumerable<string> Beaten(int index) =>
        Enumerable.Range(0, Count).Where(j => Compare(index, j) == 1).Select(j => Moves[j]);

    public IEnumerable<string> BeatenBy(int index) =>
        Enumerable.Range(0, Count).Where(j => Compare(index, j) == -1).Select(j => Moves[j]);

    public int IndexOf(string name) =>
        Moves.ToList().FindIndex(m => string.Equals(m, name, StringComparison.OrdinalIgnoreCase));

    public string Describe()
    {
        var lines = new List<string>();
        for (var i = 0; i < Count; i++)
        {
            lines.Add($"- {Moves[i]} beats: {string.Join(", ", Beaten(i))}. {Moves[i]} loses to: {string.Join(", ", BeatenBy(i))}.");
        }
        return string.Join("\n", lines);
    }

    public double WinChance => (Count - 1) / (2.0 * Count);
    public double DrawChance => 1.0 / Count;
}
