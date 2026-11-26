import time

import requests


RETRYABLE_STATUS_CODES = {429, 500, 502, 503, 504}
RETRY_DELAYS_SECONDS = (1, 2)


class ProviderError(Exception):
    def __init__(self, provider: str, status_code: int | None, reason: str):
        self.provider = provider
        self.status_code = status_code
        self.reason = reason
        super().__init__(reason)


def _post_with_retries(provider: str, url: str, **kwargs) -> requests.Response:
    for attempt in range(len(RETRY_DELAYS_SECONDS) + 1):
        try:
            response = requests.post(url, timeout=20, **kwargs)
        except requests.Timeout as exc:
            if attempt < len(RETRY_DELAYS_SECONDS):
                time.sleep(RETRY_DELAYS_SECONDS[attempt])
                continue
            raise ProviderError(provider, None, "timeout") from exc
        except requests.RequestException as exc:
            raise ProviderError(provider, None, "request failed") from exc

        if response.status_code in RETRYABLE_STATUS_CODES:
            if attempt < len(RETRY_DELAYS_SECONDS):
                time.sleep(RETRY_DELAYS_SECONDS[attempt])
                continue
            raise ProviderError(provider, response.status_code, "HTTP error")
        if not response.ok:
            raise ProviderError(provider, response.status_code, "HTTP error")
        return response

    raise ProviderError(provider, None, "request failed")


def _response_text(response: requests.Response, provider: str) -> str:
    try:
        data = response.json()
        if provider == "gemini":
            return data["candidates"][0]["content"]["parts"][0]["text"].strip()
        return data["choices"][0]["message"]["content"].strip()
    except (IndexError, KeyError, TypeError, ValueError) as exc:
        raise ProviderError(provider, response.status_code, "invalid response") from exc


def call_gemini(prompt: str, api_key: str) -> str:
    response = _post_with_retries(
        "gemini",
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
        params={"key": api_key},
        json={
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"responseMimeType": "application/json", "temperature": 0.2},
        },
    )
    return _response_text(response, "gemini")


def call_groq(prompt: str, api_key: str, model: str) -> str:
    response = _post_with_retries(
        "groq",
        "https://api.groq.com/openai/v1/chat/completions",
        headers={"Authorization": f"Bearer {api_key}"},
        json={
            "model": model,
            "messages": [{"role": "user", "content": prompt}],
            "temperature": 0.2,
            "response_format": {"type": "json_object"},
        },
    )
    return _response_text(response, "groq")
