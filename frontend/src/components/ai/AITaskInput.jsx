// AI task input.
import { useState } from "react";
export default function AITaskInput({ onSubmit }) {
  const [prompt, setPrompt] = useState("");
  return <form onSubmit={(e) => { e.preventDefault(); if (prompt.trim()) onSubmit?.(prompt.trim()); }} className="flex gap-2">
    <input className="flex-1 rounded-lg border border-blue-200 p-2 focus:border-blue-500 focus:ring-2 focus:ring-blue-200" value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Describe a task" />
    <button className="rounded bg-blue-600 px-4 py-2 text-white" type="submit">Generate</button>
  </form>;
}
