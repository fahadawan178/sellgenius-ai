"""AI Content Studio generation.

OpenAI is optional: when OPENAI_API_KEY is set we call the chat completions
API with httpx and validate the structured JSON; any failure falls back to
the local generator. The local generator only uses supplied facts — it never
invents certifications, warranties, materials or medical claims.
"""
import json
import re
import time
from collections import defaultdict, deque

import httpx

from app.core.config import settings

_rate = defaultdict(deque)
RATE_LIMIT = 60
RATE_WINDOW = 3600


def check_rate_limit(user_id: int) -> bool:
    now = time.time()
    q = _rate[user_id]
    while q and q[0] < now - RATE_WINDOW:
        q.popleft()
    if len(q) >= RATE_LIMIT:
        return False
    q.append(now)
    return True


TONE_OPENERS = {
    "professional": {"en": "Built for dependable everyday performance",
                     "ur": "روزمرہ استعمال کے لیے قابلِ اعتماد معیار",
                     "ru": "Rozmarra istemal ke liye qabil-e-aitmaad quality"},
    "playful": {"en": "Say hello to your new favourite",
                "ur": "اپنے نئے پسندیدہ ساتھی سے ملیں",
                "ru": "Apne naye pasandeeda saathi se milen"},
    "luxe": {"en": "An understated statement of refined taste",
             "ur": "نفیس ذوق کی خوبصورت پہچان",
             "ru": "Nafees zauq ki khoobsurat pehchan"},
    "friendly": {"en": "Made to make your day a little easier",
                 "ur": "آپ کا دن آسان بنانے کے لیے تیار",
                 "ru": "Aap ka din aasan banane ke liye tayyar"},
}


def _lang_key(language: str) -> str:
    l = (language or "English").strip().lower()
    if l == "urdu":
        return "ur"
    if l in ("roman urdu", "romanurdu"):
        return "ru"
    return "en"


def local_generate(inp: dict) -> dict:
    name = (inp.get("name") or "Product").strip()
    category = (inp.get("category") or "").strip()
    features = [f.strip() for f in (inp.get("features") or []) if f and f.strip()]
    materials = (inp.get("materials") or "").strip()
    audience = (inp.get("audience") or "").strip()
    keywords = [k.strip() for k in (inp.get("keywords") or []) if k and k.strip()]
    tone = inp.get("tone") if inp.get("tone") in TONE_OPENERS else "professional"
    lang = _lang_key(inp.get("language", "English"))
    opener = TONE_OPENERS[tone][lang]

    feat_text = ", ".join(features[:3])
    if lang == "ur":
        title = name + (f" — {features[0]}" if features else "")
        short = f"{opener}۔ {name}" + (f" جس میں {feat_text} شامل ہے۔" if feat_text else "۔")
        parts = [f"{name} {opener} کے ساتھ پیش کیا جاتا ہے۔"]
        if category:
            parts.append(f"یہ {category} کی کیٹیگری میں ایک عملی انتخاب ہے۔")
        if features:
            parts.append("خاص خصوصیات: " + "، ".join(features) + "۔")
        if materials:
            parts.append(f"مواد: {materials}۔")
        if audience:
            parts.append(f"خاص طور پر {audience} کے لیے موزوں۔")
        parts.append("آرڈر سے پہلے پروڈکٹ کی تفصیلات ضرور دیکھیں تاکہ آپ اپنی ضرورت کے مطابق انتخاب کر سکیں۔")
        bullets = features[:] or [f"{name} — روزمرہ استعمال کے لیے موزوں"]
        if materials:
            bullets.append(f"مواد: {materials}")
    elif lang == "ru":
        title = name + (f" — {features[0]}" if features else "")
        short = f"{opener}. {name}" + (f" jismein {feat_text} shamil hai." if feat_text else ".")
        parts = [f"{name} — {opener.lower()} ke saath pesh kiya jata hai."]
        if category:
            parts.append(f"Yeh {category} category mein ek amli intekhab hai.")
        if features:
            parts.append("Khaas khususiyaat: " + ", ".join(features) + ".")
        if materials:
            parts.append(f"Material: {materials}.")
        if audience:
            parts.append(f"Khaas taur par {audience} ke liye mozoon.")
        parts.append("Order se pehle product ki tafseelat zaroor dekhen taake aap apni zaroorat ke mutabiq intekhab kar saken.")
        bullets = features[:] or [f"{name} — rozmarra istemal ke liye mozoon"]
        if materials:
            bullets.append(f"Material: {materials}")
    else:
        title = name + (f" — {features[0]}" if features else "")
        if len(title) > 90:
            title = title[:87].rstrip() + "..."
        short = f"{opener}. The {name}" + (f" with {feat_text}." if feat_text else ".")
        parts = [f"Meet the {name}. {opener}, it is designed to fit naturally into your routine"
                 + (f" — a practical pick in {category}" if category else "") + "."]
        if features:
            parts.append("What stands out: " + "; ".join(features) + ".")
        if materials:
            parts.append(f"Materials: {materials}.")
        if audience:
            parts.append(f"Made with {audience} in mind.")
        parts.append("Check the specifications before ordering so you can choose the option "
                     "that matches your needs. If you have a question, message the shop — "
                     "we are happy to help you decide.")
        bullets = features[:] or [f"{name} designed for everyday use"]
        if materials:
            bullets.append(f"Materials: {materials}")
        if audience:
            bullets.append(f"Ideal for {audience}")

    tags = []
    for t in keywords + ([category] if category else []) + re.findall(r"[A-Za-z]{3,}", name):
        t = t.strip().lower()
        if t and t not in tags:
            tags.append(t)
    seo_title = (title if len(title) <= 60 else title[:57].rstrip() + "...")
    seo_desc = short if len(short) <= 155 else short[:152].rstrip() + "..."
    return {"title": title, "short_description": short,
            "description": "\n\n".join(parts), "bullets": bullets[:8],
            "seo_title": seo_title, "seo_description": seo_desc, "tags": tags[:10]}


REQUIRED_KEYS = ("title", "short_description", "description", "bullets",
                 "seo_title", "seo_description", "tags")


def _validate_output(data) -> dict:
    if not isinstance(data, dict):
        raise ValueError("AI output is not an object")
    out = {}
    for k in REQUIRED_KEYS:
        v = data.get(k)
        if k in ("bullets", "tags"):
            if not isinstance(v, list) or not all(isinstance(x, str) for x in v):
                raise ValueError(f"AI output field {k} invalid")
            out[k] = v[:10]
        else:
            if not isinstance(v, str) or not v.strip():
                raise ValueError(f"AI output field {k} invalid")
            out[k] = v.strip()
    return out


def openai_generate(inp: dict) -> dict:
    prompt = (
        "You write e-commerce product copy. Use ONLY the facts supplied; never invent "
        "certifications, warranties, materials, ingredients or health claims. "
        f"Language: {inp.get('language', 'English')}. Tone: {inp.get('tone', 'professional')}. "
        "Return strict JSON with keys: title, short_description, description, "
        "bullets (array of strings), seo_title, seo_description, tags (array of strings).\n"
        f"Product facts: {json.dumps(inp, ensure_ascii=False)}"
    )
    resp = httpx.post(
        "https://api.openai.com/v1/chat/completions",
        headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY}"},
        json={"model": settings.OPENAI_MODEL,
              "messages": [{"role": "user", "content": prompt}],
              "response_format": {"type": "json_object"},
              "temperature": 0.7},
        timeout=30,
    )
    resp.raise_for_status()
    content = resp.json()["choices"][0]["message"]["content"]
    return _validate_output(json.loads(content))


def generate(inp: dict):
    """Returns (output, mode). Falls back to local on any OpenAI error."""
    if settings.OPENAI_API_KEY:
        try:
            return openai_generate(inp), "openai"
        except Exception:
            pass
    return local_generate(inp), "local"


def openai_ask(question: str, context: dict) -> str:
    resp = httpx.post(
        "https://api.openai.com/v1/chat/completions",
        headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY}"},
        json={"model": settings.OPENAI_MODEL,
              "messages": [
                  {"role": "system", "content":
                   "You are a shop analytics assistant. Answer only from the JSON data "
                   "provided; if the data does not cover it, say so. Be concise and practical."},
                  {"role": "user", "content":
                   f"Data: {json.dumps(context, ensure_ascii=False)}\nQuestion: {question}"}],
              "temperature": 0.3},
        timeout=30,
    )
    resp.raise_for_status()
    return resp.json()["choices"][0]["message"]["content"].strip()
