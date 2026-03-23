const express = require("express");
const axios = require("axios");
const cors = require("cors");
const puppeteer = require("puppeteer");

const app = express();
app.use(cors());

// 🔥 Puppeteer fallback (real browser)
async function fetchWithBrowser(url) {
  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"]
  });

  const page = await browser.newPage();

  await page.setExtraHTTPHeaders({
    "Referer": "https://megaplay.buzz/"
  });

  await page.goto(url, { waitUntil: "networkidle2" });

  const text = await page.evaluate(() => document.body.innerText);

  await browser.close();

  return JSON.parse(text);
}

// 🎯 MAIN STREAM API
app.get("/api/stream", async (req, res) => {
  try {
    const { id, lang = "sub" } = req.query;

    if (!id) {
      return res.status(400).json({ error: "Missing episode ID" });
    }

    const url = `https://megaplay.buzz/stream/s-2/${id}/${lang}`;

    let data;

    try {
      // ⚡ Try Axios first (fast)
      const response = await axios.get(url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
          "Accept": "application/json, text/plain, */*",
          "Referer": "https://megaplay.buzz/",
          "Origin": "https://megaplay.buzz",
          "Connection": "keep-alive"
        },
        timeout: 10000
      });

      data = response.data;

    } catch (err) {
      console.log("⚠️ Axios failed, switching to Puppeteer...");
      data = await fetchWithBrowser(url);
    }

    // ❗ Safety check
    if (!data || !data.sources || data.sources.length === 0) {
      return res.status(404).json({ error: "No stream found" });
    }

    // 🎥 Pick best quality
    const bestSource =
      data.sources.find((s) => s.quality === "1080p") ||
      data.sources[0];

    // 🧹 Clean response
    const result = {
      stream: bestSource.url,
      subtitles: data.tracks || [],
      intro: data.intro || null,
      outro: data.outro || null
    };

    res.json(result);

  } catch (err) {
    console.error("❌ ERROR:", err.message);

    res.status(500).json({
      error: "Failed to fetch stream",
      details: err.message
    });
  }
});

// 🧪 Health check
app.get("/", (req, res) => {
  res.send("API is running 🚀");
});

// 🚀 Start server
app.listen(3000, () => {
  console.log("Server running on http://localhost:3000");
});
