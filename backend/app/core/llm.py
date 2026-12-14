import asyncio
import json
from datetime import datetime, timezone
from typing import Sequence

from openai import AsyncOpenAI
from google import genai
from google.genai import types

from app.core.config import settings

_chat_client: AsyncOpenAI | None = None

def get_chat_client() -> AsyncOpenAI:
    global _chat_client
    if _chat_client is None:
        if not settings.GEMINI_API_KEY:
            raise RuntimeError("GEMINI_API_KEY is not set. Add it to backend/.env")
        _chat_client = AsyncOpenAI(
            api_key=settings.GEMINI_API_KEY,
            base_url="https://generativelanguage.googleapis.com/v1beta/openai/",
        )
    return _chat_client

_embed_client: genai.Client | None = None

def get_embed_client() -> genai.Client:
    global _embed_client
    if _embed_client is None:
        if not settings.GEMINI_API_KEY:
            raise RuntimeError("GEMINI_API_KEY is not set. Add it to backend/.env")
        _embed_client = genai.Client(api_key=settings.GEMINI_API_KEY)
    return _embed_client

async def embed_text(text: str) -> list[float]:
    if not text or not text.strip():
        raise ValueError("Cannot embed empty text")
    client = get_embed_client()
    def _call():
        result = client.models.embed_content(
            model=settings.EMBEDDING_MODEL,
            contents=text.strip(),
            config=types.EmbedContentConfig(output_dimensionality=settings.EMBEDDING_DIM),
        )
        return result.embeddings[0].values
    return await asyncio.to_thread(_call)

async def embed_batch(texts: Sequence[str], batch_size: int = 32) -> list[list[float]]:
    if not texts:
        return []
    client = get_embed_client()
    all_embeddings: list[list[float]] = []
    def _call_batch(chunk: list[str]):
        result = client.models.embed_content(
            model=settings.EMBEDDING_MODEL,
            contents=chunk,
            config=types.EmbedContentConfig(output_dimensionality=settings.EMBEDDING_DIM),
        )
        return [e.values for e in result.embeddings]
    for i in range(0, len(texts), batch_size):
        chunk = [t.strip() for t in texts[i:i + batch_size] if t and t.strip()]
        if not chunk:
            continue
        embeddings = await asyncio.to_thread(_call_batch, chunk)
        all_embeddings.extend(embeddings)
        if i + batch_size < len(texts):
            await asyncio.sleep(1.0)
    return all_embeddings

async def chat_completion(
    system_prompt: str,
    user_message: str,
    history: list[dict] | None = None,
    temperature: float = 0.4,
    max_tokens: int = 2048,
) -> str:
    client = get_chat_client()
    messages: list[dict] = [{"role": "system", "content": system_prompt}]
    if history:
        messages.extend(history)
    messages.append({"role": "user", "content": user_message})
    try:
        resp = await client.chat.completions.create(
            model=settings.CHAT_MODEL,
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens,
        )
        return resp.choices[0].message.content or ""
    except Exception as e:
        print(f"❌ GEMINI API ERROR: {str(e)}")
        if "429" in str(e) or "RESOURCE_EXHAUSTED" in str(e):
            raise RuntimeError("Gemini free tier limit reached. Please wait 1 minute and try again.")
        raise RuntimeError(f"AI failed to respond: {str(e)}")

async def summarize_text(text: str, max_words: int = 400) -> str:
    if not text or not text.strip():
        return ""
    system = (
        "You are an expert summarizer. Your task is to provide a comprehensive, detailed, and well-structured summary "
        "of the provided text. Include all key points, important details, and main arguments. Use bullet points if necessary. "
        "Do not be overly brief."
    )
    user = f"Provide a detailed summary in around {max_words} words:\n\n{text.strip()[:30000]}"
    return await chat_completion(system, user, temperature=0.3, max_tokens=1500)

async def extract_memory_fact(text: str) -> str | None:
    system = (
        "You are a memory extractor. Analyze the user's message. "
        "If the user shares a personal fact, preference, or important information about themselves, "
        "extract that fact as a short, standalone sentence. "
        "If there is no personal fact, reply with exactly the word 'NONE'."
    )
    try:
        result = await chat_completion(system_prompt=system, user_message=text, temperature=0.1, max_tokens=50)
        result = result.strip()
        if result.upper() == "NONE" or len(result) < 5:
            return None
        return result
    except Exception as e:
        print(f"Memory extraction failed: {e}")
        return None

async def extract_reminder_info(text: str) -> dict | None:
    current_time = datetime.now(timezone.utc).isoformat()
    system = (
        "You are a reminder extractor. Analyze the user's message. "
        "If the user asks to set a reminder, return a JSON object with two keys: "
        "'task' (what to remind) and 'remind_at' (ISO 8601 datetime string in UTC). "
        "If no reminder is requested, return exactly 'NONE'. "
        f"Current UTC time is {current_time}. Calculate the target time based on this."
    )
    try:
        result = await chat_completion(system_prompt=system, user_message=text, temperature=0.1, max_tokens=100)
        result = result.strip()
        if result.upper() == "NONE":
            return None
        if result.startswith("```json"):
            result = result.replace("```json", "").replace("```", "").strip()
        data = json.loads(result)
        return data
    except Exception as e:
        print(f"Reminder extract failed: {e}")
        return None

# NAYA FUNCTION: Auto-Tagging ke liye
async def extract_memory_tags(text: str) -> list[str]:
    system = (
        "You are an auto-tagger. Analyze the memory text and extract up to 3 highly relevant tags (single words or short phrases). "
        "Return ONLY a JSON array of strings, like this: [\"coding\", \"preference\", \"personal\"]. "
        "If no clear tags, return []."
    )
    try:
        result = await chat_completion(system_prompt=system, user_message=text, temperature=0.1, max_tokens=50)
        result = result.strip()
        if result.startswith("```json"):
            result = result.replace("```json", "").replace("```", "").strip()
        tags = json.loads(result)
        return tags if isinstance(tags, list) else []
    except Exception as e:
        print(f"Tag extraction failed: {e}")
        return []

async def generate_knowledge_tree(text: str) -> dict:
    system = (
        "You are a data structuring AI. Read the provided text and extract the main topics and their sub-topics. "
        "Return ONLY a valid JSON object representing a hierarchical tree. "
        "The root node should be 'Main Topic'. Each node must have a 'name' and a 'children' array. "
        "Format: {\"name\": \"Document Title\", \"children\": [{\"name\": \"Topic 1\", \"children\": [{\"name\": \"Sub-topic 1.1\", \"children\": []}]}]}. "
        "Do not include any markdown, just the JSON."
    )
    
    # Limit text to 15000 chars to avoid token limits
    try:
        result = await chat_completion(
            system_prompt=system, 
            user_message=text[:15000], 
            temperature=0.1, 
            max_tokens=2000
        )
        result = result.strip()
        if result.startswith("```json"):
            result = result.replace("```json", "").replace("```", "").strip()
        
        import json
        tree_data = json.loads(result)
        return tree_data
    except Exception as e:
        print(f"Tree generation failed: {e}")
        return {"name": "Error", "children": []}    