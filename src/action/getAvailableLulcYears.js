const START_YEAR = 2017;
const MIN_END_YEAR = 2025;
const FALLBACK_END_YEAR = 2024;
const REQUEST_TIMEOUT_MS = 8000;

const cache = new Map();

function formatLulcYear(startYear) {
  const from = String(startYear).slice(-2);
  const to = String(startYear + 1).slice(-2);
  return {
    startYear,
    key: `${from}_${to}`,
    label: `${from}-${to}`,
  };
}

function buildYearRange(startYear, endYear) {
  const years = [];
  for (let year = startYear; year <= endYear; year++) {
    years.push(formatLulcYear(year));
  }
  return years;
}

export function getFallbackLulcYears() {
  return buildYearRange(START_YEAR, FALLBACK_END_YEAR);
}

async function probeLulcLayer(districtName, blockName, yearKey) {
  const layerName = `LULC_level_3:LULC_${yearKey}_${districtName}_${blockName}_level_3`;
  const params = new URLSearchParams({
    service: "WMS",
    version: "1.1.1",
    request: "DescribeLayer",
    layers: layerName,
    outputFormat: "application/json",
    exceptions: "application/json",
  });
  const url = `${import.meta.env.VITE_GEOSERVER_URL}LULC_level_3/wms?${params.toString()}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("json")) {
      const data = await response.json();
      return (
        Array.isArray(data?.layerDescriptions) &&
        data.layerDescriptions.length > 0
      );
    }

    const text = await response.text();
    if (text.includes("ServiceException") || text.includes("LayerNotDefined")) {
      return false;
    }
    return text.includes("LayerDescription");
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Discovers which LULC_level_3 yearly layers exist on GeoServer for the given
 * district and block by probing candidate agricultural years in parallel.
 *
 * Candidate range spans 17-18 through the current calendar year's agricultural
 * year, so newly published years (25-26, 26-27, ...) appear automatically.
 */
export default async function getAvailableLulcYears(districtName, blockName) {
  if (!districtName || !blockName) {
    return [];
  }

  const cacheKey = `${districtName}_${blockName}`;
  if (cache.has(cacheKey)) {
    return cache.get(cacheKey);
  }

  const maxEndYear = Math.max(MIN_END_YEAR, new Date().getFullYear());
  const candidates = buildYearRange(START_YEAR, maxEndYear);

  const results = await Promise.allSettled(
    candidates.map(async (candidate) => {
      const exists = await probeLulcLayer(
        districtName,
        blockName,
        candidate.key,
      );
      return { candidate, exists };
    }),
  );

  let receivedAnyResponse = false;
  const available = [];

  for (const result of results) {
    if (result.status === "fulfilled") {
      receivedAnyResponse = true;
      if (result.value.exists) {
        available.push(result.value.candidate);
      }
    }
  }

  if (!receivedAnyResponse) {
    console.warn(
      `Failed to probe GeoServer LULC layers for ${cacheKey}; using fallback years.`,
    );
    return getFallbackLulcYears();
  }

  available.sort((a, b) => a.startYear - b.startYear);
  cache.set(cacheKey, available);
  return available;
}
