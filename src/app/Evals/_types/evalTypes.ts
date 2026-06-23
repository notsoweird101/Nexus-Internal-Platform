export type EvalType = string;
export type ToolCategory = string;
export type EvalCycle = string;

export type Tool = {
  id: string;
  name: string;
  category: ToolCategory;
  description: string;
  icon?: string;
  features: Record<string, ToolFeature>;
  recentEvalCycles: ToolEvalCycle[]; // Only tool-level stats
};

export type ToolFeature = {
  id: string;
  name: string;
  description: string;
  evalData: FeatureEvalCycle[]; // Per-feature history
};

export type ToolEvalCycle = {
  id: number; // tool-level uses 'id'
  success: number;
  failure: number;
  promptCount: number;
};

export type FeatureEvalCycle = {
  cycleId: number; // feature-level uses 'cycleId'
  success: number;
  failure: number;
  promptCount: number;
};

export type OpType = {
  id: string;
  name: string;
  description: string;
  recentEvalCycles: ToolEvalCycle[];
};

export type MiscEvalType = {
  id: string;
  name: string;
  description: string;
  recentEvalCycles: ToolEvalCycle[];
};
