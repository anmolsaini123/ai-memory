import uuid
from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict


class ChatRequest(BaseModel):
    session_id: uuid.UUID | None = None   # None = naya session banega
    message: str = Field(min_length=1, max_length=4000)
    title: str | None = Field(default=None, max_length=200)


class ChatMessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    role: str
    content: str
    created_at: datetime


class ChatSessionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    created_at: datetime


class ChatSessionDetail(ChatSessionOut):
    messages: list[ChatMessageOut]


class ChatResponse(BaseModel):
    session_id: uuid.UUID
    reply: str
    used_memories: list[str]   # context mein gayi memories dikhane ke liye
    saved_memory: str | None = None