export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
export type JsonObject = { [key: string]: JsonValue };

export type HealthResponse = {
  ok?: boolean;
  service?: string;
  time?: string;
  timestamp?: string;
  error?: string;
};

export type ReadyDependency = {
  status?: string;
};

export type ReadyResponse = {
  ok?: boolean;
  error?: string;
  dependencies?: Record<string, ReadyDependency>;
};
