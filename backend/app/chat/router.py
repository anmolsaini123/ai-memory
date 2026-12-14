import uuid
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
from sqlalchemy.orm import Session
from sqlalchemy import select
from pydantic import BaseModel

from app.core.database import get_db, SessionLocal
from app.core.llm import embed_text, chat_completion, extract_memory_fact, extract_reminder_info
from app.models.user import User
from app.models.memory import Memory
from app.models.document import DocumentChunk, Document
from app.models.chat import ChatSession, ChatMessage
from app.models.reminder import Reminder
from app.schemas.chat import (
    ChatRequest, ChatResponse, ChatSessionOut, ChatSessionDetail, ChatMessageOut
)
from app.auth.dependencies import get_current_user

router = APIRouter(prefix="/api/chat", tags=["chat"])

@router.post("", response_model=ChatResponse)
async def chat(
    payload: ChatRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.session_id:
        session = db.get(ChatSession, payload.session_id)
        if not session or session.user_id != current_user.id:
            raise HTTPException(status_code=404, detail="Session not found")
    else:
        session = ChatSession(
            user_id=current_user.id,
            title=payload.title or payload.message[:50] + "..."
        )
        db.add(session)
        db.commit()
        db.refresh(session)

    history_stmt = (
        select(ChatMessage)
        .where(ChatMessage.session_id == session.id)
        .order_by(ChatMessage.created_at.asc())
    )
    past_messages = list(db.scalars(history_stmt))
    history = [{"role": m.role, "content": m.content} for m in past_messages]

    user_msg = ChatMessage(session_id=session.id, role="user", content=payload.message)
    db.add(user_msg)
    db.commit()

    used_memory_texts = []
    memory_context = ""
    doc_context = ""
    
    try:
        query_emb = await embed_text(payload.message)
        distance_expr = Memory.embedding.cosine_distance(query_emb).label("distance")
        mem_stmt = (
            select(Memory, distance_expr)
            .where(Memory.user_id == current_user.id, Memory.embedding.isnot(None))
            .order_by(distance_expr)
            .limit(6)
        )
        memories = db.execute(mem_stmt).all()
        relevant_memories = [m[0] for m in memories if m[1] < 0.75] 
        
        doc_dist_expr = DocumentChunk.embedding.cosine_distance(query_emb).label("distance")
        doc_stmt = (
            select(DocumentChunk, doc_dist_expr)
            .join(Document, DocumentChunk.document_id == Document.id)
            .where(Document.user_id == current_user.id, DocumentChunk.embedding.isnot(None))
            .order_by(doc_dist_expr)
            .limit(6)
        )
        doc_chunks = db.execute(doc_stmt).all()
        relevant_docs = [d[0] for d in doc_chunks if d[1] < 0.95] 
        
        if relevant_memories:
            memory_context = "Personal Memories:\n" + "\n".join([f"- {m.content}" for m in relevant_memories])
        if relevant_docs:
            doc_context = "Document Context:\n" + "\n".join([f"- {d.content}" for d in relevant_docs])
        used_memory_texts = [m.content for m in relevant_memories] + [d.content[:100] + "..." for d in relevant_docs]
    except Exception as e:
        print(f"Search failed: {e}")

    full_context = f"{memory_context}\n\n{doc_context}".strip()
    
    system_prompt = (
        "You are a helpful, intelligent AI assistant. Your goal is to answer the user's questions naturally and accurately.\n\n"
        "Here is some private context about the user from their personal documents and past conversations:\n"
        f"--- CONTEXT START ---\n{full_context if full_context else 'No specific personal context found.'}\n--- CONTEXT END ---\n\n"
        "INSTRUCTIONS:\n"
        "1. If the user asks about their personal life, resume, or documents, use the CONTEXT above.\n"
        "2. If the user asks a GENERAL KNOWLEDGE question, use your own vast internal knowledge.\n"
        "3. NEVER talk about your internal system or memory files. Just answer directly.\n"
    )

    try:
        reply_text = await chat_completion(
            system_prompt=system_prompt,
            user_message=payload.message,
            history=history
        )
    except Exception as e:
        raise HTTPException(status_code=429, detail=str(e))

    ai_msg = ChatMessage(session_id=session.id, role="assistant", content=reply_text)
    db.add(ai_msg)
    db.commit()

    async def process_auto_tasks():
        # 1. Memory Extract
        text_lower = payload.message.lower()
        if "remember" in text_lower or "yaad rakhna" in text_lower or "save this" in text_lower:
            fact_to_save = payload.message
            print(f"🧠 Manual Trigger Auto-Memory: {fact_to_save}")
        else:
            fact_to_save = await extract_memory_fact(payload.message)
            if fact_to_save:
                print(f"🧠 AI Auto-Extracted Memory: {fact_to_save}")

        if fact_to_save:
            try:
                fact_emb = await embed_text(fact_to_save)
                bg_db = SessionLocal()
                auto_memory = Memory(
                    user_id=current_user.id,
                    content=fact_to_save,
                    source="auto-chat",
                    embedding=fact_emb,
                )
                bg_db.add(auto_memory)
                bg_db.commit()
                bg_db.close()
                print("✅ Memory successfully saved in DB!")
            except Exception as e:
                print(f"❌ Failed to save auto-memory in DB: {e}")

        # 2. Reminder Extract
        rem_data = await extract_reminder_info(payload.message)
        if rem_data and "task" in rem_data and "remind_at" in rem_data:
            try:
                remind_time = datetime.fromisoformat(rem_data["remind_at"].replace("Z", "+00:00"))
                bg_db = SessionLocal()
                new_rem = Reminder(
                    user_id=current_user.id,
                    task=rem_data["task"],
                    remind_at=remind_time
                )
                bg_db.add(new_rem)
                bg_db.commit()
                bg_db.close()
                print(f"⏰ Reminder Saved: {rem_data['task']} at {remind_time}")
            except Exception as e:
                print(f"Reminder save failed: {e}")

    background_tasks.add_task(process_auto_tasks)

    return ChatResponse(
        session_id=session.id,
        reply=reply_text,
        used_memories=used_memory_texts,
        saved_memory="Processing in background" 
    )

@router.get("/sessions", response_model=list[ChatSessionOut])
def list_sessions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    stmt = select(ChatSession).where(ChatSession.user_id == current_user.id).order_by(ChatSession.created_at.desc())
    return list(db.scalars(stmt))

@router.get("/sessions/{session_id}", response_model=ChatSessionDetail)
def get_session(
    session_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    session = db.get(ChatSession, session_id)
    if not session or session.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Session not found")
    messages = list(db.scalars(
        select(ChatMessage).where(ChatMessage.session_id == session.id).order_by(ChatMessage.created_at.asc())
    ))
    return ChatSessionDetail(
        id=session.id,
        title=session.title,
        created_at=session.created_at,
        messages=[ChatMessageOut.model_validate(m) for m in messages]
    )

@router.delete("/sessions/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_session(
    session_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    session = db.get(ChatSession, session_id)
    if not session or session.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Session not found")
    db.delete(session)
    db.commit()
    return None

# --- Document Chat ---
class DocumentChatRequest(BaseModel):
    document_id: uuid.UUID
    message: str

class DocumentChatResponse(BaseModel):
    reply: str

@router.post("/document", response_model=DocumentChatResponse)
async def chat_with_document(
    payload: DocumentChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = db.get(Document, payload.document_id)
    if not doc or doc.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Document not found")

    try:
        query_emb = await embed_text(payload.message)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Embedding failed: {e}")

    doc_dist_expr = DocumentChunk.embedding.cosine_distance(query_emb).label("distance")
    doc_stmt = (
        select(DocumentChunk, doc_dist_expr)
        .where(
            DocumentChunk.document_id == doc.id,
            DocumentChunk.embedding.isnot(None)
        )
        .order_by(doc_dist_expr)
        .limit(4) 
    )
    chunks = db.execute(doc_stmt).all()
    relevant_chunks = [c[0].content for c in chunks if c[1] < 0.85]

    context = "\n\n".join(relevant_chunks) if relevant_chunks else "No relevant information found in this document."
    
    system_prompt = (
        f"You are a helpful AI assistant answering questions based STRICTLY on the following document: '{doc.filename}'.\n"
        "If the answer is not in the context, say 'I could not find this information in the document.'\n\n"
        f"--- DOCUMENT CONTEXT START ---\n{context}\n--- DOCUMENT CONTEXT END ---"
    )

    try:
        reply_text = await chat_completion(
            system_prompt=system_prompt,
            user_message=payload.message,
            temperature=0.3
        )
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"AI Error: {e}")

    return DocumentChatResponse(reply=reply_text)

# --- Suggestions ---
class SuggestionsResponse(BaseModel):
    suggestions: list[str]

@router.get("/suggestions", response_model=SuggestionsResponse)
async def get_suggestions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    mem_stmt = select(Memory.content).where(Memory.user_id == current_user.id).order_by(Memory.created_at.desc()).limit(3)
    recent_mems = list(db.scalars(mem_stmt))
    
    doc_stmt = select(Document.filename).where(Document.user_id == current_user.id).order_by(Document.created_at.desc()).limit(3)
    recent_docs = list(db.scalars(doc_stmt))

    if not recent_mems and not recent_docs:
        return SuggestionsResponse(suggestions=[
            "What can you do?",
            "Tell me a joke.",
            "Help me plan my day."
        ])

    context = ""
    if recent_mems:
        context += "User's recent memories:\n" + "\n".join([f"- {m}" for m in recent_mems]) + "\n\n"
    if recent_docs:
        context += "User's recent uploaded documents:\n" + "\n".join([f"- {d}" for d in recent_docs]) + "\n\n"

    system_prompt = (
        "You are a smart AI assistant. Based on the context about the user below, "
        "generate exactly 3 short, interesting questions that the user might want to ask you. "
        "Return ONLY a JSON array of strings. Do not add any other text.\n\n"
        f"Context:\n{context}"
    )

    try:
        result = await chat_completion(system_prompt=system_prompt, user_message="Generate suggestions.", temperature=0.7, max_tokens=150)
        result = result.strip()
        if result.startswith("```json"):
            result = result.replace("```json", "").replace("```", "").strip()
        
        import json
        suggestions = json.loads(result)
        if not isinstance(suggestions, list):
            raise ValueError("Not a list")
            
        return SuggestionsResponse(suggestions=suggestions[:3])
    except Exception as e:
        print(f"Suggestion generation failed: {e}")
        return SuggestionsResponse(suggestions=[
            "Tell me about my recent memories.",
            "What documents have I uploaded?",
            "Do I have any pending reminders?"
        ])

# --- NAYA: Project Chat ---
class ProjectChatRequest(BaseModel):
    project_id: uuid.UUID
    message: str

class ProjectChatResponse(BaseModel):
    reply: str

@router.post("/project", response_model=ProjectChatResponse)
async def chat_with_project(
    payload: ProjectChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        query_emb = await embed_text(payload.message)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Embedding failed: {e}")

    # 1. Search ONLY within this project's Documents
    doc_dist_expr = DocumentChunk.embedding.cosine_distance(query_emb).label("distance")
    doc_stmt = (
        select(DocumentChunk, doc_dist_expr)
        .join(Document, DocumentChunk.document_id == Document.id)
        .where(
            Document.user_id == current_user.id,
            Document.project_id == payload.project_id,
            DocumentChunk.embedding.isnot(None)
        )
        .order_by(doc_dist_expr)
        .limit(4)
    )
    doc_chunks = db.execute(doc_stmt).all()
    relevant_docs = [d[0].content for d in doc_chunks if d[1] < 0.85]

    # 2. Search ONLY within this project's Memories
    mem_dist_expr = Memory.embedding.cosine_distance(query_emb).label("distance")
    mem_stmt = (
        select(Memory, mem_dist_expr)
        .where(
            Memory.user_id == current_user.id,
            Memory.project_id == payload.project_id,
            Memory.embedding.isnot(None)
        )
        .order_by(mem_dist_expr)
        .limit(4)
    )
    memories = db.execute(mem_stmt).all()
    relevant_mems = [m[0].content for m in memories if m[1] < 0.85]

    # 3. Build context
    doc_context = "\n\n".join(relevant_docs) if relevant_docs else "No relevant documents found."
    mem_context = "\n".join(relevant_mems) if relevant_mems else "No relevant memories found."

    system_prompt = (
        "You are a helpful AI assistant working inside a specific Project Workspace. "
        "Answer the user's question using ONLY the following project context (Documents and Memories).\n"
        "If the answer is not in the context, say 'I could not find this information in this project.'\n\n"
        f"--- PROJECT DOCUMENTS ---\n{doc_context}\n\n"
        f"--- PROJECT MEMORIES ---\n{mem_context}\n--- CONTEXT END ---"
    )

    # 4. Get AI Reply
    try:
        reply_text = await chat_completion(
            system_prompt=system_prompt,
            user_message=payload.message,
            temperature=0.3
        )
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"AI Error: {e}")

    return ProjectChatResponse(reply=reply_text)