const API_BASE = "https://wger.de/api/v2";

async function requestCatalogJson(url, signal) {
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal
  });
  if (!response.ok) throw new Error(`Exercise library request failed (${response.status}).`);

  const data = await response.json();
  if (!data || typeof data !== "object" || !Array.isArray(data.results)) {
    throw new Error("The exercise library returned an unexpected response.");
  }
  return data;
}

function safeWgerImageUrl(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "wger.de" ? url.href : null;
  } catch {
    return null;
  }
}

function safeLicenseUrl(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (!["creativecommons.org", "opendatacommons.org"].includes(url.hostname)) return null;
    url.protocol = "https:";
    return url.href;
  } catch {
    return null;
  }
}

export async function fetchExerciseCategories({ signal } = {}) {
  const [categoryData, licenseData] = await Promise.all([
    requestCatalogJson(`${API_BASE}/exercisecategory/?limit=100`, signal),
    requestCatalogJson(`${API_BASE}/license/?limit=100`, signal)
  ]);
  const categories = categoryData.results
    .filter(category => Number.isInteger(category.id) && typeof category.name === "string")
    .map(({ id, name }) => ({ id, name }))
    .sort((left, right) => left.name.localeCompare(right.name));
  const licenses = Object.fromEntries(
    licenseData.results
      .filter(license => Number.isInteger(license.id))
      .map(license => [license.id, {
        name: typeof license.short_name === "string" ? license.short_name : "",
        url: safeLicenseUrl(license.url)
      }])
  );
  return { categories, licenses };
}

export function normalizeExerciseInfo(exercise, licenses = {}) {
  if (!exercise || !Number.isInteger(exercise.id)) return null;
  const translation = Array.isArray(exercise.translations)
    ? exercise.translations.find(item => item.language === 2 && typeof item.name === "string" && item.name.trim())
    : null;
  if (!translation) return null;

  const images = Array.isArray(exercise.images) ? exercise.images : [];
  const image = images.find(item => item.is_main) || images[0];
  const imageLicense = image ? licenses[image.license] : null;
  const category = typeof exercise.category?.name === "string" ? exercise.category.name : "";
  return {
    catalogId: String(exercise.id),
    name: translation.name.trim().slice(0, 100),
    category,
    imageUrl: safeWgerImageUrl(image?.image),
    imageAuthor: typeof image?.license_author === "string" ? image.license_author.trim().slice(0, 100) : "",
    licenseName: imageLicense?.name || "",
    licenseUrl: imageLicense?.url || "",
    sourceUrl: `${API_BASE}/exerciseinfo/${exercise.id}/`
  };
}

export async function fetchExercisesByCategory(categoryId, licenses, { signal } = {}) {
  const initialUrl = new URL(`${API_BASE}/exerciseinfo/`);
  initialUrl.searchParams.set("category", String(categoryId));
  initialUrl.searchParams.set("language", "2");
  initialUrl.searchParams.set("limit", "100");

  let nextUrl = initialUrl.href;
  const records = [];
  while (nextUrl) {
    const url = new URL(nextUrl);
    if (url.protocol !== "https:" || url.hostname !== "wger.de" || url.pathname !== "/api/v2/exerciseinfo/") {
      throw new Error("The exercise library returned an unexpected page link.");
    }

    const page = await requestCatalogJson(url.href, signal);
    records.push(...page.results);
    nextUrl = typeof page.next === "string" ? page.next : "";
  }

  return records
    .map(record => normalizeExerciseInfo(record, licenses))
    .filter(Boolean)
    .sort((left, right) => left.name.localeCompare(right.name));
}
