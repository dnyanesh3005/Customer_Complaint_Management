import json
import logging
from typing import Any
from langchain_groq import ChatGroq
from langchain_core.messages import SystemMessage, HumanMessage, AIMessage
from app.agent.state import AgentState, ChatState
from app.agent.prompts import (
    PHARMACEUTICAL_SYSTEM_PROMPT,
    EXTRACTION_PROMPT,
    CHAT_SYSTEM_PROMPT,
)
from app.models.schemas import ComplaintExtraction
from app.config import settings

logger = logging.getLogger(__name__)


def get_extraction_llm():
    """llama-3.1-8b-instant configured for JSON mode extraction."""
    api_key = settings.GROQ_API_KEY
    return ChatGroq(
        model=getattr(settings, "EXTRACTION_MODEL", "llama-3.1-8b-instant"),
        temperature=0,
        api_key=api_key,
        model_kwargs={"response_format": {"type": "json_object"}},
    )


def get_chat_llm():
    """llama-3.3-70b-versatile for conversational chat."""
    api_key = settings.GROQ_API_KEY
    return ChatGroq(
        model=getattr(settings, "CHAT_MODEL", "llama-3.3-70b-versatile"),
        temperature=0.3,
        api_key=api_key,
    )


# ────────────────────────────────────────────────────
# Node 1: Validate & pre-process input text
# ────────────────────────────────────────────────────
def validate_input_node(state: AgentState) -> AgentState:
    """Clean and validate the raw complaint text."""
    text = state.get("raw_text", "").strip()
    if not text:
        return {
            **state,
            "error": "No complaint text provided.",
            "extraction_progress": 0,
            "processing_step": "Error: Empty input",
        }
    cleaned = text[:8000]
    return {
        **state,
        "raw_text": cleaned,
        "extraction_progress": 15,
        "processing_step": "Analyzing document content...",
        "error": None,
    }


# ────────────────────────────────────────────────────
# Node 2: Extract structured complaint data
# ────────────────────────────────────────────────────
def extract_complaint_data_node(state: AgentState) -> AgentState:
    """Use extraction LLM with json_mode to extract structured fields."""
    if state.get("error"):
        return state

    llm = get_extraction_llm()
    prompt = EXTRACTION_PROMPT.format(document_text=state["raw_text"])

    messages = [
        SystemMessage(content=PHARMACEUTICAL_SYSTEM_PROMPT),
        HumanMessage(content=prompt),
    ]

    try:
        response = llm.invoke(messages)
        raw_text = response.content.strip()

        start = raw_text.find("{")
        end = raw_text.rfind("}") + 1
        if start >= 0 and end > start:
            json_str = raw_text[start:end]
            parsed = json.loads(json_str)
            validated = ComplaintExtraction.model_validate(parsed)
            complaint_dict = validated.model_dump()
        else:
            complaint_dict = {}

        return {
            **state,
            "complaint_data": complaint_dict,
            "extraction_progress": 65,
            "processing_step": "Classifying severity and priority...",
        }
    except Exception as e:
        logger.error(f"Extraction failed: {e}")
        return {
            **state,
            "error": f"Extraction failed: {str(e)}",
            "extraction_progress": 0,
            "processing_step": "Error during extraction",
        }


# ────────────────────────────────────────────────────
# Node 3: Validate & enrich severity classification
# ────────────────────────────────────────────────────
def classify_severity_node(state: AgentState) -> AgentState:
    """Validate severity and ensure consistency with GMP guidelines."""
    if state.get("error") or not state.get("complaint_data"):
        return state

    data = state["complaint_data"]
    complaint_type = (data.get("complaint_type") or "").lower()
    description = (data.get("detailed_description") or "").lower()

    critical_keywords = [
        "contamination", "microbial", "sterility", "wrong drug", "mix-up",
        "counterfeit", "incorrect api", "wrong strength", "death", "life-threatening",
        "hospitalization", "serious adverse", "recall", "field alert"
    ]
    is_critical = any(kw in description or kw in complaint_type for kw in critical_keywords)

    if is_critical and data.get("initial_severity") != "Critical":
        data["initial_severity"] = "Critical"
        data["priority"] = "High"
        data["far_required"] = True
        data["regulatory_notes"] = (
            (data.get("regulatory_notes") or "") +
            " AUTO-FLAGGED: Critical keywords detected. FDA Field Alert Report (21 CFR 314.81) may be required. "
            "Immediate escalation to QA management and regulatory affairs recommended."
        )

    if not data.get("suggested_next_action"):
        if data.get("initial_severity") == "Critical":
            data["suggested_next_action"] = "Escalate to Regulatory Affairs & Initiate Batch Quarantine"
        elif data.get("initial_severity") == "Major":
            data["suggested_next_action"] = "Route to QA Investigation & Issue Replacement"
        else:
            data["suggested_next_action"] = "Standard QA Review & Customer Follow-up"

    if not data.get("initial_risk_assessment"):
        data["initial_risk_assessment"] = (
            f"Potential quality/safety issue for {data.get('product_name') or 'product'}. "
            f"Risk level evaluated as {data.get('initial_severity') or 'Major'}. "
            "Requires QA investigation and retains testing."
        )

    return {
        **state,
        "complaint_data": data,
        "extraction_progress": 85,
        "processing_step": "Assessing regulatory obligations...",
    }


# ────────────────────────────────────────────────────
# Node 4: Finalize and prepare response
# ────────────────────────────────────────────────────
def finalize_node(state: AgentState) -> AgentState:
    """Mark extraction as complete."""
    if state.get("error"):
        return state

    return {
        **state,
        "extraction_progress": 100,
        "processing_step": "Extraction complete. Fields populated.",
    }


# ────────────────────────────────────────────────────
# Chat node
# ────────────────────────────────────────────────────
def chat_response_node(state: ChatState) -> ChatState:
    """Generate conversational response about the complaint."""
    llm = get_chat_llm()

    system_content = CHAT_SYSTEM_PROMPT.format(
        complaint_context=state.get("complaint_context", "No complaint context provided.")
    )

    messages = [SystemMessage(content=system_content)]
    for msg in state.get("messages", []):
        if msg["role"] == "user":
            messages.append(HumanMessage(content=msg["content"]))
        else:
            messages.append(AIMessage(content=msg["content"]))

    response = llm.invoke(messages)
    return {
        **state,
        "response": response.content,
    }
