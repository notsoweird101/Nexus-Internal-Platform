// Complete routeUtils.ts - Replace your existing file with this content

export function parseEvalRoute(segments: string[], allEvals?: any): {
  evalType: string;
  category?: string;
  toolId?: string;
  evalKey?: string;
  isFeature?: boolean;
} {
  const [evalType, category, maybeToolId, maybeEvalKey] = segments;
  
  let toolId, evalKey, isFeature = false;
  
  console.log('🔍 parseEvalRoute input check:', {
    segments,
    hasAllEvals: !!allEvals,
    allEvalsKeys: allEvals ? Object.keys(allEvals) : 'none',
    evalType,
    category,
    maybeToolId,
    maybeEvalKey
  });
  
  // Dynamic feature detection based on data structure
  if (allEvals && evalType && category && maybeToolId && maybeEvalKey) {
    // Check if evalType exists (might have different casing or structure)
    const evalTypeData = allEvals[evalType];
    console.log('📊 EvalType data check:', {
      evalType,
      evalTypeExists: !!evalTypeData,
      evalTypeKeys: evalTypeData ? Object.keys(evalTypeData) : 'none'
    });
    
    if (evalTypeData) {
      const categoryData = evalTypeData[category];
      console.log('📁 Category data check:', {
        category,
        categoryExists: !!categoryData,
        categoryKeys: categoryData ? Object.keys(categoryData) : 'none'
      });
      
      if (categoryData) {
        const toolData = categoryData[maybeToolId];
        console.log('🔧 Tool data check:', {
          maybeToolId,
          toolExists: !!toolData,
          toolHasFeatures: !!(toolData && toolData.features),
          toolFeatureKeys: (toolData && toolData.features) ? Object.keys(toolData.features) : 'none'
        });
        
        // Check if this tool has features and the evalKey matches a feature
        if (toolData?.features && toolData.features[maybeEvalKey]) {
          console.log('✅ Feature found! Setting up feature route');
          // This is a feature route: /analytics/evalType/category/toolId/featureId
          isFeature = true;
          toolId = maybeToolId;
          evalKey = maybeEvalKey;
        } else {
          console.log('❌ Feature not found, treating as tool route');
          // This is a tool route with extra segment that doesn't match a feature
          toolId = maybeToolId;
          evalKey = maybeToolId;
        }
      } else {
        console.log('❌ Category not found');
        toolId = maybeToolId;
        evalKey = maybeToolId;
      }
    } else {
      console.log('❌ EvalType not found');
      toolId = maybeToolId;
      evalKey = maybeToolId;
    }
  } else if (maybeToolId) {
    console.log('📝 Standard tool route (missing data or segments)');
    // Standard tool route: /analytics/evalType/category/toolId
    toolId = maybeToolId;
    evalKey = maybeToolId;
  }

  const result = {
    evalType,
    category,
    toolId,
    evalKey,
    isFeature,
  };

  console.log('🛣️ parseEvalRoute final result:', result);
  return result;
}

export function buildEvalRoute(evalType: string, category?: string, evalKey?: string): string {
  const parts = ['/Evals', encodeURIComponent(evalType)];
  if (category) parts.push(encodeURIComponent(category));
  if (evalKey) parts.push(encodeURIComponent(evalKey));
  return parts.join('/');
}

export function getEvalTypeFromRoute(evalType: string): string {
  // Use the evalType directly as the Firebase key
  // No more hardcoded mappings - completely dynamic
  return evalType;
}

export function formatEvalTypeName(evalType: string): string {
  // Completely dynamic formatting - no hardcoded cases
  return evalType
    .replace(/-/g, ' ')              // Replace hyphens with spaces
    .replace(/([A-Z])/g, ' $1')      // Add space before capital letters  
    .replace(/\b\w/g, l => l.toUpperCase()) // Capitalize first letter of each word
    .trim();                         // Remove extra spaces
}