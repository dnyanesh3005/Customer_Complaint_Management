from langgraph.graph import StateGraph, END, START
from app.agent.state import AgentState, ChatState
from app.agent.nodes import (
    validate_input_node,
    extract_complaint_data_node,
    classify_severity_node,
    finalize_node,
    chat_response_node,
)


def build_extraction_graph() -> StateGraph:
    """
    LangGraph for complaint data extraction:
    START → validate → extract → classify → finalize → END
    """
    graph = StateGraph(AgentState)

    graph.add_node("validate_input", validate_input_node)
    graph.add_node("extract_complaint_data", extract_complaint_data_node)
    graph.add_node("classify_severity", classify_severity_node)
    graph.add_node("finalize", finalize_node)

    graph.add_edge(START, "validate_input")
    graph.add_edge("validate_input", "extract_complaint_data")
    graph.add_edge("extract_complaint_data", "classify_severity")
    graph.add_edge("classify_severity", "finalize")
    graph.add_edge("finalize", END)

    return graph.compile()


def build_chat_graph() -> StateGraph:
    """
    LangGraph for conversational chat about a complaint:
    START → chat_response → END
    """
    graph = StateGraph(ChatState)

    graph.add_node("chat_response", chat_response_node)

    graph.add_edge(START, "chat_response")
    graph.add_edge("chat_response", END)

    return graph.compile()


# Compiled graph singletons — built once on import
extraction_graph = build_extraction_graph()
chat_graph = build_chat_graph()
