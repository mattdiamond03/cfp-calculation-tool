import { Link } from "@tanstack/react-router";
import "./calculator-navigation.css";

export function CalculatorNavigation() {
  return <nav className="calculator-navigation" aria-label="Kies uw warmtepomp">
    <Link to="/" activeProps={{ "aria-current": "page" }} activeOptions={{ exact: true }}>Hybride warmtepomp</Link>
    <Link to="/all-e" activeProps={{ "aria-current": "page" }}>All-E warmtepomp</Link>
  </nav>;
}