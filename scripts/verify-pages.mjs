const pagesUrl = process.env.PAGES_URL;

if (!pagesUrl) {
  throw new Error("PAGES_URL is required to verify the deployed site.");
}

const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
let lastError;

for (let attempt = 1; attempt <= 12; attempt += 1) {
  try {
    const pageUrl = new URL(pagesUrl);
    pageUrl.searchParams.set("deployment-check", `${Date.now()}-${attempt}`);

    const pageResponse = await fetch(pageUrl);
    if (!pageResponse.ok) {
      throw new Error(`Homepage returned HTTP ${pageResponse.status}.`);
    }

    const html = await pageResponse.text();
    if (html.includes("/src/main.jsx")) {
      throw new Error("GitHub Pages is serving source files instead of the production build.");
    }

    const scriptPath = html.match(/<script\b[^>]*\bsrc="([^"]+\.js)"[^>]*>/)?.[1];
    const stylesheetPath = html.match(/<link\b[^>]*\bhref="([^"]+\.css)"[^>]*>/)?.[1];
    if (!scriptPath || !stylesheetPath) {
      throw new Error("The published homepage does not reference a production JS bundle and stylesheet.");
    }

    for (const assetPath of [scriptPath, stylesheetPath]) {
      const assetResponse = await fetch(new URL(assetPath, pagesUrl));
      if (!assetResponse.ok) {
        throw new Error(`Published asset ${assetPath} returned HTTP ${assetResponse.status}.`);
      }

      const asset = await assetResponse.text();
      if (asset.length < 1000) {
        throw new Error(`Published asset ${assetPath} is unexpectedly small.`);
      }
    }

    console.log("Published homepage and production JS/CSS assets are available.");
    process.exit(0);
  } catch (error) {
    lastError = error;
    if (attempt < 12) await delay(5000);
  }
}

throw new Error(`Published site verification failed: ${lastError.message}`, { cause: lastError });
