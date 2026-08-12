import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";

import markup from "../calculator/markup.html?raw";
import initCalculator from "../calculator/calculator.js";
import "../calculator/calculator.css";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Besparingscalculator | Comfort Partners" },
      {
        name: "description",
        content:
          "Bereken direct je jaarlijkse energiebesparing met de Besparingscalculator van Comfort Partners.",
      },
      { property: "og:title", content: "Besparingscalculator | Comfort Partners" },
      {
        property: "og:description",
        content:
          "Bereken direct je jaarlijkse energiebesparing met de Besparingscalculator van Comfort Partners.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@500;600&display=swap",
      },
    ],
  }),
  component: CalculatorPage,
});

function CalculatorPage() {
  useEffect(() => {
    initCalculator();
  }, []);

  return <div dangerouslySetInnerHTML={{ __html: markup }} />;
}
