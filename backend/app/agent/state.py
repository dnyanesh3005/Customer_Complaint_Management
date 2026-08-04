from typing import TypedDict, Optional, List, Any


class AgentState(TypedDict):
    """LangGraph state passed between nodes in the complaint processing graph."""
    # Input
    raw_text: str
    filename: Optional[str]

    # Extracted data
    complaint_data: Optional[dict]

    # Processing metadata
    extraction_progress: int           # 0-100
    processing_step: str               # Current step label for UI
    error: Optional[str]

    # Chat context
    chat_history: List[dict]
    chat_response: Optional[str]
    complaint_context: Optional[str]


class ChatState(TypedDict):
    """State for the conversational chat graph."""
    complaint_context: str
    messages: List[dict]
    response: str
