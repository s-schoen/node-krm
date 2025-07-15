import type { FastifyPluginCallback } from "fastify";
import fp from "fastify-plugin";
import { createLogger } from "../../observability/logging.js";
import { Counter, Gauge } from "prom-client";

declare module "fastify" {
  interface FastifyInstance {
    getCustomCounterMetric: (metricName: string) => Counter;
    getCustomGaugeMetric: (metricName: string) => Gauge;
  }
}

export interface CustomMetricDefinition {
  name: string;
  description: string;
  type: "COUNTER" | "GAUGE";
}

interface CustomMetricsPluginOptions {
  metrics: CustomMetricDefinition[];
}

const counterMetrics: Record<string, Counter> = {};
const gaugeMetrics: Record<string, Gauge> = {};

const callback: FastifyPluginCallback<CustomMetricsPluginOptions> = (
  fastify,
  options: CustomMetricsPluginOptions,
  done
) => {
  const logger = createLogger("metrics");
  // create custom metrics based on configuration
  for (const customMetric of options.metrics) {
    if (!fastify.metrics.client.validateMetricName(customMetric.name)) {
      logger.warn(`invalid metric name ${customMetric.name}`);
      continue;
    }

    switch (customMetric.type) {
      case "COUNTER":
        counterMetrics[customMetric.name] = new fastify.metrics.client.Counter({
          name: customMetric.name,
          help: customMetric.description,
        });
        break;
      case "GAUGE":
        gaugeMetrics[customMetric.name] = new fastify.metrics.client.Gauge({
          name: customMetric.name,
          help: customMetric.description,
        });
    }

    logger.debug(`registered custom metric ${customMetric.name}`);
  }

  // add getter for custom metrics to fastify
  fastify.decorate("getCustomCounterMetric", (metricName: string) => {
    const metric = counterMetrics[metricName];

    if (!metric) {
      throw new Error(`unknown metric name ${metricName}`);
    }

    return metric;
  });
  fastify.decorate("getCustomGaugeMetric", (metricName: string) => {
    const metric = gaugeMetrics[metricName];

    if (!metric) {
      throw new Error(`unknown metric name ${metricName}`);
    }

    return metric;
  });

  done();
};

export default fp(callback);
