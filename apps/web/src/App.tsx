import { BrowserRouter, Route, Routes } from "react-router-dom";
import { ConsolePage } from "./pages/ConsolePage.js";
import { LandingPage } from "./pages/LandingPage.js";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/console" element={<ConsolePage />} />
      </Routes>
    </BrowserRouter>
  );
}
