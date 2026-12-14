import uuid
import os
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from sqlalchemy.orm import Session
from sqlalchemy import select
from app.core.llm import generate_knowledge_tree
from app.core.database import get_db
from app.core.llm import embed_batch, summarize_text
from app.core.config import settings
from app.models.user import User
from app.models.document import Document, DocumentChunk
from app.schemas.document import DocumentOut, DocumentDetail
from app.auth.dependencies import get_current_user
from app.utils.text_processing import (
    extract_text_from_pdf, extract_text_from_docx, extract_text_from_txt, chunk_text
)

router = APIRouter(prefix="/api/documents", tags=["documents"])


@router.post("/upload", response_model=DocumentOut, status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    project_id: str | None = Form(None), # <-- NAYA: Project ID accept karega
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # 1. Validate file type and size
    filename = file.filename or "unknown"
    ext = filename.split(".")[-1].lower()
    if ext not in ["pdf", "docx", "txt"]:
        raise HTTPException(status_code=400, detail="Only PDF, DOCX, TXT allowed")
    
    file_bytes = await file.read()
    if len(file_bytes) > settings.MAX_UPLOAD_MB * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File too large")

    # 2. Extract text
    try:
        if ext == "pdf":
            text = extract_text_from_pdf(file_bytes)
        elif ext == "docx":
            text = extract_text_from_docx(file_bytes)
        else:
            text = extract_text_from_txt(file_bytes)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to read file: {e}")

    if not text.strip():
        raise HTTPException(status_code=400, detail="No text found in file")

    # 3. Create Document record (with project_id if provided)
    doc = Document(
        user_id=current_user.id,
        filename=filename,
        file_type=ext,
        project_id=project_id if project_id else None # <-- NAYA
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    # 4. Chunk text
    chunks = chunk_text(text, chunk_size=1000, overlap=200)
    
    # 5. Generate embeddings in batches (with rate-limit handling in llm.py)
    try:
        embeddings = await embed_batch(chunks)
    except Exception as e:
        db.delete(doc)
        db.commit()
        raise HTTPException(status_code=502, detail=f"Embedding failed: {e}")

    # 6. Save chunks
    for idx, (chunk_content, emb) in enumerate(zip(chunks, embeddings)):
        chunk = DocumentChunk(
            document_id=doc.id,
            content=chunk_content,
            chunk_index=idx,
            embedding=emb,
        )
        db.add(chunk)
    
    # 7. Generate summary
    try:
        summary = await summarize_text(text)
        doc.summary = summary
    except Exception as e:
        doc.summary = "Summary generation failed."
        
    db.commit()
    db.refresh(doc)

    return DocumentOut.model_validate(doc)


@router.get("", response_model=list[DocumentOut])
def list_documents(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    stmt = select(Document).where(Document.user_id == current_user.id).order_by(Document.created_at.desc())
    return list(db.scalars(stmt))


@router.get("/{document_id}", response_model=DocumentDetail)
def get_document(
    document_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = db.get(Document, document_id)
    if not doc or doc.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Document not found")
        
    chunks_count = len(doc.chunks)
    
    return DocumentDetail(
        id=doc.id,
        filename=doc.filename,
        file_type=doc.file_type,
        summary=doc.summary,
        created_at=doc.created_at,
        chunks_count=chunks_count
    )

@router.get("/{document_id}/tree")
async def get_document_tree(
    document_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = db.get(Document, document_id)
    if not doc or doc.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Document not found")
        
    # Saare chunks ko mila kar poora text banao
    full_text = "\n".join([chunk.content for chunk in doc.chunks])
    
    if not full_text.strip():
        raise HTTPException(status_code=400, detail="No text found in document")

    # AI se tree banwao
    tree = await generate_knowledge_tree(full_text)
    return tree


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(
    document_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = db.get(Document, document_id)
    if not doc or doc.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Document not found")
    db.delete(doc)
    db.commit()