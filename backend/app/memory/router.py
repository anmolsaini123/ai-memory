import uuid
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import select

from app.core.database import get_db
from app.core.llm import embed_text, extract_memory_tags
from app.models.memory import Memory
from app.models.user import User
from app.schemas.memory import (
    MemoryCreate, MemoryOut, MemorySearchResponse, MemorySearchResult,
)
from app.auth.dependencies import get_current_user


router = APIRouter(prefix="/api/memories", tags=["memories"])


@router.post("", response_model=MemoryOut, status_code=status.HTTP_201_CREATED)
async def create_memory(
    payload: MemoryCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Save a memory and compute its embedding. Auto-generate tags if not provided."""
    try:
        embedding = await embed_text(payload.content)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Embedding failed: {e}")

    # Auto-generate tags if not provided
    final_tags = payload.tags
    if not final_tags:
        final_tags = await extract_memory_tags(payload.content)

    memory = Memory(
        user_id=current_user.id,
        content=payload.content,
        tags=final_tags,
        source=payload.source,
        embedding=embedding,
    )
    db.add(memory)
    db.commit()
    db.refresh(memory)
    return MemoryOut.model_validate(memory)


@router.get("", response_model=list[MemoryOut])
def list_memories(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    tag: str | None = Query(None, description="Filter by a specific tag"),
):
    """List user's memories, newest first. Can filter by tag."""
    stmt = select(Memory).where(Memory.user_id == current_user.id)
    
    # Tag filter logic
    if tag:
        stmt = stmt.where(Memory.tags.any(tag))

    stmt = stmt.order_by(Memory.created_at.desc()).limit(limit).offset(offset)
    return [MemoryOut.model_validate(m) for m in db.scalars(stmt)]


@router.delete("/{memory_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_memory(
    memory_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    memory = db.get(Memory, memory_id)
    if not memory or memory.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Memory not found")
    db.delete(memory)
    db.commit()


@router.get("/search", response_model=MemorySearchResponse)
async def search_memories(
    q: str = Query(..., min_length=1, max_length=1000),
    top_k: int = Query(5, ge=1, le=20),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Semantic search using pgvector cosine distance."""
    try:
        query_embedding = await embed_text(q)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Embedding failed: {e}")

    distance_expr = Memory.embedding.cosine_distance(query_embedding).label("distance")

    stmt = (
        select(Memory, distance_expr)
        .where(
            Memory.user_id == current_user.id,
            Memory.embedding.isnot(None),
        )
        .order_by(distance_expr)
        .limit(top_k)
    )

    rows = db.execute(stmt).all()

    results = []
    for memory, distance in rows:
        results.append(
            MemorySearchResult(
                id=memory.id,
                content=memory.content,
                tags=memory.tags,
                source=memory.source,
                created_at=memory.created_at,
                distance=float(distance),
            )
        )

    return MemorySearchResponse(query=q, results=results)