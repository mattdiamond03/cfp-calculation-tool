import { createFileRoute } from "@tanstack/react-router";
import AllECalculator from "../all-e/AllECalculator";

export const Route = createFileRoute("/all-e")({
  head: () => ({
    meta: [
      { title: "All-E besparingscalculator | Comfort Partners" },
      { name: "description", content: "Bereken uw geschatte besparing met een volledig elektrische warmtepomp voor ruimteverwarming en tapwater." },
      { property: "og:title", content: "All-E besparingscalculator | Comfort Partners" },
      { property: "og:description", content: "Vergelijk de jaarlijkse kosten van gas met een All-E warmtepomp, inclusief tapwater en huurverhoging." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@500;600&display=swap" }],
  }),
  component: AllECalculator,
});