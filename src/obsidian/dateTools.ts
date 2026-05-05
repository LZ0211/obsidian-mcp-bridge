import { McpToolDescriptor, McpToolHandler } from "../types/tool";

type ToolEntry = {
  descriptor: McpToolDescriptor;
  handler: McpToolHandler;
};

function getTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

function formatDatePart(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatTimePart(date: Date): string {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const seconds = String(date.getSeconds()).padStart(2, "0");
  return `${hours}:${minutes}:${seconds}`;
}

export function createDateTools(): ToolEntry[] {
  return [
    {
      descriptor: {
        name: "current_datetime",
        description: "Get the current local date and time. Returns { iso (ISO 8601), date (YYYY-MM-DD), time (HH:mm:ss), timestampMs (Unix ms), timezone (IANA), localeString }.",
        inputSchema: { type: "object", properties: {} },
      },
      handler: async () => {
        const now = new Date();
        return {
          iso: now.toISOString(),
          date: formatDatePart(now),
          time: formatTimePart(now),
          timestampMs: now.getTime(),
          timezone: getTimezone(),
          localeString: now.toLocaleString(),
        };
      },
    },
  ];
}
