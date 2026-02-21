import { BrowserRouter, Routes, Route } from "react-router-dom";
import WorkflowListPage from "./pages/WorkflowListPage";
import WorkflowBuilderPage from "./pages/WorkflowBuilderPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<WorkflowListPage />} />
        <Route path="/builder/:id?" element={<WorkflowBuilderPage />} />
      </Routes>
    </BrowserRouter>
  );
}
