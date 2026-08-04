import uuid
import logging
from datetime import datetime, date
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from app.database import get_db
from app.models.complaint import Complaint
from app.models.schemas import (
    ComplaintCreate, ComplaintUpdate, ComplaintResponse,
    ComplaintListResponse, StatusUpdate
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1/complaints", tags=["Complaints"])


def generate_complaint_number() -> str:
    """Generate CC-YYYY-XXXXX format complaint number."""
    year = datetime.utcnow().year
    unique = str(uuid.uuid4().int)[:5].zfill(5)
    return f"CC-{year}-{unique}"


@router.post("", response_model=ComplaintResponse, status_code=201)
async def create_complaint(
    payload: ComplaintCreate,
    db: AsyncSession = Depends(get_db)
):
    """Create and save a new complaint record."""
    complaint = Complaint(
        id=uuid.uuid4(),
        complaint_number=generate_complaint_number(),
        **payload.model_dump(exclude_none=False),
    )
    db.add(complaint)
    await db.flush()
    await db.commit()
    await db.refresh(complaint)
    return complaint


@router.get("", response_model=ComplaintListResponse)
async def list_complaints(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    status: Optional[str] = Query(None),
    severity: Optional[str] = Query(None),
    priority: Optional[str] = Query(None),
    complaint_type: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    date_from: Optional[date] = Query(None),
    date_to: Optional[date] = Query(None),
    db: AsyncSession = Depends(get_db)
):
    """List complaints with filters, search, and pagination."""
    query = select(Complaint)
    count_query = select(func.count(Complaint.id))

    if status:
        query = query.where(Complaint.status == status)
        count_query = count_query.where(Complaint.status == status)
    if severity:
        query = query.where(Complaint.initial_severity == severity)
        count_query = count_query.where(Complaint.initial_severity == severity)
    if priority:
        query = query.where(Complaint.priority == priority)
        count_query = count_query.where(Complaint.priority == priority)
    if complaint_type:
        query = query.where(Complaint.complaint_type == complaint_type)
        count_query = count_query.where(Complaint.complaint_type == complaint_type)
    if search:
        search_filter = or_(
            Complaint.customer_name.ilike(f"%{search}%"),
            Complaint.product_name.ilike(f"%{search}%"),
            Complaint.batch_lot_number.ilike(f"%{search}%"),
            Complaint.complaint_number.ilike(f"%{search}%"),
            Complaint.customer_company.ilike(f"%{search}%"),
        )
        query = query.where(search_filter)
        count_query = count_query.where(search_filter)
    if date_from:
        query = query.where(Complaint.created_at >= date_from)
        count_query = count_query.where(Complaint.created_at >= date_from)
    if date_to:
        query = query.where(Complaint.created_at <= date_to)
        count_query = count_query.where(Complaint.created_at <= date_to)

    # Count total
    total_result = await db.execute(count_query)
    total = total_result.scalar() or 0

    # Paginate
    query = query.order_by(Complaint.created_at.desc())
    query = query.offset((page - 1) * page_size).limit(page_size)

    result = await db.execute(query)
    complaints = result.scalars().all()

    return ComplaintListResponse(
        total=total,
        page=page,
        page_size=page_size,
        complaints=list(complaints),
    )


@router.get("/stats")
async def get_stats(db: AsyncSession = Depends(get_db)):
    """Get dashboard statistics."""
    total = await db.execute(select(func.count(Complaint.id)))
    pending = await db.execute(select(func.count(Complaint.id)).where(Complaint.status == "Pending Triage"))
    under_review = await db.execute(select(func.count(Complaint.id)).where(Complaint.status == "Under Review"))
    critical = await db.execute(select(func.count(Complaint.id)).where(Complaint.initial_severity == "Critical"))
    closed = await db.execute(select(func.count(Complaint.id)).where(Complaint.status == "Closed"))
    far_required = await db.execute(select(func.count(Complaint.id)).where(Complaint.far_required == True))

    return {
        "total": total.scalar() or 0,
        "pending_triage": pending.scalar() or 0,
        "under_review": under_review.scalar() or 0,
        "critical": critical.scalar() or 0,
        "closed": closed.scalar() or 0,
        "far_required": far_required.scalar() or 0,
    }


@router.get("/{complaint_id}", response_model=ComplaintResponse)
async def get_complaint(
    complaint_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Get a specific complaint by ID."""
    result = await db.execute(
        select(Complaint).where(Complaint.id == complaint_id)
    )
    complaint = result.scalar_one_or_none()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")
    return complaint


@router.patch("/{complaint_id}", response_model=ComplaintResponse)
async def update_complaint(
    complaint_id: str,
    payload: ComplaintUpdate,
    db: AsyncSession = Depends(get_db)
):
    """Update complaint fields."""
    result = await db.execute(
        select(Complaint).where(Complaint.id == complaint_id)
    )
    complaint = result.scalar_one_or_none()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    update_data = payload.model_dump(exclude_none=True)
    for field, value in update_data.items():
        setattr(complaint, field, value)

    complaint.updated_at = datetime.utcnow()

    if payload.status == "Closed" and not complaint.closed_at:
        complaint.closed_at = datetime.utcnow()

    await db.flush()
    await db.commit()
    await db.refresh(complaint)
    return complaint


@router.patch("/{complaint_id}/status", response_model=ComplaintResponse)
async def update_complaint_status(
    complaint_id: str,
    payload: StatusUpdate,
    db: AsyncSession = Depends(get_db)
):
    """Update only the status of a complaint."""
    result = await db.execute(
        select(Complaint).where(Complaint.id == complaint_id)
    )
    complaint = result.scalar_one_or_none()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    complaint.status = payload.status
    complaint.updated_at = datetime.utcnow()

    if payload.status == "Closed" and not complaint.closed_at:
        complaint.closed_at = datetime.utcnow()

    await db.flush()
    await db.commit()
    await db.refresh(complaint)
    return complaint


@router.delete("/{complaint_id}", status_code=204)
async def delete_complaint(
    complaint_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Delete a complaint record."""
    result = await db.execute(
        select(Complaint).where(Complaint.id == complaint_id)
    )
    complaint = result.scalar_one_or_none()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")
    await db.delete(complaint)
    await db.commit()
