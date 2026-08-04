from pydantic import BaseModel, Field, EmailStr, model_validator
from typing import Optional, List, Any
from datetime import datetime, date
from uuid import UUID
from decimal import Decimal


# ──────────────────────────────────────────────
# Extracted complaint data (from AI)
# ──────────────────────────────────────────────
class ComplaintExtraction(BaseModel):
    """Structured data extracted by the AI agent from a complaint document."""
    complaint_source: Optional[str] = Field(None, description="Source channel: Email, Phone, Portal, Field Visit, Regulatory Body")
    customer_name: Optional[str] = Field(None, description="Full name of the complaining customer or contact person")
    customer_email: Optional[str] = Field(None, description="Customer email address if present")
    customer_company: Optional[str] = Field(None, description="Customer company or organization name")
    customer_country: Optional[str] = Field(None, description="Customer country of origin")
    product_name: Optional[str] = Field(None, description="Name of the pharmaceutical product")
    product_strength: Optional[str] = Field(None, description="Strength or grade of the product e.g. 500mg, 98% purity")
    batch_lot_number: Optional[str] = Field(None, description="Batch or lot number of the affected product")
    manufacturing_date: Optional[str] = Field(None, description="Manufacturing date in YYYY-MM-DD format if available")
    expiry_date: Optional[str] = Field(None, description="Expiry or best before date in YYYY-MM-DD format if available")
    quantity_affected: Optional[float] = Field(None, description="Numeric quantity of affected product")
    quantity_unit: Optional[str] = Field(None, description="Unit for quantity: kg, units, L, tablets, vials")
    complaint_type: Optional[str] = Field(None, description="Type: Product Quality, Adverse Event, Service, Labeling/Packaging, Contamination, Counterfeit")
    complaint_category: Optional[str] = Field(None, description="Specific defect category e.g. Product Defect - Discoloration")
    originating_site_block: Optional[str] = Field(None, description="Site block: Manufacturing, Packaging, Quality Control, Warehouse, API Synthesis")
    impacted_npm: Optional[str] = Field(None, description="Impacted Non-Product Materials e.g. Primary packaging (Bottle)")
    complaint_date: Optional[str] = Field(None, description="Date the complaint was raised in YYYY-MM-DD format")
    detailed_description: Optional[str] = Field(None, description="Comprehensive description of the complaint issue")
    initial_severity: Optional[str] = Field(None, description="Severity: Critical, Major, or Minor based on patient safety risk")
    priority: Optional[str] = Field(None, description="Priority: High, Medium, or Low")
    suggested_next_action: Optional[str] = Field(None, description="Suggested Next Action e.g. Route to QA Investigation & Issue Replacement")
    initial_risk_assessment: Optional[str] = Field(None, description="Initial risk assessment narrative")
    root_cause_analysis: Optional[str] = Field(None, description="Recommended root cause analysis")
    far_required: Optional[bool] = Field(None, description="True if FDA Field Alert Report may be required")
    regulatory_notes: Optional[str] = Field(None, description="Regulatory implications or reporting requirements")
    capa_recommendation: Optional[str] = Field(None, description="Recommended Corrective and Preventive Actions")
    ai_summary: Optional[str] = Field(None, description="One-paragraph summary of the complaint for QA team")
    ai_extraction_confidence: Optional[float] = Field(None, description="Confidence score 0.0 to 1.0")

    @model_validator(mode="before")
    @classmethod
    def preprocess_data(cls, values: Any) -> Any:
        if isinstance(values, dict):
            # Handle field aliases from LLMs
            aliases = {
                "customer": "customer_name",
                "contact": "customer_name",
                "contact_person": "customer_name",
                "company": "customer_company",
                "organization": "customer_company",
                "country": "customer_country",
                "product": "product_name",
                "strength": "product_strength",
                "strength_grade": "product_strength",
                "batch_number": "batch_lot_number",
                "lot_number": "batch_lot_number",
                "batch": "batch_lot_number",
                "mfg_date": "manufacturing_date",
                "description": "detailed_description",
                "complaint_description": "detailed_description",
                "issue": "detailed_description",
                "severity": "initial_severity",
            }
            for alt_key, target_key in aliases.items():
                if alt_key in values and not values.get(target_key):
                    values[target_key] = values[alt_key]

            # Convert quantity_affected string e.g. "2,500 units" -> float 2500.0
            if "quantity_affected" in values and isinstance(values["quantity_affected"], str):
                import re
                nums = re.findall(r"[\d,.]+", values["quantity_affected"])
                if nums:
                    try:
                        clean_num = nums[0].replace(",", "")
                        values["quantity_affected"] = float(clean_num)
                    except Exception:
                        pass

            # Convert list values to newline-separated strings
            for field, val in values.items():
                if isinstance(val, list):
                    values[field] = "\n".join(str(item) for item in val)
        return values


def parse_flexible_date(val: Any) -> Optional[date]:
    if not val:
        return None
    if isinstance(val, date):
        return val
    if isinstance(val, datetime):
        return val.date()
    
    val_str = str(val).strip()
    if not val_str:
        return None

    formats = [
        "%Y-%m-%d", "%Y/%m/%d", "%d-%m-%Y", "%d/%m/%Y",
        "%B %d, %Y", "%b %d, %Y", "%B %Y", "%b %Y", "%Y"
    ]
    for fmt in formats:
        try:
            return datetime.strptime(val_str, fmt).date()
        except ValueError:
            pass

    try:
        from dateutil import parser
        return parser.parse(val_str, fuzzy=True).date()
    except Exception:
        pass

    return None


class ComplaintCreate(BaseModel):
    complaint_source: Optional[str] = None
    customer_name: Optional[str] = None
    customer_email: Optional[str] = None
    customer_company: Optional[str] = None
    customer_country: Optional[str] = None
    product_name: Optional[str] = None
    product_strength: Optional[str] = None
    batch_lot_number: Optional[str] = None
    manufacturing_date: Optional[date] = None
    expiry_date: Optional[date] = None
    quantity_affected: Optional[Decimal] = None
    quantity_unit: Optional[str] = "units"
    complaint_type: Optional[str] = None
    complaint_category: Optional[str] = None
    originating_site_block: Optional[str] = None
    impacted_npm: Optional[str] = None
    complaint_date: Optional[date] = None
    detailed_description: Optional[str] = None
    initial_severity: Optional[str] = None
    priority: Optional[str] = None
    status: Optional[str] = "Pending Triage"
    suggested_next_action: Optional[str] = None
    initial_risk_assessment: Optional[str] = None
    root_cause_analysis: Optional[str] = None
    far_required: Optional[bool] = False
    regulatory_notes: Optional[str] = None
    capa_recommendation: Optional[str] = None
    ai_summary: Optional[str] = None
    ai_extraction_confidence: Optional[Decimal] = None
    raw_document_text: Optional[str] = None
    document_filename: Optional[str] = None

    @model_validator(mode="before")
    @classmethod
    def validate_create_dates(cls, values: Any) -> Any:
        if isinstance(values, dict):
            for field in ["manufacturing_date", "expiry_date", "complaint_date"]:
                if field in values:
                    values[field] = parse_flexible_date(values[field])
        return values


class ComplaintUpdate(BaseModel):
    complaint_source: Optional[str] = None
    customer_name: Optional[str] = None
    customer_email: Optional[str] = None
    customer_company: Optional[str] = None
    customer_country: Optional[str] = None
    product_name: Optional[str] = None
    product_strength: Optional[str] = None
    batch_lot_number: Optional[str] = None
    manufacturing_date: Optional[date] = None
    expiry_date: Optional[date] = None
    quantity_affected: Optional[Decimal] = None
    quantity_unit: Optional[str] = None
    complaint_type: Optional[str] = None
    complaint_category: Optional[str] = None
    originating_site_block: Optional[str] = None
    impacted_npm: Optional[str] = None
    complaint_date: Optional[date] = None
    detailed_description: Optional[str] = None
    initial_severity: Optional[str] = None
    priority: Optional[str] = None
    status: Optional[str] = None
    suggested_next_action: Optional[str] = None
    initial_risk_assessment: Optional[str] = None
    root_cause_analysis: Optional[str] = None
    far_required: Optional[bool] = None
    regulatory_notes: Optional[str] = None
    capa_recommendation: Optional[str] = None
    ai_summary: Optional[str] = None

    @model_validator(mode="before")
    @classmethod
    def validate_update_dates(cls, values: Any) -> Any:
        if isinstance(values, dict):
            for field in ["manufacturing_date", "expiry_date", "complaint_date"]:
                if field in values:
                    values[field] = parse_flexible_date(values[field])
        return values


class ComplaintResponse(BaseModel):
    id: UUID
    complaint_number: str
    complaint_source: Optional[str]
    customer_name: Optional[str]
    customer_email: Optional[str]
    customer_company: Optional[str]
    customer_country: Optional[str]
    product_name: Optional[str]
    product_strength: Optional[str]
    batch_lot_number: Optional[str]
    manufacturing_date: Optional[date]
    expiry_date: Optional[date]
    quantity_affected: Optional[Decimal]
    quantity_unit: Optional[str]
    complaint_type: Optional[str]
    complaint_category: Optional[str]
    originating_site_block: Optional[str]
    impacted_npm: Optional[str]
    complaint_date: Optional[date]
    detailed_description: Optional[str]
    initial_severity: Optional[str]
    priority: Optional[str]
    status: str
    suggested_next_action: Optional[str]
    initial_risk_assessment: Optional[str]
    root_cause_analysis: Optional[str]
    far_required: Optional[bool]
    regulatory_notes: Optional[str]
    capa_recommendation: Optional[str]
    ai_summary: Optional[str]
    ai_extraction_confidence: Optional[Decimal]
    document_filename: Optional[str]
    created_at: datetime
    updated_at: datetime
    closed_at: Optional[datetime]

    class Config:
        from_attributes = True


class ComplaintListResponse(BaseModel):
    total: int
    page: int
    page_size: int
    complaints: List[ComplaintResponse]


class StatusUpdate(BaseModel):
    status: str


class ChatMessage(BaseModel):
    role: str   # "user" | "assistant"
    content: str


class ChatRequest(BaseModel):
    complaint_context: Optional[str] = None
    complaint_id: Optional[str] = None
    messages: List[ChatMessage]


class ExtractRequest(BaseModel):
    text: str
    filename: Optional[str] = None


class BonusFeatureRequest(BaseModel):
    complaint_data: dict
    raw_text: Optional[str] = None


class DuplicateCheckRequest(BaseModel):
    product_name: Optional[str] = None
    batch_lot_number: Optional[str] = None
    detailed_description: Optional[str] = None
