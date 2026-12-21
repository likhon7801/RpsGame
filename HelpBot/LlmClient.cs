#nullable enable
using System;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace RpsGame.HelpBot;

public sealed class HelpBotOptions
{
    public string? ApiKey { get; set; }
    public string BaseUrl { get; set; } = "https://api.groq.com/openai/v1";
    public string Model { get; set; } = "openai/gpt-oss-120b";
    public int TimeoutSeconds { get; set; } = 15;
}

public sealed class LlmClient
{
    private readonly HttpClient _http;
    private readonly HelpBotOptions _options;
    private readonly ILogger<LlmClient> _log;

    public LlmClient(HttpClient http, IOptions<HelpBotOptions> options, ILogger<LlmClient> log)
    {
        _http = http;
        _options = options.Value;
        _log = log;
    }

    public bool IsConfigured => !string.IsNullOrWhiteSpace(_options.ApiKey);

    public async Task<string?> AskAsync(string systemPrompt, string question, CancellationToken ct)
    {
        if (!IsConfigured) return null;

        var body = JsonSerializer.Serialize(new
        {
            model = _options.Model,
            temperature = 0.2,
            max_tokens = 1000,
            messages = new object[]
            {
                new { role = "system", content = systemPrompt },
                new { role = "user", content = question }
            }
        });

        using var request = new HttpRequestMessage(HttpMethod.Post, _options.BaseUrl.TrimEnd('/') + "/chat/completions")
        {
            Content = new StringContent(body, Encoding.UTF8, "application/json")
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _options.ApiKey);

        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeout.CancelAfter(TimeSpan.FromSeconds(_options.TimeoutSeconds));

        using var response = await _http.SendAsync(request, timeout.Token);
        if (!response.IsSuccessStatusCode)
        {
            var detail = await response.Content.ReadAsStringAsync(timeout.Token);
            _log.LogWarning("Help bot AI request failed: {Status} {Detail}", (int)response.StatusCode, detail.Length > 300 ? detail.Substring(0, 300) : detail);
            return null;
        }

        using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync(timeout.Token));
        var text = doc.RootElement.GetProperty("choices")[0].GetProperty("message").GetProperty("content").GetString();
        return string.IsNullOrWhiteSpace(text) ? null : text.Trim();
    }
}
