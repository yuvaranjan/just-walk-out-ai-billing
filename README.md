# Just Walk Out — AI Automated Billing Demo

An interactive, zero-backend web application demonstrating how **Amazon Go's "Just Walk Out"** automated billing technology works using **Overhead Computer Vision + Smart Shelf Weight Sensor Fusion**.

- **Live Interactive Demo:** https://yuvaranjan.github.io/just-walk-out-ai-billing/
- **Source Repository:** https://github.com/yuvaranjan/just-walk-out-ai-billing

## Features
- **Smart Store Simulator:** Pick up or put back items across 6 smart shelves, observe real-time load-cell weight changes, and test edge cases (*Occluded Camera* & *Wrong-Shelf Put-Back*).
- **Live Camera AI (`TensorFlow.js` COCO-SSD):** Hold real classroom objects (water bottle, cup, smartphone, book, fruit, etc.) in front of your webcam or phone camera to trigger sensor-fused virtual cart billing locally in the browser.
- **How Amazon Go Works:** Embedded 32-second AI architecture explainer video and 4-stage visual pipeline breakdown.
- **Instant Digital Receipt:** Click **Walk Out Exit Gate** to generate an itemized receipt with `0.0s` checkout queue time.

## Tech Stack
- Pure HTML5, CSS3, and ES6 JavaScript (zero build step, ready for GitHub Pages)
- `@tensorflow/tfjs` + `@tensorflow-models/coco-ssd` (client-side inference)
- Web Audio API for subtle checkout feedback
