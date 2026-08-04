import uuid
from datetime import datetime, date
from sqlalchemy import (
    Column, String, Text, Boolean, Numeric,
    DateTime, Date, Enum as SQLEnum
)
from sqlalchemy.dialects.postgresql import UUID
from app.database import Base
import enum


class ComplaintStatus(str, enum.Enum):
    PENDING_TRIAGE = "Pending Triage"
    UNDER_REVIEW = "Under Review"
    INVESTIGATION = "Under Investigation"
    CAPA_INITIATED = "CAPA Initiated"
    CLOSED = "Closed"
    REJECTED = "Rejected"


class SeverityLevel(str, enum.Enum):
    CRITICAL = "Critical"
    MAJOR = "Major"
    MINOR = "Minor"


class PriorityLevel(str, enum.Enum):
    HIGH = "High"
    MEDIUM = "Medium"
    LOW = "Low"


class Complaint(Base):
    __tablename__ = "complaints"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    complaint_number = Column(String(20), unique=True, nullable=False, index=True)

    # Section 1: Origin & Customer Details
    complaint_source = Column(String(100), nullable=True)   # Email, Phone, Portal, Field Visit
    customer_name = Column(String(255), nullable=True)
    customer_email = Column(String(255), nullable=True)
    customer_company = Column(String(255), nullable=True)
    customer_country = Column(String(100), nullable=True)

    # Section 2: Product & Batch Identification
    product_name = Column(String(255), nullable=True)
    product_strength = Column(String(100), nullable=True)   # e.g. 500mg, 10%
    batch_lot_number = Column(String(100), nullable=True)
    manufacturing_date = Column(Date, nullable=True)
    expiry_date = Column(Date, nullable=True)
    quantity_affected = Column(Numeric(12, 3), nullable=True)
    quantity_unit = Column(String(20), nullable=True, default="units")  # kg / units / L

    # Section 3: Complaint Details & Defect Analysis
    complaint_type = Column(String(100), nullable=True)     # Product Quality, Adverse Event, Service, Labeling
    complaint_category = Column(String(255), nullable=True) # e.g. Product Defect - Discoloration
    originating_site_block = Column(String(100), nullable=True) # Manufacturing, Packaging, Quality Control
    impacted_npm = Column(String(255), nullable=True)       # Impacted Non-Product Materials (Primary Packaging, etc.)
    complaint_date = Column(Date, nullable=True)
    detailed_description = Column(Text, nullable=True)

    # Section 4: Assessment & Priority
    initial_severity = Column(String(20), nullable=True)
    priority = Column(String(20), nullable=True)
    status = Column(String(30), nullable=False, default=ComplaintStatus.PENDING_TRIAGE)
    suggested_next_action = Column(String(255), nullable=True)
    initial_risk_assessment = Column(Text, nullable=True)
    root_cause_analysis = Column(Text, nullable=True)

    # AI-generated fields
    far_required = Column(Boolean, nullable=True, default=False)        # Field Alert Report
    regulatory_notes = Column(Text, nullable=True)
    capa_recommendation = Column(Text, nullable=True)
    ai_summary = Column(Text, nullable=True)
    ai_extraction_confidence = Column(Numeric(4, 3), nullable=True)

    # Source document
    raw_document_text = Column(Text, nullable=True)
    document_filename = Column(String(255), nullable=True)

    # Audit
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    closed_at = Column(DateTime, nullable=True)
