// /_types/dataTypes.ts
import { EvalCycle } from './evalTypes';

export type SuccessFailData = {
  toolId?: string;
  opId?: string;
  featureId?: string;
  evalCycle: EvalCycle;
  successPercentage: number;
  failurePercentage: number;
};

export type ProductionData = {
  toolId?: string;
  opId?: string;
  featureId?: string;
  evalCycle: EvalCycle;
  promptCount: number;
};
