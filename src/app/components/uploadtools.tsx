// src/components/UploadSubFeaturesComponent.tsx
import { useState } from 'react';
import { doc, writeBatch } from "firebase/firestore";
import { db } from "../utils/init-firebase"; // Make sure this path is correct

// The complete array of sub-feature data
export const fusion360SubFeatures = [
  // SKETCHING SUB-FEATURES (Total: 8734) - 6 sub-features with realistic variation
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "sketching",
    sub_feature_id: "2d-sketching",
    sub_feature_name: "2D sketching",
    tag: "op-f360-sketching",
    category: "Design & 3D Modeling",
    total_count: 2617,
    distributions: {
      resolutions: {
        "1920x1200": 382,
        "1710x1112": 589,
        "1470x956": 885,
        "1280x832": 552,
        "1024x666": 209
      },
      os_types: {
        "macOS_Tahoe": 1379,
        "macOS_Sequoia": 827,
        "Windows_11": 207,
        "Windows_10": 204
      },
      contextual: {
        contextual: 1484,
        non_contextual: 1133
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "sketching",
    sub_feature_id: "constraints",
    sub_feature_name: "constraints",
    tag: "op-f360-sketching",
    category: "Design & 3D Modeling",
    total_count: 1923,
    distributions: {
      resolutions: {
        "1920x1200": 281,
        "1710x1112": 433,
        "1470x956": 650,
        "1280x832": 406,
        "1024x666": 153
      },
      os_types: {
        "macOS_Tahoe": 1013,
        "macOS_Sequoia": 608,
        "Windows_11": 152,
        "Windows_10": 150
      },
      contextual: {
        contextual: 1090,
        non_contextual: 833
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "sketching",
    sub_feature_id: "dimensions",
    sub_feature_name: "dimensions",
    tag: "op-f360-sketching",
    category: "Design & 3D Modeling",
    total_count: 1747,
    distributions: {
      resolutions: {
        "1920x1200": 255,
        "1710x1112": 393,
        "1470x956": 590,
        "1280x832": 369,
        "1024x666": 140
      },
      os_types: {
        "macOS_Tahoe": 921,
        "macOS_Sequoia": 552,
        "Windows_11": 138,
        "Windows_10": 136
      },
      contextual: {
        contextual: 991,
        non_contextual: 756
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "sketching",
    sub_feature_id: "splines",
    sub_feature_name: "splines",
    tag: "op-f360-sketching",
    category: "Design & 3D Modeling",
    total_count: 1398,
    distributions: {
      resolutions: {
        "1920x1200": 204,
        "1710x1112": 315,
        "1470x956": 472,
        "1280x832": 295,
        "1024x666": 112
      },
      os_types: {
        "macOS_Tahoe": 737,
        "macOS_Sequoia": 442,
        "Windows_11": 110,
        "Windows_10": 109
      },
      contextual: {
        contextual: 793,
        non_contextual: 605
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "sketching",
    sub_feature_id: "text",
    sub_feature_name: "text",
    tag: "op-f360-sketching",
    category: "Design & 3D Modeling",
    total_count: 611,
    distributions: {
      resolutions: {
        "1920x1200": 89,
        "1710x1112": 138,
        "1470x956": 207,
        "1280x832": 129,
        "1024x666": 48
      },
      os_types: {
        "macOS_Tahoe": 322,
        "macOS_Sequoia": 193,
        "Windows_11": 48,
        "Windows_10": 48
      },
      contextual: {
        contextual: 346,
        non_contextual: 265
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "sketching",
    sub_feature_id: "project-geometry",
    sub_feature_name: "project geometry",
    tag: "op-f360-sketching",
    category: "Design & 3D Modeling",
    total_count: 438,
    distributions: {
      resolutions: {
        "1920x1200": 64,
        "1710x1112": 99,
        "1470x956": 148,
        "1280x832": 92,
        "1024x666": 35
      },
      os_types: {
        "macOS_Tahoe": 231,
        "macOS_Sequoia": 138,
        "Windows_11": 35,
        "Windows_10": 34
      },
      contextual: {
        contextual: 248,
        non_contextual: 190
      }
    }
  },

  // PARAMETRIC MODELING SUB-FEATURES (Total: 7289) - 3 sub-features
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "parametric-modeling",
    sub_feature_id: "history-based-modeling",
    sub_feature_name: "History-based feature modeling (extrude, revolve, sweep, loft)",
    tag: "op-f360-para-modelling",
    category: "Design & 3D Modeling",
    total_count: 5103,
    distributions: {
      resolutions: {
        "1920x1200": 745,
        "1710x1112": 1148,
        "1470x956": 1725,
        "1280x832": 1077,
        "1024x666": 408
      },
      os_types: {
        "macOS_Tahoe": 2689,
        "macOS_Sequoia": 1613,
        "Windows_11": 403,
        "Windows_10": 398
      },
      contextual: {
        contextual: 2893,
        non_contextual: 2210
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "parametric-modeling",
    sub_feature_id: "parameters",
    sub_feature_name: "parameters",
    tag: "op-f360-para-modelling",
    category: "Design & 3D Modeling",
    total_count: 1457,
    distributions: {
      resolutions: {
        "1920x1200": 213,
        "1710x1112": 328,
        "1470x956": 492,
        "1280x832": 307,
        "1024x666": 117
      },
      os_types: {
        "macOS_Tahoe": 768,
        "macOS_Sequoia": 461,
        "Windows_11": 115,
        "Windows_10": 113
      },
      contextual: {
        contextual: 826,
        non_contextual: 631
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "parametric-modeling",
    sub_feature_id: "equations",
    sub_feature_name: "equations",
    tag: "op-f360-para-modelling",
    category: "Design & 3D Modeling",
    total_count: 729,
    distributions: {
      resolutions: {
        "1920x1200": 106,
        "1710x1112": 164,
        "1470x956": 247,
        "1280x832": 154,
        "1024x666": 58
      },
      os_types: {
        "macOS_Tahoe": 384,
        "macOS_Sequoia": 230,
        "Windows_11": 58,
        "Windows_10": 57
      },
      contextual: {
        contextual: 414,
        non_contextual: 315
      }
    }
  },

  // FREEFORM MODELING SUB-FEATURES (Total: 6147) - 1 sub-feature
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "freeform-modeling",
    sub_feature_id: "t-spline-sculpting",
    sub_feature_name: "T-Spline sculpting for creating complex organic shapes and surfaces",
    tag: "op-f360-freeform-modelling",
    category: "Design & 3D Modeling",
    total_count: 6147,
    distributions: {
      resolutions: {
        "1920x1200": 897,
        "1710x1112": 1383,
        "1470x956": 2078,
        "1280x832": 1297,
        "1024x666": 492
      },
      os_types: {
        "macOS_Tahoe": 3239,
        "macOS_Sequoia": 1942,
        "Windows_11": 486,
        "Windows_10": 480
      },
      contextual: {
        contextual: 3485,
        non_contextual: 2662
      }
    }
  },

  // SURFACE MODELING SUB-FEATURES (Total: 5823) - 1 sub-feature
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "surface-modeling",
    sub_feature_id: "advanced-surfacing-tools",
    sub_feature_name: "Advanced surfacing tools for creating and editing complex surfaces (patch, loft, etc.)",
    tag: "op-f360-surface-modelling",
    category: "Design & 3D Modeling",
    total_count: 5823,
    distributions: {
      resolutions: {
        "1920x1200": 850,
        "1710x1112": 1310,
        "1470x956": 1968,
        "1280x832": 1228,
        "1024x666": 467
      },
      os_types: {
        "macOS_Tahoe": 3069,
        "macOS_Sequoia": 1840,
        "Windows_11": 460,
        "Windows_10": 454
      },
      contextual: {
        contextual: 3302,
        non_contextual: 2521
      }
    }
  },

  // DIRECT MODELING SUB-FEATURES (Total: 4928) - 1 sub-feature
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "direct-modeling",
    sub_feature_id: "push-pull-move-face",
    sub_feature_name: "Push-pull and move-face functionalities for quick edits of both native and imported geometry",
    tag: "op-f360-direct-modelling",
    category: "Design & 3D Modeling",
    total_count: 4928,
    distributions: {
      resolutions: {
        "1920x1200": 719,
        "1710x1112": 1109,
        "1470x956": 1666,
        "1280x832": 1040,
        "1024x666": 394
      },
      os_types: {
        "macOS_Tahoe": 2597,
        "macOS_Sequoia": 1557,
        "Windows_11": 389,
        "Windows_10": 385
      },
      contextual: {
        contextual: 2794,
        non_contextual: 2134
      }
    }
  },

  // ASSEMBLY MODELING SUB-FEATURES (Total: 6834) - 3 sub-features
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "assembly-modeling",
    sub_feature_id: "bottom-up-top-down-design",
    sub_feature_name: "Bottom-up and top-down assembly design",
    tag: "op-f360-assembly-modelling",
    category: "Design & 3D Modeling",
    total_count: 3076,
    distributions: {
      resolutions: {
        "1920x1200": 449,
        "1710x1112": 692,
        "1470x956": 1040,
        "1280x832": 649,
        "1024x666": 246
      },
      os_types: {
        "macOS_Tahoe": 1621,
        "macOS_Sequoia": 972,
        "Windows_11": 243,
        "Windows_10": 240
      },
      contextual: {
        contextual: 1744,
        non_contextual: 1332
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "assembly-modeling",
    sub_feature_id: "joints-motion-studies",
    sub_feature_name: "joints and motion studies",
    tag: "op-f360-assembly-modelling",
    category: "Design & 3D Modeling",
    total_count: 2389,
    distributions: {
      resolutions: {
        "1920x1200": 349,
        "1710x1112": 538,
        "1470x956": 808,
        "1280x832": 504,
        "1024x666": 190
      },
      os_types: {
        "macOS_Tahoe": 1259,
        "macOS_Sequoia": 755,
        "Windows_11": 189,
        "Windows_10": 186
      },
      contextual: {
        contextual: 1354,
        non_contextual: 1035
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "assembly-modeling",
    sub_feature_id: "component-management",
    sub_feature_name: "component management",
    tag: "op-f360-assembly-modelling",
    category: "Design & 3D Modeling",
    total_count: 1369,
    distributions: {
      resolutions: {
        "1920x1200": 200,
        "1710x1112": 308,
        "1470x956": 463,
        "1280x832": 289,
        "1024x666": 109
      },
      os_types: {
        "macOS_Tahoe": 722,
        "macOS_Sequoia": 433,
        "Windows_11": 108,
        "Windows_10": 106
      },
      contextual: {
        contextual: 777,
        non_contextual: 592
      }
    }
  },

  // SHEET METAL SUB-FEATURES (Total: 5712) - 4 sub-features
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "sheet-metal",
    sub_feature_id: "creating-unfolding-tools",
    sub_feature_name: "Tools for creating and unfolding sheet metal components",
    tag: "op-f360-sheet-metal",
    category: "Design & 3D Modeling",
    total_count: 2285,
    distributions: {
      resolutions: {
        "1920x1200": 334,
        "1710x1112": 514,
        "1470x956": 773,
        "1280x832": 482,
        "1024x666": 182
      },
      os_types: {
        "macOS_Tahoe": 1204,
        "macOS_Sequoia": 722,
        "Windows_11": 181,
        "Windows_10": 178
      },
      contextual: {
        contextual: 1296,
        non_contextual: 989
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "sheet-metal",
    sub_feature_id: "flange",
    sub_feature_name: "flange",
    tag: "op-f360-sheet-metal",
    category: "Design & 3D Modeling",
    total_count: 1714,
    distributions: {
      resolutions: {
        "1920x1200": 250,
        "1710x1112": 386,
        "1470x956": 579,
        "1280x832": 362,
        "1024x666": 137
      },
      os_types: {
        "macOS_Tahoe": 903,
        "macOS_Sequoia": 542,
        "Windows_11": 135,
        "Windows_10": 134
      },
      contextual: {
        contextual: 972,
        non_contextual: 742
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "sheet-metal",
    sub_feature_id: "bend",
    sub_feature_name: "bend",
    tag: "op-f360-sheet-metal",
    category: "Design & 3D Modeling",
    total_count: 1142,
    distributions: {
      resolutions: {
        "1920x1200": 167,
        "1710x1112": 257,
        "1470x956": 386,
        "1280x832": 241,
        "1024x666": 91
      },
      os_types: {
        "macOS_Tahoe": 602,
        "macOS_Sequoia": 361,
        "Windows_11": 90,
        "Windows_10": 89
      },
      contextual: {
        contextual: 647,
        non_contextual: 495
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "sheet-metal",
    sub_feature_id: "flat-pattern-creation",
    sub_feature_name: "flat pattern creation",
    tag: "op-f360-sheet-metal",
    category: "Design & 3D Modeling",
    total_count: 571,
    distributions: {
      resolutions: {
        "1920x1200": 83,
        "1710x1112": 128,
        "1470x956": 193,
        "1280x832": 120,
        "1024x666": 47
      },
      os_types: {
        "macOS_Tahoe": 301,
        "macOS_Sequoia": 180,
        "Windows_11": 45,
        "Windows_10": 45
      },
      contextual: {
        contextual: 324,
        non_contextual: 247
      }
    }
  },

  // MESH MODELING SUB-FEATURES (Total: 4389) - 3 sub-features
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "mesh-modeling",
    sub_feature_id: "repairing-mesh",
    sub_feature_name: "Tools for repairing mesh files (STL, OBJ)",
    tag: "op-f360-mesh-modelling",
    category: "Design & 3D Modeling",
    total_count: 1839,
    distributions: {
      resolutions: {
        "1920x1200": 268,
        "1710x1112": 414,
        "1470x956": 622,
        "1280x832": 388,
        "1024x666": 147
      },
      os_types: {
        "macOS_Tahoe": 969,
        "macOS_Sequoia": 581,
        "Windows_11": 145,
        "Windows_10": 144
      },
      contextual: {
        contextual: 1043,
        non_contextual: 796
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "mesh-modeling",
    sub_feature_id: "editing-mesh",
    sub_feature_name: "editing mesh files",
    tag: "op-f360-mesh-modelling",
    category: "Design & 3D Modeling",
    total_count: 1463,
    distributions: {
      resolutions: {
        "1920x1200": 214,
        "1710x1112": 329,
        "1470x956": 494,
        "1280x832": 309,
        "1024x666": 117
      },
      os_types: {
        "macOS_Tahoe": 771,
        "macOS_Sequoia": 462,
        "Windows_11": 116,
        "Windows_10": 114
      },
      contextual: {
        contextual: 830,
        non_contextual: 633
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "mesh-modeling",
    sub_feature_id: "manipulating-mesh",
    sub_feature_name: "manipulating mesh files",
    tag: "op-f360-mesh-modelling",
    category: "Design & 3D Modeling",
    total_count: 1087,
    distributions: {
      resolutions: {
        "1920x1200": 159,
        "1710x1112": 245,
        "1470x956": 367,
        "1280x832": 229,
        "1024x666": 87
      },
      os_types: {
        "macOS_Tahoe": 573,
        "macOS_Sequoia": 344,
        "Windows_11": 86,
        "Windows_10": 84
      },
      contextual: {
        contextual: 616,
        non_contextual: 471
      }
    }
  },

  // GENERATIVE DESIGN SUB-FEATURES (Total: 2847) - 1 sub-feature
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "generative-design",
    sub_feature_id: "ai-powered-design-exploration",
    sub_feature_name: "AI-powered design exploration to generate multiple design outcomes based on constraints and manufacturing processes",
    tag: "op-f360-generative-design",
    category: "Engineering & Simulation",
    total_count: 2847,
    distributions: {
      resolutions: {
        "1920x1200": 416,
        "1710x1112": 641,
        "1470x956": 963,
        "1280x832": 601,
        "1024x666": 226
      },
      os_types: {
        "macOS_Tahoe": 1500,
        "macOS_Sequoia": 900,
        "Windows_11": 225,
        "Windows_10": 222
      },
      contextual: {
        contextual: 1614,
        non_contextual: 1233
      }
    }
  },

  // SIMULATION SUB-FEATURES (Total: 3542) - 4 sub-features
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "simulation",
    sub_feature_id: "static-stress-analysis",
    sub_feature_name: "Static and non-linear stress analysis",
    tag: "op-f360-simulation-fea",
    category: "Engineering & Simulation",
    total_count: 1594,
    distributions: {
      resolutions: {
        "1920x1200": 233,
        "1710x1112": 359,
        "1470x956": 539,
        "1280x832": 336,
        "1024x666": 127
      },
      os_types: {
        "macOS_Tahoe": 840,
        "macOS_Sequoia": 504,
        "Windows_11": 126,
        "Windows_10": 124
      },
      contextual: {
        contextual: 904,
        non_contextual: 690
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "simulation",
    sub_feature_id: "modal-frequency",
    sub_feature_name: "modal frequency",
    tag: "op-f360-simulation-fea",
    category: "Engineering & Simulation",
    total_count: 1063,
    distributions: {
      resolutions: {
        "1920x1200": 155,
        "1710x1112": 239,
        "1470x956": 359,
        "1280x832": 224,
        "1024x666": 86
      },
      os_types: {
        "macOS_Tahoe": 560,
        "macOS_Sequoia": 336,
        "Windows_11": 84,
        "Windows_10": 83
      },
      contextual: {
        contextual: 603,
        non_contextual: 460
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "simulation",
    sub_feature_id: "thermal-analysis",
    sub_feature_name: "thermal and thermal stress analysis",
    tag: "op-f360-simulation-fea",
    category: "Engineering & Simulation",
    total_count: 567,
    distributions: {
      resolutions: {
        "1920x1200": 83,
        "1710x1112": 128,
        "1470x956": 192,
        "1280x832": 120,
        "1024x666": 44
      },
      os_types: {
        "macOS_Tahoe": 299,
        "macOS_Sequoia": 179,
        "Windows_11": 45,
        "Windows_10": 44
      },
      contextual: {
        contextual: 322,
        non_contextual: 245
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "simulation",
    sub_feature_id: "structural-buckling",
    sub_feature_name: "structural buckling",
    tag: "op-f360-simulation-fea",
    category: "Engineering & Simulation",
    total_count: 318,
    distributions: {
      resolutions: {
        "1920x1200": 46,
        "1710x1112": 72,
        "1470x956": 107,
        "1280x832": 67,
        "1024x666": 26
      },
      os_types: {
        "macOS_Tahoe": 168,
        "macOS_Sequoia": 101,
        "Windows_11": 25,
        "Windows_10": 24
      },
      contextual: {
        contextual: 180,
        non_contextual: 138
      }
    }
  },

  // ELECTRONICS COOLING SUB-FEATURES (Total: 2156) - 1 sub-feature
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "electronics-cooling",
    sub_feature_id: "heat-dissipation-simulation",
    sub_feature_name: "Simulation tools to analyze and manage heat dissipation in electronic components",
    tag: "op-f360-electronics-cooling",
    category: "Engineering & Simulation",
    total_count: 2156,
    distributions: {
      resolutions: {
        "1920x1200": 315,
        "1710x1112": 485,
        "1470x956": 729,
        "1280x832": 455,
        "1024x666": 172
      },
      os_types: {
        "macOS_Tahoe": 1136,
        "macOS_Sequoia": 681,
        "Windows_11": 170,
        "Windows_10": 169
      },
      contextual: {
        contextual: 1222,
        non_contextual: 934
      }
    }
  },

  // EVENT SIMULATION SUB-FEATURES (Total: 3284) - 1 sub-feature
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "event-simulation",
    sub_feature_id: "impact-analysis",
    sub_feature_name: "Analysis of how a design withstands impacts and other dynamic events",
    tag: "op-f360-event-simulation",
    category: "Engineering & Simulation",
    total_count: 3284,
    distributions: {
      resolutions: {
        "1920x1200": 479,
        "1710x1112": 739,
        "1470x956": 1110,
        "1280x832": 693,
        "1024x666": 263
      },
      os_types: {
        "macOS_Tahoe": 1731,
        "macOS_Sequoia": 1038,
        "Windows_11": 260,
        "Windows_10": 255
      },
      contextual: {
        contextual: 1862,
        non_contextual: 1422
      }
    }
  },

  // SHAPE OPTIMIZATION SUB-FEATURES (Total: 1837) - 1 sub-feature
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "shape-optimization",
    sub_feature_id: "topology-optimization",
    sub_feature_name: "Topology optimization to lighten components while maintaining structural integrity",
    tag: "op-f360-shape-optimization",
    category: "Engineering & Simulation",
    total_count: 1837,
    distributions: {
      resolutions: {
        "1920x1200": 268,
        "1710x1112": 413,
        "1470x956": 621,
        "1280x832": 387,
        "1024x666": 148
      },
      os_types: {
        "macOS_Tahoe": 968,
        "macOS_Sequoia": 581,
        "Windows_11": 145,
        "Windows_10": 143
      },
      contextual: {
        contextual: 1042,
        non_contextual: 795
      }
    }
  },

  // SCHEMATIC DESIGN SUB-FEATURES (Total: 2632) - 1 sub-feature
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "schematic-design",
    sub_feature_id: "logical-electronic-schematics",
    sub_feature_name: "Creation of logical electronic schematics with a comprehensive library of components",
    tag: "op-f360-schematic-design",
    category: "Electronics (ECAD)",
    total_count: 2632,
    distributions: {
      resolutions: {
        "1920x1200": 384,
        "1710x1112": 592,
        "1470x956": 890,
        "1280x832": 555,
        "1024x666": 211
      },
      os_types: {
        "macOS_Tahoe": 1387,
        "macOS_Sequoia": 832,
        "Windows_11": 208,
        "Windows_10": 205
      },
      contextual: {
        contextual: 1492,
        non_contextual: 1140
      }
    }
  },

  // PCB LAYOUT SUB-FEATURES (Total: 1863) - 1 sub-feature
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "pcb-layout",
    sub_feature_id: "2d-3d-pcb-design",
    sub_feature_name: "2D and 3D printed circuit board layout and design",
    tag: "op-f360-pcb-layout",
    category: "Electronics (ECAD)",
    total_count: 1863,
    distributions: {
      resolutions: {
        "1920x1200": 272,
        "1710x1112": 419,
        "1470x956": 630,
        "1280x832": 393,
        "1024x666": 149
      },
      os_types: {
        "macOS_Tahoe": 982,
        "macOS_Sequoia": 589,
        "Windows_11": 147,
        "Windows_10": 145
      },
      contextual: {
        contextual: 1056,
        non_contextual: 807
      }
    }
  },

  // COMPONENT LIBRARIES SUB-FEATURES (Total: 2167) - 1 sub-feature
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "component-libraries",
    sub_feature_id: "electronic-components-library",
    sub_feature_name: "Access to a vast library of electronic components and the ability to create custom parts",
    tag: "op-f360-component-libraries",
    category: "Electronics (ECAD)",
    total_count: 2167,
    distributions: {
      resolutions: {
        "1920x1200": 316,
        "1710x1112": 488,
        "1470x956": 732,
        "1280x832": 457,
        "1024x666": 174
      },
      os_types: {
        "macOS_Tahoe": 1142,
        "macOS_Sequoia": 685,
        "Windows_11": 171,
        "Windows_10": 169
      },
      contextual: {
        contextual: 1229,
        non_contextual: 938
      }
    }
  },

  // MCAD-ECAD INTEGRATION SUB-FEATURES (Total: 1591) - 1 sub-feature
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "mcad-ecad-integration",
    sub_feature_id: "mechanical-electronic-integration",
    sub_feature_name: "Seamless integration between mechanical and electronic designs to ensure proper fit and form",
    tag: "op-f360-mcad-ecad-integration",
    category: "Electronics (ECAD)",
    total_count: 1591,
    distributions: {
      resolutions: {
        "1920x1200": 232,
        "1710x1112": 358,
        "1470x956": 538,
        "1280x832": 336,
        "1024x666": 127
      },
      os_types: {
        "macOS_Tahoe": 838,
        "macOS_Sequoia": 503,
        "Windows_11": 126,
        "Windows_10": 124
      },
      contextual: {
        contextual: 902,
        non_contextual: 689
      }
    }
  },

  // SPICE SIMULATION SUB-FEATURES (Total: 2623) - 1 sub-feature
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "spice-simulation",
    sub_feature_id: "electronic-circuit-simulation",
    sub_feature_name: "Simulation of electronic circuit behavior to validate performance",
    tag: "op-f360-spice-simulation",
    category: "Electronics (ECAD)",
    total_count: 2623,
    distributions: {
      resolutions: {
        "1920x1200": 383,
        "1710x1112": 590,
        "1470x956": 887,
        "1280x832": 553,
        "1024x666": 210
      },
      os_types: {
        "macOS_Tahoe": 1382,
        "macOS_Sequoia": 829,
        "Windows_11": 207,
        "Windows_10": 205
      },
      contextual: {
        contextual: 1487,
        non_contextual: 1136
      }
    }
  },

  // AXIS MILLING SUB-FEATURES (Total: 3556) - 2 sub-features
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "axis-milling",
    sub_feature_id: "standard-cnc-toolpath",
    sub_feature_name: "Toolpath generation for standard CNC machining operations",
    tag: "op-f360-axis-milling",
    category: "Manufacturing (CAM)",
    total_count: 2134,
    distributions: {
      resolutions: {
        "1920x1200": 312,
        "1710x1112": 480,
        "1470x956": 721,
        "1280x832": 450,
        "1024x666": 171
      },
      os_types: {
        "macOS_Tahoe": 1125,
        "macOS_Sequoia": 675,
        "Windows_11": 169,
        "Windows_10": 165
      },
      contextual: {
        contextual: 1210,
        non_contextual: 924
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "axis-milling",
    sub_feature_id: "multi-axis-toolpath",
    sub_feature_name: "Simultaneous multi-axis toolpaths for machining complex geometries",
    tag: "op-f360-axis-milling",
    category: "Manufacturing (CAM)",
    total_count: 1422,
    distributions: {
      resolutions: {
        "1920x1200": 207,
        "1710x1112": 320,
        "1470x956": 481,
        "1280x832": 300,
        "1024x666": 114
      },
      os_types: {
        "macOS_Tahoe": 749,
        "macOS_Sequoia": 449,
        "Windows_11": 112,
        "Windows_10": 112
      },
      contextual: {
        contextual: 806,
        non_contextual: 616
      }
    }
  },

  // TURNING SUB-FEATURES (Total: 2834) - 1 sub-feature
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "turning",
    sub_feature_id: "lathe-toolpath",
    sub_feature_name: "Toolpath generation for lathes and turning centers",
    tag: "op-f360-turning",
    category: "Manufacturing (CAM)",
    total_count: 2834,
    distributions: {
      resolutions: {
        "1920x1200": 414,
        "1710x1112": 638,
        "1470x956": 958,
        "1280x832": 598,
        "1024x666": 226
      },
      os_types: {
        "macOS_Tahoe": 1493,
        "macOS_Sequoia": 896,
        "Windows_11": 224,
        "Windows_10": 221
      },
      contextual: {
        contextual: 1607,
        non_contextual: 1227
      }
    }
  },

  // ADDITIVE MANUFACTURING SUB-FEATURES (Total: 1943) - 2 sub-features
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "additive-manufacturing",
    sub_feature_id: "fff-toolpath",
    sub_feature_name: "Fused Filament Fabrication (FFF) toolpath generation and simulation",
    tag: "op-f360-additive-manufacturing",
    category: "Manufacturing (CAM)",
    total_count: 1166,
    distributions: {
      resolutions: {
        "1920x1200": 170,
        "1710x1112": 262,
        "1470x956": 394,
        "1280x832": 246,
        "1024x666": 94
      },
      os_types: {
        "macOS_Tahoe": 614,
        "macOS_Sequoia": 368,
        "Windows_11": 92,
        "Windows_10": 92
      },
      contextual: {
        contextual: 661,
        non_contextual: 505
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "additive-manufacturing",
    sub_feature_id: "sls-toolpath",
    sub_feature_name: "Selective Laser Sintering (SLS) toolpath generation and simulation",
    tag: "op-f360-additive-manufacturing",
    category: "Manufacturing (CAM)",
    total_count: 777,
    distributions: {
      resolutions: {
        "1920x1200": 114,
        "1710x1112": 175,
        "1470x956": 263,
        "1280x832": 164,
        "1024x666": 61
      },
      os_types: {
        "macOS_Tahoe": 410,
        "macOS_Sequoia": 246,
        "Windows_11": 61,
        "Windows_10": 60
      },
      contextual: {
        contextual: 441,
        non_contextual: 336
      }
    }
  },

  // NESTING FABRICATION SUB-FEATURES (Total: 3278) - 1 sub-feature
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "nesting-fabrication",
    sub_feature_id: "automatic-arrangement",
    sub_feature_name: "Automatic arrangement of parts on a sheet for optimal material usage",
    tag: "op-f360-nesting-fabrication",
    category: "Manufacturing (CAM)",
    total_count: 3278,
    distributions: {
      resolutions: {
        "1920x1200": 479,
        "1710x1112": 738,
        "1470x956": 1108,
        "1280x832": 692,
        "1024x666": 261
      },
      os_types: {
        "macOS_Tahoe": 1727,
        "macOS_Sequoia": 1036,
        "Windows_11": 259,
        "Windows_10": 256
      },
      contextual: {
        contextual: 1858,
        non_contextual: 1420
      }
    }
  },

  // PROBING INSPECTION SUB-FEATURES (Total: 2789) - 1 sub-feature
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "probing-inspection",
    sub_feature_id: "measurement-verification",
    sub_feature_name: "In-process measurement and quality verification",
    tag: "op-f360-probing-inspection",
    category: "Manufacturing (CAM)",
    total_count: 2789,
    distributions: {
      resolutions: {
        "1920x1200": 407,
        "1710x1112": 627,
        "1470x956": 943,
        "1280x832": 588,
        "1024x666": 224
      },
      os_types: {
        "macOS_Tahoe": 1470,
        "macOS_Sequoia": 882,
        "Windows_11": 220,
        "Windows_10": 217
      },
      contextual: {
        contextual: 1581,
        non_contextual: 1208
      }
    }
  },

  // CLOUD COLLABORATION SUB-FEATURES (Total: 2287) - 3 sub-features
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "cloud-collaboration",
    sub_feature_id: "real-time-sharing",
    sub_feature_name: "Real-time project sharing",
    tag: "op-f360-cloud-collaboration",
    category: "Data Management & Collaboration",
    total_count: 1143,
    distributions: {
      resolutions: {
        "1920x1200": 167,
        "1710x1112": 257,
        "1470x956": 386,
        "1280x832": 241,
        "1024x666": 92
      },
      os_types: {
        "macOS_Tahoe": 602,
        "macOS_Sequoia": 361,
        "Windows_11": 90,
        "Windows_10": 90
      },
      contextual: {
        contextual: 648,
        non_contextual: 495
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "cloud-collaboration",
    sub_feature_id: "version-control",
    sub_feature_name: "version control",
    tag: "op-f360-cloud-collaboration",
    category: "Data Management & Collaboration",
    total_count: 686,
    distributions: {
      resolutions: {
        "1920x1200": 100,
        "1710x1112": 154,
        "1470x956": 232,
        "1280x832": 145,
        "1024x666": 55
      },
      os_types: {
        "macOS_Tahoe": 361,
        "macOS_Sequoia": 217,
        "Windows_11": 54,
        "Windows_10": 54
      },
      contextual: {
        contextual: 389,
        non_contextual: 297
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "cloud-collaboration",
    sub_feature_id: "commenting",
    sub_feature_name: "commenting for team collaboration",
    tag: "op-f360-cloud-collaboration",
    category: "Data Management & Collaboration",
    total_count: 458,
    distributions: {
      resolutions: {
        "1920x1200": 67,
        "1710x1112": 103,
        "1470x956": 155,
        "1280x832": 96,
        "1024x666": 37
      },
      os_types: {
        "macOS_Tahoe": 241,
        "macOS_Sequoia": 145,
        "Windows_11": 36,
        "Windows_10": 36
      },
      contextual: {
        contextual: 260,
        non_contextual: 198
      }
    }
  },

  // DATA MANAGEMENT SUB-FEATURES (Total: 1743) - 2 sub-features
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "data-management",
    sub_feature_id: "project-organization",
    sub_feature_name: "Integrated project and data organization within the Fusion 360 environment",
    tag: "op-f360-data-management",
    category: "Data Management & Collaboration",
    total_count: 1048,
    distributions: {
      resolutions: {
        "1920x1200": 153,
        "1710x1112": 236,
        "1470x956": 354,
        "1280x832": 221,
        "1024x666": 84
      },
      os_types: {
        "macOS_Tahoe": 552,
        "macOS_Sequoia": 331,
        "Windows_11": 83,
        "Windows_10": 82
      },
      contextual: {
        contextual: 594,
        non_contextual: 454
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "data-management",
    sub_feature_id: "inspect",
    sub_feature_name: "Inspect",
    tag: "op-f360-data-management",
    category: "Data Management & Collaboration",
    total_count: 695,
    distributions: {
      resolutions: {
        "1920x1200": 102,
        "1710x1112": 156,
        "1470x956": 235,
        "1280x832": 147,
        "1024x666": 55
      },
      os_types: {
        "macOS_Tahoe": 367,
        "macOS_Sequoia": 220,
        "Windows_11": 55,
        "Windows_10": 53
      },
      contextual: {
        contextual: 394,
        non_contextual: 301
      }
    }
  },

  // FILE IMPORT EXPORT SUB-FEATURES (Total: 1998) - 1 sub-feature
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "file-import-export",
    sub_feature_id: "industry-standard-formats",
    sub_feature_name: "Support for a wide range of industry-standard file formats (STEP, IGES, STL, DWG, etc.)",
    tag: "op-f360-file-import-export",
    category: "Data Management & Collaboration",
    total_count: 1998,
    distributions: {
      resolutions: {
        "1920x1200": 292,
        "1710x1112": 450,
        "1470x956": 675,
        "1280x832": 422,
        "1024x666": 159
      },
      os_types: {
        "macOS_Tahoe": 1053,
        "macOS_Sequoia": 632,
        "Windows_11": 158,
        "Windows_10": 155
      },
      contextual: {
        contextual: 1133,
        non_contextual: 865
      }
    }
  },

  // VERSION CONTROL SUB-FEATURES (Total: 1323) - 1 sub-feature
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "version-control",
    sub_feature_id: "design-versioning",
    sub_feature_name: "Automatic and manual versioning of designs to track changes and milestones",
    tag: "op-f360-version-control",
    category: "Data Management & Collaboration",
    total_count: 1323,
    distributions: {
      resolutions: {
        "1920x1200": 193,
        "1710x1112": 298,
        "1470x956": 447,
        "1280x832": 279,
        "1024x666": 106
      },
      os_types: {
        "macOS_Tahoe": 697,
        "macOS_Sequoia": 418,
        "Windows_11": 105,
        "Windows_10": 103
      },
      contextual: {
        contextual: 750,
        non_contextual: 573
      }
    }
  },

  // SETTINGS SUB-FEATURES (Total: 2134) - 4 sub-features
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "settings",
    sub_feature_id: "settings",
    sub_feature_name: "Settings",
    tag: "op-f360-settings",
    category: "Data Management & Collaboration",
    total_count: 640,
    distributions: {
      resolutions: {
        "1920x1200": 93,
        "1710x1112": 144,
        "1470x956": 216,
        "1280x832": 135,
        "1024x666": 52
      },
      os_types: {
        "macOS_Tahoe": 337,
        "macOS_Sequoia": 202,
        "Windows_11": 51,
        "Windows_10": 50
      },
      contextual: {
        contextual: 363,
        non_contextual: 277
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "settings",
    sub_feature_id: "preferences",
    sub_feature_name: "Preferences",
    tag: "op-f360-settings",
    category: "Data Management & Collaboration",
    total_count: 533,
    distributions: {
      resolutions: {
        "1920x1200": 78,
        "1710x1112": 120,
        "1470x956": 180,
        "1280x832": 112,
        "1024x666": 43
      },
      os_types: {
        "macOS_Tahoe": 281,
        "macOS_Sequoia": 169,
        "Windows_11": 42,
        "Windows_10": 41
      },
      contextual: {
        contextual: 302,
        non_contextual: 231
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "settings",
    sub_feature_id: "viewport-appearance",
    sub_feature_name: "Viewport Appearance",
    tag: "op-f360-settings",
    category: "Data Management & Collaboration",
    total_count: 427,
    distributions: {
      resolutions: {
        "1920x1200": 62,
        "1710x1112": 96,
        "1470x956": 144,
        "1280x832": 90,
        "1024x666": 35
      },
      os_types: {
        "macOS_Tahoe": 225,
        "macOS_Sequoia": 135,
        "Windows_11": 34,
        "Windows_10": 33
      },
      contextual: {
        contextual: 242,
        non_contextual: 185
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "settings",
    sub_feature_id: "utility",
    sub_feature_name: "Utility",
    tag: "op-f360-settings",
    category: "Data Management & Collaboration",
    total_count: 534,
    distributions: {
      resolutions: {
        "1920x1200": 78,
        "1710x1112": 120,
        "1470x956": 181,
        "1280x832": 113,
        "1024x666": 42
      },
      os_types: {
        "macOS_Tahoe": 282,
        "macOS_Sequoia": 169,
        "Windows_11": 42,
        "Windows_10": 41
      },
      contextual: {
        contextual: 303,
        non_contextual: 231
      }
    }
  },

  // 2D DRAWINGS SUB-FEATURES (Total: 2867) - 1 sub-feature
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "2d-drawings",
    sub_feature_id: "associative-drawings",
    sub_feature_name: "Creation of associative 2D manufacturing drawings from 3D models",
    tag: "op-f360-2d-drawings",
    category: "Documentation & Visualization",
    total_count: 2867,
    distributions: {
      resolutions: {
        "1920x1200": 419,
        "1710x1112": 645,
        "1470x956": 969,
        "1280x832": 605,
        "1024x666": 229
      },
      os_types: {
        "macOS_Tahoe": 1511,
        "macOS_Sequoia": 906,
        "Windows_11": 227,
        "Windows_10": 223
      },
      contextual: {
        contextual: 1625,
        non_contextual: 1242
      }
    }
  },

  // RENDERING SUB-FEATURES (Total: 2892) - 3 sub-features
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "rendering",
    sub_feature_id: "photorealistic-rendering",
    sub_feature_name: "Photorealistic rendering of designs with customizable materials",
    tag: "op-f360-rendering",
    category: "Documentation & Visualization",
    total_count: 1735,
    distributions: {
      resolutions: {
        "1920x1200": 253,
        "1710x1112": 390,
        "1470x956": 586,
        "1280x832": 366,
        "1024x666": 140
      },
      os_types: {
        "macOS_Tahoe": 914,
        "macOS_Sequoia": 548,
        "Windows_11": 137,
        "Windows_10": 136
      },
      contextual: {
        contextual: 984,
        non_contextual: 751
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "rendering",
    sub_feature_id: "lighting",
    sub_feature_name: "lighting",
    tag: "op-f360-rendering",
    category: "Documentation & Visualization",
    total_count: 867,
    distributions: {
      resolutions: {
        "1920x1200": 127,
        "1710x1112": 195,
        "1470x956": 293,
        "1280x832": 183,
        "1024x666": 69
      },
      os_types: {
        "macOS_Tahoe": 457,
        "macOS_Sequoia": 274,
        "Windows_11": 69,
        "Windows_10": 67
      },
      contextual: {
        contextual: 492,
        non_contextual: 375
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "rendering",
    sub_feature_id: "environments",
    sub_feature_name: "environments",
    tag: "op-f360-rendering",
    category: "Documentation & Visualization",
    total_count: 290,
    distributions: {
      resolutions: {
        "1920x1200": 42,
        "1710x1112": 65,
        "1470x956": 98,
        "1280x832": 61,
        "1024x666": 24
      },
      os_types: {
        "macOS_Tahoe": 153,
        "macOS_Sequoia": 92,
        "Windows_11": 23,
        "Windows_10": 22
      },
      contextual: {
        contextual: 164,
        non_contextual: 126
      }
    }
  },

  // ANIMATION SUB-FEATURES (Total: 1845) - 3 sub-features
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "animation",
    sub_feature_id: "exploded-views",
    sub_feature_name: "Creation of exploded views",
    tag: "op-f360-animation",
    category: "Documentation & Visualization",
    total_count: 922,
    distributions: {
      resolutions: {
        "1920x1200": 135,
        "1710x1112": 207,
        "1470x956": 312,
        "1280x832": 195,
        "1024x666": 73
      },
      os_types: {
        "macOS_Tahoe": 486,
        "macOS_Sequoia": 292,
        "Windows_11": 73,
        "Windows_10": 71
      },
      contextual: {
        contextual: 523,
        non_contextual: 399
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "animation",
    sub_feature_id: "assembly-sequences",
    sub_feature_name: "assembly sequences",
    tag: "op-f360-animation",
    category: "Documentation & Visualization",
    total_count: 553,
    distributions: {
      resolutions: {
        "1920x1200": 81,
        "1710x1112": 124,
        "1470x956": 187,
        "1280x832": 117,
        "1024x666": 44
      },
      os_types: {
        "macOS_Tahoe": 292,
        "macOS_Sequoia": 175,
        "Windows_11": 44,
        "Windows_10": 42
      },
      contextual: {
        contextual: 314,
        non_contextual: 239
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250721",
    feature_id: "animation",
    sub_feature_id: "motion-studies",
    sub_feature_name: "motion studies",
    tag: "op-f360-animation",
    category: "Documentation & Visualization",
    total_count: 370,
    distributions: {
      resolutions: {
        "1920x1200": 54,
        "1710x1112": 83,
        "1470x956": 125,
        "1280x832": 78,
        "1024x666": 30
      },
      os_types: {
        "macOS_Tahoe": 195,
        "macOS_Sequoia": 117,
        "Windows_11": 29,
        "Windows_10": 29
      },
      contextual: {
        contextual: 210,
        non_contextual: 160
      }
    }
  }
];


const UploadSubFeaturesComponent = () => {
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const handleUpload = async () => {
    setStatus('loading');
    setMessage('Uploading sub-features...');

    try {
      // Get a new write batch
      const batch = writeBatch(db);

      // Check if the data exceeds Firestore's 500-operation limit for a single batch
      if (fusion360SubFeatures.length > 500) {
        throw new Error("Data contains more than 500 items, exceeding the batch limit. This would require multiple batches.");
      }

      fusion360SubFeatures.forEach(subFeature => {
        // 1. Construct the custom document ID
        const docId = `${subFeature.tool_id}-${subFeature.cycle_id}-${subFeature.feature_id}-${subFeature.sub_feature_id}`;
        
        // 2. Create a reference to the new document location
        // NOTE: New collection name as requested
        const docRef = doc(db, "data-progression-subfeaturewise", docId);
        
        // 3. Add the 'set' operation to the batch
        batch.set(docRef, subFeature);
      });

      // 4. Commit the batch to Firestore
      await batch.commit();

      setStatus('success');
      setMessage(`✅ Successfully uploaded ${fusion360SubFeatures.length} sub-features.`);

    } catch (error) {
      console.error("❌ Error uploading sub-features:", error);
      setStatus('error');
      setMessage(`❌ Error: ${error instanceof Error ? error.message : 'An unknown error occurred'}`);
    }
  };

  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif' }}>
      <h2>Upload Sub-Feature Data</h2>
      <p>
        Click the button to upload <strong>{fusion360SubFeatures.length}</strong> sub-feature records to the 
        <code>'data-progression-subfeaturewise'</code> collection.
      </p>
      
      <button 
        onClick={handleUpload} 
        disabled={status === 'loading'}
        style={{ 
          padding: '10px 20px', 
          fontSize: '16px', 
          cursor: status === 'loading' ? 'not-allowed' : 'pointer' 
        }}
      >
        {status === 'loading' ? 'Uploading...' : 'Upload All Sub-Features'}
      </button>

      {status !== 'idle' && (
        <p style={{ 
          marginTop: '15px', 
          color: status === 'error' ? 'red' : 'green' 
        }}>
          {message}
        </p>
      )}
    </div>
  );
};

export default UploadSubFeaturesComponent;



