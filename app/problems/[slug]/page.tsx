import problemsData from "@/data/problems.json";
import detailsData from "@/data/details.json";
import solutionsData from "@/data/solutions.json";
import { notFound } from "next/navigation";
import type { Problem, RawProblemDetail, RawSolution, ProblemDetail } from "@/lib/types";
import ProblemWorkspace from "./ProblemWorkspace";

const allProblems = problemsData as Problem[];
const allRawDetails = detailsData as Record<string, RawProblemDetail>;
const allRawSolutions = solutionsData as RawSolution[];
const solutionMap = new Map(allRawSolutions.map((s) => [s.slug, s]));

// Normalize detail data
function normalizeDetail(slug: string): ProblemDetail | null {
  const raw = allRawDetails[slug];
  const solution = solutionMap.get(slug);
  const problem = allProblems.find((p) => p.slug === slug);

  if (!raw && !solution && !problem) return null;

  const examples = (raw?.examples || []).map((ex) => {
    const text = ex.example_text || "";
    const inputMatch = text.match(/Input:\s*([\s\S]*?)(?=Output:|$)/);
    const outputMatch = text.match(/Output:\s*([\s\S]*?)(?=Explanation:|$)/);
    const explanationMatch = text.match(/Explanation:\s*([\s\S]*)$/);
    return {
      input: inputMatch?.[1].trim() || text,
      output: outputMatch?.[1].trim() || "",
      explanation: explanationMatch?.[1].trim() || undefined,
    };
  });

  const approaches = (solution?.approaches || []).map((a) => ({
    name: a.name,
    intuition: a.idea,
    explanation: a.idea,
    timeComplexity: a.time,
    spaceComplexity: a.space,
    code: { java: a.java, python: a.python, cpp: a.cpp },
    pros: a.pros || [],
    cons: a.cons || [],
  }));

  // Try to extract starter code from snippets
  const snippets = raw?.snippets || {};
  let starterCode: { java: string; python: string; cpp: string } = { java: "", python: "", cpp: "" };
  if (snippets.python3) starterCode.python = snippets.python3;
  else if (snippets.python) starterCode.python = snippets.python;
  if (starterCode.python && /:\s*$/.test(starterCode.python)) {
    starterCode.python = "from __future__ import annotations\n\n"+starterCode.python.trimEnd()+"\n        pass\n";
  }
  if (snippets.java) starterCode.java = snippets.java;
  if (snippets.cpp) starterCode.cpp = snippets.cpp;

  return {
    slug,
    description: (raw?.description || "").replace(/^\s*(?:Example\s*\d+|Constraints):\s*$/gmi,"").trim(),
    examples,
    constraints: raw?.constraints || [],
    hints: raw?.hints || [],
    starterCode,
    approaches,
    solutionMarkdown: raw?.solutionsMarkdown,
  };
}

export default async function ProblemPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const problem = allProblems.find(item => item.slug === slug);
  if (!problem) notFound();
  const detail = normalizeDetail(slug);
  if (!detail) notFound();
  return <ProblemWorkspace key={slug} problem={problem} detail={detail} />;
}
