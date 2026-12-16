import { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { Router, useLocation } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { LandingPage } from "./pages/LandingPage";
import DemoPage from "./pages/DemoPage";
import "./index.css";

// Keep navigation inside the file even when opened from a local folder.
function OfflineDemo() {
  const [path] = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [path]);
  return path === "/demo" ? <DemoPage authEnabled={false} /> : <LandingPage authEnabled={false} />;
}

createRoot(document.getElementById("root")!).render(
  <Router hook={memoryLocation().hook}><OfflineDemo /></Router>,
);
