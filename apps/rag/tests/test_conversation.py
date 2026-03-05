from app.storage.conversation import MemoryConversationStore
from app.config import settings


def test_conversation_limit():
    store = MemoryConversationStore()
    for i in range(settings.CONVERSATION_HISTORY_MAX_MESSAGES + 5):
        store.append("session", "user", f"msg-{i}")
    messages = store.get("session")
    assert len(messages) <= settings.CONVERSATION_HISTORY_MAX_MESSAGES
