import json
import logging
from typing import AsyncGenerator, Optional
from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_
from app.database import get_db
from app.models.complaint import Complaint
from app.agent.graph import extraction_graph, chat_graph
from app.models.schemas import ChatRequest, ExtractRequest, BonusFeatureRequest, DuplicateCheckRequest
from app.utils.doc_parser import extract_text

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1/agent", tags=["AI Agent"])


async def stream_extraction(text: str, filename: str = "") -> AsyncGenerator[str, None]:
    """Run the LangGraph extraction pipeline and stream progress as SSE."""
    initial_state = {
        "raw_text": text,
        "filename": filename,
        "complaint_data": None,
        "extraction_progress": 0,
        "processing_step": "Starting analysis...",
        "error": None,
        "chat_history": [],
        "chat_response": None,
        "complaint_context": None,
    }

    try:
        # Stream node outputs from LangGraph
        async for chunk in extraction_graph.astream(initial_state):
            for node_name, node_output in chunk.items():
                progress = node_output.get("extraction_progress", 0)
                step = node_output.get("processing_step", "Processing...")
                error = node_output.get("error")

                if error:
                    event_data = json.dumps({"type": "error", "message": error})
                    yield f"data: {event_data}\n\n"
                    return

                # Send progress update
                progress_data = json.dumps({
                    "type": "progress",
                    "progress": progress,
                    "step": step,
                    "node": node_name,
                })
                yield f"data: {progress_data}\n\n"

                # If extraction is complete, send the extracted data
                if progress == 100 and node_output.get("complaint_data"):
                    result_data = json.dumps({
                        "type": "result",
                        "data": node_output["complaint_data"],
                        "progress": 100,
                        "step": "Extraction complete!",
                    })
                    yield f"data: {result_data}\n\n"

        yield f"data: {json.dumps({'type': 'done'})}\n\n"

    except Exception as e:
        logger.error(f"Streaming error: {e}")
        yield f"data: {json.dumps({'type': 'error', 'message': str(e)})}\n\n"


@router.post("/extract-file")
async def extract_from_file(file: UploadFile = File(...)):
    """Upload a PDF/TXT/EML file and stream AI extraction results."""
    MAX_SIZE = 10 * 1024 * 1024  # 10MB
    content = await file.read()

    if len(content) > MAX_SIZE:
        raise HTTPException(status_code=413, detail="File too large. Max 10MB.")

    allowed_types = {
        "application/pdf", "text/plain", "message/rfc822",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/octet-stream",
    }

    text = extract_text(content, file.filename or "document.txt")

    if not text.strip():
        raise HTTPException(
            status_code=422,
            detail="Could not extract text from the uploaded file. Ensure it contains readable text."
        )

    return StreamingResponse(
        stream_extraction(text, file.filename or ""),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@router.post("/extract-text")
async def extract_from_text(request: ExtractRequest):
    """Accept pasted complaint text and stream AI extraction results."""
    if not request.text.strip():
        raise HTTPException(status_code=400, detail="Text cannot be empty.")

    return StreamingResponse(
        stream_extraction(request.text, request.filename or "pasted_text"),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@router.post("/chat")
async def chat_with_agent(request: ChatRequest):
    """Conversational Q&A about a specific complaint."""
    if not request.messages:
        raise HTTPException(status_code=400, detail="No messages provided.")

    # Build context string
    context = request.complaint_context or "No specific complaint context provided."

    state = {
        "complaint_context": context,
        "messages": [{"role": m.role, "content": m.content} for m in request.messages],
        "response": "",
    }

    try:
        result = await chat_graph.ainvoke(state)
        return {"response": result.get("response", "I couldn't generate a response. Please try again.")}
    except Exception as e:
        logger.error(f"Chat error: {e}")
        raise HTTPException(status_code=500, detail=f"AI chat failed: {str(e)}")


# ─────────────────────────────────────────────────────────────
# BONUS AI FEATURES ENDPOINTS
# ─────────────────────────────────────────────────────────────

@router.post("/completeness-check")
async def check_completeness(request: BonusFeatureRequest):
    """Evaluate complaint completeness percentage & missing mandatory fields."""
    d = request.complaint_data or {}
    fields_to_check = [
        ("complaint_source", "Complaint Source"),
        ("customer_name", "Customer Name"),
        ("product_name", "Product Name"),
        ("product_strength", "Product Strength"),
        ("batch_lot_number", "Batch / Lot Number"),
        ("manufacturing_date", "Manufacturing Date"),
        ("expiry_date", "Expiry Date"),
        ("quantity_affected", "Quantity Affected"),
        ("complaint_type", "Complaint Type"),
        ("detailed_description", "Detailed Description"),
        ("initial_severity", "Initial Severity"),
        ("originating_site_block", "Originating Site Block"),
    ]

    filled = []
    missing = []
    for key, label in fields_to_check:
        val = d.get(key)
        if val is not None and str(val).strip() != "":
            filled.append(label)
        else:
            missing.append(label)

    score = int((len(filled) / len(fields_to_check)) * 100)
    ready_to_commit = score >= 70

    return {
        "completeness_score": score,
        "filled_count": len(filled),
        "total_fields": len(fields_to_check),
        "missing_fields": missing,
        "ready_to_commit": ready_to_commit,
        "status_label": "Ready to Commit" if ready_to_commit else "Pending Triage",
    }


@router.post("/root-cause")
async def recommend_root_cause(request: BonusFeatureRequest):
    """AI Root Cause Analysis (5-Whys & Fishbone categorization)."""
    d = request.complaint_data or {}
    from app.agent.nodes import get_chat_llm
    from langchain_core.messages import SystemMessage, HumanMessage

    llm = get_chat_llm()
    prompt = f"""You are a pharmaceutical Quality Assurance investigation expert.
Perform a Root Cause Analysis (RCA) for the following complaint.

Product: {d.get('product_name', 'N/A')} ({d.get('product_strength', 'N/A')})
Batch: {d.get('batch_lot_number', 'N/A')}
Defect Category / Type: {d.get('complaint_category') or d.get('complaint_type', 'N/A')}
Originating Site Block: {d.get('originating_site_block', 'Manufacturing')}
Impacted NPM: {d.get('impacted_npm', 'N/A')}
Description: {d.get('detailed_description', 'N/A')}

Provide a structured Root Cause Analysis with:
1. Primary Root Cause Hypothesis
2. 5-Whys Root Cause Chain
3. Contributing Factors (Man, Machine, Material, Method, Environment)
4. Recommended Immediate Verification Test
Keep response clear, professional, and formatted in bullet points."""

    messages = [
        SystemMessage(content="You are a senior pharma QA root cause investigator."),
        HumanMessage(content=prompt)
    ]
    res = llm.invoke(messages)
    return {"root_cause_analysis": res.content}


@router.post("/check-duplicates")
async def check_duplicates(request: DuplicateCheckRequest, db: AsyncSession = Depends(get_db)):
    """Detect potential duplicate complaints in database based on batch, product, or description."""
    query = select(Complaint)
    conditions = []

    if request.batch_lot_number:
        conditions.append(Complaint.batch_lot_number.ilike(f"%{request.batch_lot_number}%"))
    if request.product_name:
        conditions.append(Complaint.product_name.ilike(f"%{request.product_name}%"))

    if not conditions:
        return {"duplicates_found": False, "matches": []}

    query = query.where(or_(*conditions)).limit(5)
    result = await db.execute(query)
    complaints = result.scalars().all()

    matches = []
    for c in complaints:
        similarity = 0
        reasons = []
        if request.batch_lot_number and c.batch_lot_number and request.batch_lot_number.lower() in c.batch_lot_number.lower():
            similarity += 60
            reasons.append(f"Matching Batch Number ({c.batch_lot_number})")
        if request.product_name and c.product_name and request.product_name.lower() in c.product_name.lower():
            similarity += 30
            reasons.append(f"Matching Product ({c.product_name})")

        matches.append({
            "complaint_number": c.complaint_number,
            "customer_name": c.customer_name,
            "product_name": c.product_name,
            "batch_lot_number": c.batch_lot_number,
            "status": c.status,
            "similarity_score": min(95, similarity),
            "match_reasons": reasons,
            "created_at": c.created_at.strftime("%Y-%m-%d") if c.created_at else None,
        })

    return {
        "duplicates_found": len(matches) > 0,
        "match_count": len(matches),
        "matches": matches,
    }


@router.post("/capa-recommendation")
async def recommend_capa(request: BonusFeatureRequest):
    """Generate tailored CAPA (Corrective and Preventive Actions) recommendations."""
    d = request.complaint_data or {}
    from app.agent.nodes import get_chat_llm
    from langchain_core.messages import SystemMessage, HumanMessage

    llm = get_chat_llm()
    prompt = f"""Generate pharma CAPA recommendations per 21 CFR Part 211 / ICH Q10 guidelines.

Product: {d.get('product_name', 'N/A')}
Defect: {d.get('complaint_type', 'Quality Issue')} - {d.get('detailed_description', 'N/A')}
Severity: {d.get('initial_severity', 'Major')}

Provide:
1. Immediate Corrective Actions (Containment & Quarantine)
2. Preventive Actions (Process/Equipment/SOP Revisions)
3. Target Completion Timelines (30/60/90 Days)"""

    messages = [
        SystemMessage(content="You are a pharma QA CAPA manager."),
        HumanMessage(content=prompt)
    ]
    res = llm.invoke(messages)
    return {"capa_recommendation": res.content}


@router.post("/summary")
async def generate_summary(request: BonusFeatureRequest):
    """Generate executive QMS summary for complaint triage."""
    d = request.complaint_data or {}
    from app.agent.nodes import get_chat_llm
    from langchain_core.messages import SystemMessage, HumanMessage

    llm = get_chat_llm()
    prompt = f"""Summarize this complaint in 1 executive paragraph suitable for QA Management and Regulatory Triage:

Customer: {d.get('customer_name', 'N/A')} ({d.get('customer_company', 'N/A')})
Product: {d.get('product_name', 'N/A')} {d.get('product_strength', '')}
Batch: {d.get('batch_lot_number', 'N/A')}
Issue: {d.get('detailed_description', 'N/A')}
Severity: {d.get('initial_severity', 'Major')}"""

    messages = [
        SystemMessage(content="You are a pharma executive QA reporter."),
        HumanMessage(content=prompt)
    ]
    res = llm.invoke(messages)
    return {"ai_summary": res.content}


@router.post("/risk-classification")
async def classify_risk(request: BonusFeatureRequest):
    """ICH Q9 Quality Risk Management classification matrix."""
    d = request.complaint_data or {}
    sev = (d.get("initial_severity") or "Major").capitalize()
    far = d.get("far_required", False)

    if sev == "Critical" or far:
        rpn = 27
        tier = "High Risk (Class I Triage)"
        action = "Immediate Batch Containment, Field Alert Evaluation, Management Escalation"
    elif sev == "Major":
        rpn = 12
        tier = "Medium Risk (Class II Triage)"
        action = "Route to QA Investigation & Retains Testing"
    else:
        rpn = 4
        tier = "Low Risk (Class III Triage)"
        action = "Standard QA Log & Trend Monitoring"

    return {
        "severity_level": sev,
        "risk_priority_number": rpn,
        "risk_tier": tier,
        "suggested_next_action": action,
        "guideline_reference": "ICH Q9 Quality Risk Management & 21 CFR 211.198",
    }
