"use strict";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MAX_MESSAGE_LENGTH = 20000;
const MAX_METADATA_BYTES = 32768;


// ========================================================
// 01. Persistence error
// ========================================================

class AssistantPersistenceError extends Error {
  constructor(status, message) {
    super(message);

    this.name = "AssistantPersistenceError";
    this.status = status;
  }
}


// ========================================================
// 02. Input validation
// ========================================================

function isUuid(value) {
  return (
    typeof value === "string" &&
    UUID_PATTERN.test(value)
  );
}

function isObject(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function validatePersistenceInput({
  studentId,
  sessionId,
  messageText,
  metadata,
}) {
  if (
    !isUuid(studentId) ||
    !isUuid(sessionId)
  ) {
    throw new AssistantPersistenceError(
      503,
      "Assistant message persistence unavailable"
    );
  }

  if (
    typeof messageText !== "string" ||
    messageText.trim().length === 0 ||
    Array.from(messageText).length >
      MAX_MESSAGE_LENGTH
  ) {
    throw new AssistantPersistenceError(
      503,
      "Assistant message persistence unavailable"
    );
  }

  if (!isObject(metadata)) {
    throw new AssistantPersistenceError(
      503,
      "Assistant message persistence unavailable"
    );
  }

  let serializedMetadata;

  try {
    serializedMetadata = JSON.stringify(metadata);
  } catch {
    throw new AssistantPersistenceError(
      503,
      "Assistant message persistence unavailable"
    );
  }

  if (
    typeof serializedMetadata !== "string" ||
    Buffer.byteLength(
      serializedMetadata,
      "utf8"
    ) > MAX_METADATA_BYTES
  ) {
    throw new AssistantPersistenceError(
      503,
      "Assistant message persistence unavailable"
    );
  }
}


// ========================================================
// 03. Validate persisted database response
// ========================================================

function validatePersistedMessage(
  data,
  sessionId,
  messageText
) {
  // PostgREST may represent a composite result as
  // an object or as an array containing one object.

  const message = Array.isArray(data)
    ? data.length === 1
      ? data[0]
      : null
    : data;

  if (
    !isObject(message) ||
    !isUuid(message.id) ||
    message.session_id !== sessionId ||
    message.sender !== "assistant" ||
    message.message_text !== messageText ||
    !isObject(message.metadata) ||
    typeof message.created_at !== "string" ||
    message.created_at.trim().length === 0 ||
    Number.isNaN(Date.parse(message.created_at))
  ) {
    throw new AssistantPersistenceError(
      503,
      "Assistant message persistence unavailable"
    );
  }

  return {
    id: message.id,
    session_id: message.session_id,
    sender: message.sender,
    message_text: message.message_text,
    metadata: message.metadata,
    created_at: message.created_at,
  };
}


// ========================================================
// 04. Trusted persistence operation
// ========================================================

async function persistAssistantMessage({
  supabase,
  studentId,
  sessionId,
  messageText,
  metadata = {},
}) {
  validatePersistenceInput({
    studentId,
    sessionId,
    messageText,
    metadata,
  });

  if (
    !supabase ||
    typeof supabase.rpc !== "function"
  ) {
    throw new AssistantPersistenceError(
      503,
      "Assistant message persistence unavailable"
    );
  }

  let result;

  try {
    result = await supabase.rpc(
      "aula_persist_assistant_message",
      {
        p_student_id: studentId,
        p_session_id: sessionId,
        p_message_text: messageText,
        p_metadata: metadata,
      }
    );
  } catch {
    console.error(
      "Assistant message persistence failed"
    );

    throw new AssistantPersistenceError(
      503,
      "Assistant message persistence unavailable"
    );
  }

  if (!isObject(result)) {
    throw new AssistantPersistenceError(
      503,
      "Assistant message persistence unavailable"
    );
  }

  if (result.error) {
    const code = result.error.code || "UNKNOWN";

    console.error(
      "Assistant message persistence failed:",
      code
    );

    if (code === "42501") {
      throw new AssistantPersistenceError(
        403,
        "Assistant persistence access denied"
      );
    }

    throw new AssistantPersistenceError(
      503,
      "Assistant message persistence unavailable"
    );
  }

  return validatePersistedMessage(
    result.data,
    sessionId,
    messageText
  );
}


module.exports = {
  AssistantPersistenceError,
  persistAssistantMessage,
};