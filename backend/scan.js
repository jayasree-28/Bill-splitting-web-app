require("dotenv").config();
const express = require("express");
const Tesseract = require("tesseract.js");

const router = express.Router();

router.post("/scan", async (req, res) => {
  try {
    const { image } = req.body;

    if (!image) {
      return res.status(400).json({
        error: "No image provided",
      });
    }

    console.log("Image received");

    const buffer = Buffer.from(image, "base64");

    const {
      data: { text: ocrText },
    } = await Tesseract.recognize(buffer, "eng", {
      logger: (m) => console.log(m.status),
    });

    if (!ocrText || !ocrText.trim()) {
      return res.status(400).json({
        error: "OCR failed. No readable text found.",
      });
    }

    console.log("OCR successful");
    console.log("OCR TEXT START");
    console.log(ocrText);
    console.log("OCR TEXT END");

    /* ---------- PARSE ITEMS ---------- */
    const lines = ocrText
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    console.log("LINES:");
    console.log(lines);

    const items = [];

    for (let i = 0; i < lines.length - 1; i++) {
      const currentLine = lines[i].trim();
      const nextLine = lines[i + 1].trim();

      const lower = currentLine.toLowerCase();

      // Skip unwanted lines
      if (
        lower.includes("subtotal") ||
        lower.includes("total") ||
        lower.includes("cash") ||
        lower.includes("change") ||
        lower.includes("thank") ||
        lower.includes("tax") ||
        lower.includes("vat") ||
        lower.includes("amount") ||
        lower.includes("qty")
      ) {
        continue;
      }

      // Item name line (contains letters)
      if (/^[A-Za-z\s]+$/.test(currentLine)) {
        // Get last amount from next line
        const amountMatch = nextLine.match(/(\d+\.\d{3})\s*$/);

        if (amountMatch) {
          let price = parseFloat(amountMatch[1]);

          // Convert OCR values like 60.000 -> 60
          price = Math.round(price);

          items.push({
            item: currentLine,
            price,
          });

          console.log("FOUND ITEM:", currentLine, price);
        }
      }
    }

    const total = items.reduce(
      (sum, item) => sum + Number(item.price),
      0
    );

    console.log("Extracted Items:");
    console.log(items);

    console.log("Total:");
    console.log(total);

    res.json({
      success: true,
      items,
      total,
      extractedText: ocrText,
    });
  } catch (error) {
    console.error("Scan error:", error);

    res.status(500).json({
      success: false,
      error: "Failed to scan receipt",
    });
  }
});

module.exports = router;