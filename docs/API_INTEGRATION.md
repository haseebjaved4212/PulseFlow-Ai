# AI & API Integration Guide

PulseFlow AI separates network transport (`src/services/apiClient.js`) from AI prompt orchestration (`src/services/aiService.js`) so the frontend can run offline during demos or connect to a live LLM endpoint with zero component changes.

## 1. Operating Modes

Configured via `.env` (see `.env.example`):

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_AI_MODE` | `demo` | Set to `live` to call an external OpenAI-compatible API, or `demo` for the built-in local generator. |
| `VITE_AI_API_URL` | `https://api.openai.com/v1/chat/completions` | Target Chat Completions endpoint (or your backend proxy URL). |
| `VITE_AI_API_KEY` | *(empty)* | Bearer token used when `VITE_AI_MODE=live`. |
| `VITE_AI_MODEL` | `gpt-4o-mini` | Model identifier sent in the request payload. |
| `VITE_API_BASE_URL` | *(empty)* | Optional REST API base URL for remote post persistence. |

## 2. AI Service Contract (`generateSocialCopy`)

### Input Parameters

```js
{
  topic: "Launching our automated weekly calendar",
  platform: "linkedin", // "linkedin" | "x" | "instagram" | "facebook"
  tone: "Professional",
  audience: "SaaS marketing teams",
  includeHashtags: true,
  includeCta: true
}
```

### Normalized Return Value

```js
[
  {
    id: "var-1733410000000-1",
    label: "Story & Value",
    text: "..."
  }
]
```

## 3. REST Client Reliability (`apiClient.js`)

- **Timeout Protection**: Wraps `fetch()` with `AbortController` (15-second default timeout) to prevent hanging UI spinners.
- **Error Normalization**: Parses JSON error payloads (`data.error.message`) and surfaces readable feedback to the UI instead of raw network failures.
- **Content-Type Handling**: Automatically parses JSON responses while safely falling back to plain text.

## 4. Production Security Recommendation

Client-side Vite environment variables prefixed with `VITE_` are bundled into browser JavaScript. For production deployments:
1. Point `VITE_AI_API_URL` to a lightweight backend proxy (e.g., Node/Express, Cloudflare Workers, or Next.js Route Handler).
2. Store the provider API key on the server and leave `VITE_AI_API_KEY` blank in the frontend `.env`.
3. Add rate limiting and user authentication on the proxy endpoint.
