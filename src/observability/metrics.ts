import type { CustomMetricDefinition } from "../core/plugins/custom-metrics.js";

export enum CustomMetricName {
  HELLO_WORLDS = "hello_worlds",
}

export function getCustomMetrics(): CustomMetricDefinition[] {
  // TODO: declare your custom metrics here
  return [
    {
      name: CustomMetricName.HELLO_WORLDS,
      description: "Number of hello worlds.",
      type: "COUNTER",
    },
  ];
}
