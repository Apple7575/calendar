// BL-65: writes the goal widget's value. Same shape as streakWidgetStorage.ts, kept apart from widget.ts so RoutineProvider
// does not pull in Supabase or calendar modules. Native module, so it only works in a TestFlight or dev build.

import { Platform } from "react-native";
import type { GoalWidgetPayload } from "./goalWidget";

const APP_GROUP = "group.com.newblueday.mycalendar";

type ExtensionStorageType = typeof import("@bacons/apple-targets")["ExtensionStorage"];

let ExtensionStorage: ExtensionStorageType | null = null;
try {
  if (Platform.OS === "ios") {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    ExtensionStorage = require("@bacons/apple-targets").ExtensionStorage as ExtensionStorageType;
  }
} catch {
  ExtensionStorage = null;
}

const lastJson = new Map<string, string>();

/** One App Group key per caller, written only when it changes. A later key adds one more small function below. */
function writeKey(key: string, value: unknown, widgetKind: string): void {
  if (!ExtensionStorage) return;
  const json = JSON.stringify(value);
  if (lastJson.get(key) === json) return;
  try {
    new ExtensionStorage(APP_GROUP).set(key, json);
    ExtensionStorage.reloadWidget(widgetKind);
    lastJson.set(key, json);
  } catch {
    // A widget that fails to update never disturbs the app.
  }
}

export function writeGoalWidget(payload: GoalWidgetPayload): void {
  writeKey("goalWidget", payload, "GoalWidget");
}
