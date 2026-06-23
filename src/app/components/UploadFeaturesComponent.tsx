// src/components/UploadSubFeaturesComponent.tsx
import { useState } from 'react';
import { doc, writeBatch } from "firebase/firestore";
import { db } from "../utils/init-firebase"; // Make sure this path is correct

// The complete array of sub-feature data
export const fusion360SubFeatures = [
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "sketching",
    sub_feature_id: "2d-sketching",
    sub_feature_name: "2D sketching",
    tag: "op-f360-sketching",
    category: "Design & 3D Modeling",
    total_count: 3977,
    distributions: {
      resolutions: {
        "1920x1200": 588,
        "1710x1112": 900,
        "1470x956": 1390,
        "1280x832": 818,
        "1024x666": 281
      },
      os_types: {
        "macOS_Tahoe": 2147,
        "macOS_Sequoia": 1211,
        "Windows_11": 316,
        "Windows_10": 303
      },
      contextual: {
        contextual: 2352,
        non_contextual: 1625
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "sketching",
    sub_feature_id: "constraints",
    sub_feature_name: "constraints",
    tag: "op-f360-sketching",
    category: "Design & 3D Modeling",
    total_count: 2922,
    distributions: {
      resolutions: {
        "1920x1200": 417,
        "1710x1112": 623,
        "1470x956": 1028,
        "1280x832": 613,
        "1024x666": 241
      },
      os_types: {
        "macOS_Tahoe": 1509,
        "macOS_Sequoia": 929,
        "Windows_11": 232,
        "Windows_10": 252
      },
      contextual: {
        contextual: 1603,
        non_contextual: 1319
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "sketching",
    sub_feature_id: "dimensions",
    sub_feature_name: "dimensions",
    tag: "op-f360-sketching",
    category: "Design & 3D Modeling",
    total_count: 2655,
    distributions: {
      resolutions: {
        "1920x1200": 389,
        "1710x1112": 595,
        "1470x956": 928,
        "1280x832": 524,
        "1024x666": 219
      },
      os_types: {
        "macOS_Tahoe": 1458,
        "macOS_Sequoia": 810,
        "Windows_11": 192,
        "Windows_10": 195
      },
      contextual: {
        contextual: 1534,
        non_contextual: 1121
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "sketching",
    sub_feature_id: "splines",
    sub_feature_name: "splines",
    tag: "op-f360-sketching",
    category: "Design & 3D Modeling",
    total_count: 2124,
    distributions: {
      resolutions: {
        "1920x1200": 319,
        "1710x1112": 431,
        "1470x956": 755,
        "1280x832": 466,
        "1024x666": 153
      },
      os_types: {
        "macOS_Tahoe": 1127,
        "macOS_Sequoia": 698,
        "Windows_11": 150,
        "Windows_10": 149
      },
      contextual: {
        contextual: 1242,
        non_contextual: 882
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "sketching",
    sub_feature_id: "text",
    sub_feature_name: "text",
    tag: "op-f360-sketching",
    category: "Design & 3D Modeling",
    total_count: 928,
    distributions: {
      resolutions: {
        "1920x1200": 136,
        "1710x1112": 196,
        "1470x956": 325,
        "1280x832": 193,
        "1024x666": 78
      },
      os_types: {
        "macOS_Tahoe": 483,
        "macOS_Sequoia": 290,
        "Windows_11": 82,
        "Windows_10": 73
      },
      contextual: {
        contextual: 523,
        non_contextual: 405
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "sketching",
    sub_feature_id: "project-geometry",
    sub_feature_name: "project geometry",
    tag: "op-f360-sketching",
    category: "Design & 3D Modeling",
    total_count: 665,
    distributions: {
      resolutions: {
        "1920x1200": 103,
        "1710x1112": 165,
        "1470x956": 207,
        "1280x832": 133,
        "1024x666": 57
      },
      os_types: {
        "macOS_Tahoe": 356,
        "macOS_Sequoia": 201,
        "Windows_11": 49,
        "Windows_10": 59
      },
      contextual: {
        contextual: 390,
        non_contextual: 275
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "parametric-modeling",
    sub_feature_id: "history-based-modeling",
    sub_feature_name: "History-based feature modeling (extrude, revolve, sweep, loft)",
    tag: "op-f360-para-modelling",
    category: "Design & 3D Modeling",
    total_count: 7756,
    distributions: {
      resolutions: {
        "1920x1200": 1113,
        "1710x1112": 1733,
        "1470x956": 2710,
        "1280x832": 1640,
        "1024x666": 560
      },
      os_types: {
        "macOS_Tahoe": 3744,
        "macOS_Sequoia": 2641,
        "Windows_11": 674,
        "Windows_10": 697
      },
      contextual: {
        contextual: 4281,
        non_contextual: 3475
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "parametric-modeling",
    sub_feature_id: "parameters",
    sub_feature_name: "parameters",
    tag: "op-f360-para-modelling",
    category: "Design & 3D Modeling",
    total_count: 2214,
    distributions: {
      resolutions: {
        "1920x1200": 340,
        "1710x1112": 494,
        "1470x956": 703,
        "1280x832": 485,
        "1024x666": 192
      },
      os_types: {
        "macOS_Tahoe": 1180,
        "macOS_Sequoia": 727,
        "Windows_11": 150,
        "Windows_10": 157
      },
      contextual: {
        contextual: 1251,
        non_contextual: 963
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "parametric-modeling",
    sub_feature_id: "equations",
    sub_feature_name: "equations",
    tag: "op-f360-para-modelling",
    category: "Design & 3D Modeling",
    total_count: 1108,
    distributions: {
      resolutions: {
        "1920x1200": 155,
        "1710x1112": 246,
        "1470x956": 360,
        "1280x832": 248,
        "1024x666": 99
      },
      os_types: {
        "macOS_Tahoe": 596,
        "macOS_Sequoia": 328,
        "Windows_11": 97,
        "Windows_10": 87
      },
      contextual: {
        contextual: 632,
        non_contextual: 476
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "freeform-modeling",
    sub_feature_id: "t-spline-sculpting",
    sub_feature_name: "T-Spline sculpting for creating complex organic shapes and surfaces",
    tag: "op-f360-freeform-modelling",
    category: "Design & 3D Modeling",
    total_count: 9343,
    distributions: {
      resolutions: {
        "1920x1200": 1400,
        "1710x1112": 2227,
        "1470x956": 3111,
        "1280x832": 1928,
        "1024x666": 677
      },
      os_types: {
        "macOS_Tahoe": 4757,
        "macOS_Sequoia": 2793,
        "Windows_11": 912,
        "Windows_10": 881
      },
      contextual: {
        contextual: 5515,
        non_contextual: 3828
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "surface-modeling",
    sub_feature_id: "advanced-surfacing-tools",
    sub_feature_name: "Advanced surfacing tools for creating and editing complex surfaces (patch, loft, etc.)",
    tag: "op-f360-surface-modelling",
    category: "Design & 3D Modeling",
    total_count: 8850,
    distributions: {
      resolutions: {
        "1920x1200": 1203,
        "1710x1112": 1997,
        "1470x956": 3072,
        "1280x832": 1921,
        "1024x666": 657
      },
      os_types: {
        "macOS_Tahoe": 4765,
        "macOS_Sequoia": 2650,
        "Windows_11": 710,
        "Windows_10": 725
      },
      contextual: {
        contextual: 5177,
        non_contextual: 3673
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "direct-modeling",
    sub_feature_id: "push-pull-move-face",
    sub_feature_name: "Push-pull and move-face functionalities for quick edits of both native and imported geometry",
    tag: "op-f360-direct-modelling",
    category: "Design & 3D Modeling",
    total_count: 7490,
    distributions: {
      resolutions: {
        "1920x1200": 1142,
        "1710x1112": 1753,
        "1470x956": 2508,
        "1280x832": 1508,
        "1024x666": 579
      },
      os_types: {
        "macOS_Tahoe": 3866,
        "macOS_Sequoia": 2368,
        "Windows_11": 589,
        "Windows_10": 667
      },
      contextual: {
        contextual: 4253,
        non_contextual: 3237
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "assembly-modeling",
    sub_feature_id: "bottom-up-top-down-design",
    sub_feature_name: "Bottom-up and top-down assembly design",
    tag: "op-f360-assembly-modelling",
    category: "Design & 3D Modeling",
    total_count: 4675,
    distributions: {
      resolutions: {
        "1920x1200": 723,
        "1710x1112": 1112,
        "1470x956": 1534,
        "1280x832": 989,
        "1024x666": 317
      },
      os_types: {
        "macOS_Tahoe": 2329,
        "macOS_Sequoia": 1595,
        "Windows_11": 375,
        "Windows_10": 376
      },
      contextual: {
        contextual: 2834,
        non_contextual: 1841
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "assembly-modeling",
    sub_feature_id: "joints-motion-studies",
    sub_feature_name: "joints and motion studies",
    tag: "op-f360-assembly-modelling",
    category: "Design & 3D Modeling",
    total_count: 3631,
    distributions: {
      resolutions: {
        "1920x1200": 594,
        "1710x1112": 762,
        "1470x956": 1253,
        "1280x832": 735,
        "1024x666": 287
      },
      os_types: {
        "macOS_Tahoe": 2034,
        "macOS_Sequoia": 1107,
        "Windows_11": 217,
        "Windows_10": 273
      },
      contextual: {
        contextual: 1894,
        non_contextual: 1737
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "assembly-modeling",
    sub_feature_id: "component-management",
    sub_feature_name: "component management",
    tag: "op-f360-assembly-modelling",
    category: "Design & 3D Modeling",
    total_count: 2080,
    distributions: {
      resolutions: {
        "1920x1200": 289,
        "1710x1112": 486,
        "1470x956": 727,
        "1280x832": 420,
        "1024x666": 158
      },
      os_types: {
        "macOS_Tahoe": 1163,
        "macOS_Sequoia": 643,
        "Windows_11": 125,
        "Windows_10": 149
      },
      contextual: {
        contextual: 1188,
        non_contextual: 892
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "sheet-metal",
    sub_feature_id: "creating-unfolding-tools",
    sub_feature_name: "Tools for creating and unfolding sheet metal components",
    tag: "op-f360-sheet-metal",
    category: "Design & 3D Modeling",
    total_count: 3473,
    distributions: {
      resolutions: {
        "1920x1200": 530,
        "1710x1112": 793,
        "1470x956": 1125,
        "1280x832": 725,
        "1024x666": 300
      },
      os_types: {
        "macOS_Tahoe": 1888,
        "macOS_Sequoia": 1039,
        "Windows_11": 266,
        "Windows_10": 280
      },
      contextual: {
        contextual: 1957,
        non_contextual: 1516
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "sheet-metal",
    sub_feature_id: "flange",
    sub_feature_name: "flange",
    tag: "op-f360-sheet-metal",
    category: "Design & 3D Modeling",
    total_count: 2605,
    distributions: {
      resolutions: {
        "1920x1200": 327,
        "1710x1112": 625,
        "1470x956": 885,
        "1280x832": 576,
        "1024x666": 192
      },
      os_types: {
        "macOS_Tahoe": 1405,
        "macOS_Sequoia": 838,
        "Windows_11": 186,
        "Windows_10": 176
      },
      contextual: {
        contextual: 1467,
        non_contextual: 1138
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "sheet-metal",
    sub_feature_id: "bend",
    sub_feature_name: "bend",
    tag: "op-f360-sheet-metal",
    category: "Design & 3D Modeling",
    total_count: 1735,
    distributions: {
      resolutions: {
        "1920x1200": 243,
        "1710x1112": 374,
        "1470x956": 584,
        "1280x832": 396,
        "1024x666": 138
      },
      os_types: {
        "macOS_Tahoe": 846,
        "macOS_Sequoia": 593,
        "Windows_11": 152,
        "Windows_10": 144
      },
      contextual: {
        contextual: 949,
        non_contextual: 786
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "sheet-metal",
    sub_feature_id: "flat-pattern-creation",
    sub_feature_name: "flat pattern creation",
    tag: "op-f360-sheet-metal",
    category: "Design & 3D Modeling",
    total_count: 867,
    distributions: {
      resolutions: {
        "1920x1200": 134,
        "1710x1112": 178,
        "1470x956": 276,
        "1280x832": 199,
        "1024x666": 80
      },
      os_types: {
        "macOS_Tahoe": 435,
        "macOS_Sequoia": 268,
        "Windows_11": 91,
        "Windows_10": 73
      },
      contextual: {
        contextual: 504,
        non_contextual: 363
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "mesh-modeling",
    sub_feature_id: "repairing-mesh",
    sub_feature_name: "Tools for repairing mesh files (STL, OBJ)",
    tag: "op-f360-mesh-modelling",
    category: "Design & 3D Modeling",
    total_count: 2795,
    distributions: {
      resolutions: {
        "1920x1200": 440,
        "1710x1112": 647,
        "1470x956": 914,
        "1280x832": 554,
        "1024x666": 240
      },
      os_types: {
        "macOS_Tahoe": 1408,
        "macOS_Sequoia": 904,
        "Windows_11": 240,
        "Windows_10": 243
      },
      contextual: {
        contextual: 1642,
        non_contextual: 1153
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "mesh-modeling",
    sub_feature_id: "editing-mesh",
    sub_feature_name: "editing mesh files",
    tag: "op-f360-mesh-modelling",
    category: "Design & 3D Modeling",
    total_count: 2223,
    distributions: {
      resolutions: {
        "1920x1200": 334,
        "1710x1112": 527,
        "1470x956": 745,
        "1280x832": 438,
        "1024x666": 179
      },
      os_types: {
        "macOS_Tahoe": 1109,
        "macOS_Sequoia": 767,
        "Windows_11": 181,
        "Windows_10": 166
      },
      contextual: {
        contextual: 1254,
        non_contextual: 969
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "mesh-modeling",
    sub_feature_id: "manipulating-mesh",
    sub_feature_name: "manipulating mesh files",
    tag: "op-f360-mesh-modelling",
    category: "Design & 3D Modeling",
    total_count: 1652,
    distributions: {
      resolutions: {
        "1920x1200": 232,
        "1710x1112": 340,
        "1470x956": 601,
        "1280x832": 347,
        "1024x666": 132
      },
      os_types: {
        "macOS_Tahoe": 824,
        "macOS_Sequoia": 507,
        "Windows_11": 158,
        "Windows_10": 163
      },
      contextual: {
        contextual: 897,
        non_contextual: 755
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "generative-design",
    sub_feature_id: "ai-powered-design-exploration",
    sub_feature_name: "AI-powered design exploration to generate multiple design outcomes based on constraints and manufacturing processes",
    tag: "op-f360-generative-design",
    category: "Engineering & Simulation",
    total_count: 4327,
    distributions: {
      resolutions: {
        "1920x1200": 658,
        "1710x1112": 977,
        "1470x956": 1470,
        "1280x832": 887,
        "1024x666": 335
      },
      os_types: {
        "macOS_Tahoe": 2182,
        "macOS_Sequoia": 1454,
        "Windows_11": 374,
        "Windows_10": 317
      },
      contextual: {
        contextual: 2373,
        non_contextual: 1954
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "simulation",
    sub_feature_id: "static-stress-analysis",
    sub_feature_name: "Static and non-linear stress analysis",
    tag: "op-f360-simulation-fea",
    category: "Engineering & Simulation",
    total_count: 2422,
    distributions: {
      resolutions: {
        "1920x1200": 383,
        "1710x1112": 501,
        "1470x956": 801,
        "1280x832": 533,
        "1024x666": 204
      },
      os_types: {
        "macOS_Tahoe": 1242,
        "macOS_Sequoia": 736,
        "Windows_11": 229,
        "Windows_10": 215
      },
      contextual: {
        contextual: 1410,
        non_contextual: 1012
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "simulation",
    sub_feature_id: "modal-frequency",
    sub_feature_name: "modal frequency",
    tag: "op-f360-simulation-fea",
    category: "Engineering & Simulation",
    total_count: 1615,
    distributions: {
      resolutions: {
        "1920x1200": 211,
        "1710x1112": 382,
        "1470x956": 564,
        "1280x832": 349,
        "1024x666": 109
      },
      os_types: {
        "macOS_Tahoe": 833,
        "macOS_Sequoia": 512,
        "Windows_11": 138,
        "Windows_10": 132
      },
      contextual: {
        contextual: 850,
        non_contextual: 765
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "simulation",
    sub_feature_id: "thermal-analysis",
    sub_feature_name: "thermal and thermal stress analysis",
    tag: "op-f360-simulation-fea",
    category: "Engineering & Simulation",
    total_count: 861,
    distributions: {
      resolutions: {
        "1920x1200": 122,
        "1710x1112": 211,
        "1470x956": 277,
        "1280x832": 180,
        "1024x666": 71
      },
      os_types: {
        "macOS_Tahoe": 467,
        "macOS_Sequoia": 270,
        "Windows_11": 70,
        "Windows_10": 54
      },
      contextual: {
        contextual: 513,
        non_contextual: 348
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "simulation",
    sub_feature_id: "structural-buckling",
    sub_feature_name: "structural buckling",
    tag: "op-f360-simulation-fea",
    category: "Engineering & Simulation",
    total_count: 483,
    distributions: {
      resolutions: {
        "1920x1200": 76,
        "1710x1112": 110,
        "1470x956": 161,
        "1280x832": 104,
        "1024x666": 32
      },
      os_types: {
        "macOS_Tahoe": 239,
        "macOS_Sequoia": 149,
        "Windows_11": 46,
        "Windows_10": 49
      },
      contextual: {
        contextual: 276,
        non_contextual: 207
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "electronics-cooling",
    sub_feature_id: "heat-dissipation-simulation",
    sub_feature_name: "Simulation tools to analyze and manage heat dissipation in electronic components",
    tag: "op-f360-electronics-cooling",
    category: "Engineering & Simulation",
    total_count: 3277,
    distributions: {
      resolutions: {
        "1920x1200": 491,
        "1710x1112": 711,
        "1470x956": 1054,
        "1280x832": 753,
        "1024x666": 268
      },
      os_types: {
        "macOS_Tahoe": 1716,
        "macOS_Sequoia": 1011,
        "Windows_11": 265,
        "Windows_10": 285
      },
      contextual: {
        contextual: 1923,
        non_contextual: 1354
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "event-simulation",
    sub_feature_id: "impact-analysis",
    sub_feature_name: "Analysis of how a design withstands impacts and other dynamic events",
    tag: "op-f360-event-simulation",
    category: "Engineering & Simulation",
    total_count: 4991,
    distributions: {
      resolutions: {
        "1920x1200": 737,
        "1710x1112": 1109,
        "1470x956": 1597,
        "1280x832": 1102,
        "1024x666": 446
      },
      os_types: {
        "macOS_Tahoe": 2689,
        "macOS_Sequoia": 1526,
        "Windows_11": 396,
        "Windows_10": 380
      },
      contextual: {
        contextual: 2787,
        non_contextual: 2204
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "shape-optimization",
    sub_feature_id: "topology-optimization",
    sub_feature_name: "Topology optimization to lighten components while maintaining structural integrity",
    tag: "op-f360-shape-optimization",
    category: "Engineering & Simulation",
    total_count: 2792,
    distributions: {
      resolutions: {
        "1920x1200": 373,
        "1710x1112": 656,
        "1470x956": 975,
        "1280x832": 584,
        "1024x666": 204
      },
      os_types: {
        "macOS_Tahoe": 1456,
        "macOS_Sequoia": 842,
        "Windows_11": 260,
        "Windows_10": 234
      },
      contextual: {
        contextual: 1588,
        non_contextual: 1204
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "schematic-design",
    sub_feature_id: "logical-electronic-schematics",
    sub_feature_name: "Creation of logical electronic schematics with a comprehensive library of components",
    tag: "op-f360-schematic-design",
    category: "Electronics (ECAD)",
    total_count: 4000,
    distributions: {
      resolutions: {
        "1920x1200": 588,
        "1710x1112": 960,
        "1470x956": 1253,
        "1280x832": 856,
        "1024x666": 343
      },
      os_types: {
        "macOS_Tahoe": 2057,
        "macOS_Sequoia": 1218,
        "Windows_11": 343,
        "Windows_10": 382
      },
      contextual: {
        contextual: 2133,
        non_contextual: 1867
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "pcb-layout",
    sub_feature_id: "2d-3d-pcb-design",
    sub_feature_name: "2D and 3D printed circuit board layout and design",
    tag: "op-f360-pcb-layout",
    category: "Electronics (ECAD)",
    total_count: 2831,
    distributions: {
      resolutions: {
        "1920x1200": 418,
        "1710x1112": 596,
        "1470x956": 1014,
        "1280x832": 582,
        "1024x666": 221
      },
      os_types: {
        "macOS_Tahoe": 1581,
        "macOS_Sequoia": 927,
        "Windows_11": 170,
        "Windows_10": 153
      },
      contextual: {
        contextual: 1650,
        non_contextual: 1181
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "component-libraries",
    sub_feature_id: "electronic-components-library",
    sub_feature_name: "Access to a vast library of electronic components and the ability to create custom parts",
    tag: "op-f360-component-libraries",
    category: "Electronics (ECAD)",
    total_count: 3293,
    distributions: {
      resolutions: {
        "1920x1200": 436,
        "1710x1112": 722,
        "1470x956": 1118,
        "1280x832": 743,
        "1024x666": 274
      },
      os_types: {
        "macOS_Tahoe": 1847,
        "macOS_Sequoia": 1073,
        "Windows_11": 198,
        "Windows_10": 175
      },
      contextual: {
        contextual: 1969,
        non_contextual: 1324
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "mcad-ecad-integration",
    sub_feature_id: "mechanical-electronic-integration",
    sub_feature_name: "Seamless integration between mechanical and electronic designs to ensure proper fit and form",
    tag: "op-f360-mcad-ecad-integration",
    category: "Electronics (ECAD)",
    total_count: 2418,
    distributions: {
      resolutions: {
        "1920x1200": 350,
        "1710x1112": 545,
        "1470x956": 871,
        "1280x832": 488,
        "1024x666": 164
      },
      os_types: {
        "macOS_Tahoe": 1234,
        "macOS_Sequoia": 823,
        "Windows_11": 178,
        "Windows_10": 183
      },
      contextual: {
        contextual: 1416,
        non_contextual: 1002
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "spice-simulation",
    sub_feature_id: "electronic-circuit-simulation",
    sub_feature_name: "Simulation of electronic circuit behavior to validate performance",
    tag: "op-f360-spice-simulation",
    category: "Electronics (ECAD)",
    total_count: 3986,
    distributions: {
      resolutions: {
        "1920x1200": 540,
        "1710x1112": 867,
        "1470x956": 1409,
        "1280x832": 887,
        "1024x666": 283
      },
      os_types: {
        "macOS_Tahoe": 2162,
        "macOS_Sequoia": 1189,
        "Windows_11": 310,
        "Windows_10": 325
      },
      contextual: {
        contextual: 2409,
        non_contextual: 1577
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "axis-milling",
    sub_feature_id: "standard-cnc-toolpath",
    sub_feature_name: "Toolpath generation for standard CNC machining operations",
    tag: "op-f360-axis-milling",
    category: "Manufacturing (CAM)",
    total_count: 3243,
    distributions: {
      resolutions: {
        "1920x1200": 511,
        "1710x1112": 752,
        "1470x956": 990,
        "1280x832": 738,
        "1024x666": 252
      },
      os_types: {
        "macOS_Tahoe": 1698,
        "macOS_Sequoia": 1016,
        "Windows_11": 264,
        "Windows_10": 265
      },
      contextual: {
        contextual: 1893,
        non_contextual: 1350
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "axis-milling",
    sub_feature_id: "multi-axis-toolpath",
    sub_feature_name: "Simultaneous multi-axis toolpaths for machining complex geometries",
    tag: "op-f360-axis-milling",
    category: "Manufacturing (CAM)",
    total_count: 2161,
    distributions: {
      resolutions: {
        "1920x1200": 295,
        "1710x1112": 453,
        "1470x956": 772,
        "1280x832": 465,
        "1024x666": 176
      },
      os_types: {
        "macOS_Tahoe": 1197,
        "macOS_Sequoia": 688,
        "Windows_11": 149,
        "Windows_10": 127
      },
      contextual: {
        contextual: 1247,
        non_contextual: 914
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "turning",
    sub_feature_id: "lathe-toolpath",
    sub_feature_name: "Toolpath generation for lathes and turning centers",
    tag: "op-f360-turning",
    category: "Manufacturing (CAM)",
    total_count: 4307,
    distributions: {
      resolutions: {
        "1920x1200": 699,
        "1710x1112": 921,
        "1470x956": 1456,
        "1280x832": 916,
        "1024x666": 315
      },
      os_types: {
        "macOS_Tahoe": 2387,
        "macOS_Sequoia": 1409,
        "Windows_11": 257,
        "Windows_10": 254
      },
      contextual: {
        contextual: 2420,
        non_contextual: 1887
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "additive-manufacturing",
    sub_feature_id: "fff-toolpath",
    sub_feature_name: "Fused Filament Fabrication (FFF) toolpath generation and simulation",
    tag: "op-f360-additive-manufacturing",
    category: "Manufacturing (CAM)",
    total_count: 1772,
    distributions: {
      resolutions: {
        "1920x1200": 264,
        "1710x1112": 380,
        "1470x956": 584,
        "1280x832": 402,
        "1024x666": 142
      },
      os_types: {
        "macOS_Tahoe": 886,
        "macOS_Sequoia": 544,
        "Windows_11": 160,
        "Windows_10": 182
      },
      contextual: {
        contextual: 1008,
        non_contextual: 764
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "additive-manufacturing",
    sub_feature_id: "sls-toolpath",
    sub_feature_name: "Selective Laser Sintering (SLS) toolpath generation and simulation",
    tag: "op-f360-additive-manufacturing",
    category: "Manufacturing (CAM)",
    total_count: 1181,
    distributions: {
      resolutions: {
        "1920x1200": 183,
        "1710x1112": 255,
        "1470x956": 394,
        "1280x832": 262,
        "1024x666": 87
      },
      os_types: {
        "macOS_Tahoe": 591,
        "macOS_Sequoia": 385,
        "Windows_11": 102,
        "Windows_10": 103
      },
      contextual: {
        contextual: 629,
        non_contextual: 552
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "nesting-fabrication",
    sub_feature_id: "automatic-arrangement",
    sub_feature_name: "Automatic arrangement of parts on a sheet for optimal material usage",
    tag: "op-f360-nesting-fabrication",
    category: "Manufacturing (CAM)",
    total_count: 4982,
    distributions: {
      resolutions: {
        "1920x1200": 687,
        "1710x1112": 1180,
        "1470x956": 1802,
        "1280x832": 939,
        "1024x666": 374
      },
      os_types: {
        "macOS_Tahoe": 2543,
        "macOS_Sequoia": 1497,
        "Windows_11": 495,
        "Windows_10": 447
      },
      contextual: {
        contextual: 2735,
        non_contextual: 2247
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "probing-inspection",
    sub_feature_id: "measurement-verification",
    sub_feature_name: "In-process measurement and quality verification",
    tag: "op-f360-probing-inspection",
    category: "Manufacturing (CAM)",
    total_count: 4239,
    distributions: {
      resolutions: {
        "1920x1200": 659,
        "1710x1112": 877,
        "1470x956": 1362,
        "1280x832": 967,
        "1024x666": 374
      },
      os_types: {
        "macOS_Tahoe": 2068,
        "macOS_Sequoia": 1399,
        "Windows_11": 370,
        "Windows_10": 402
      },
      contextual: {
        contextual: 2388,
        non_contextual: 1851
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "cloud-collaboration",
    sub_feature_id: "real-time-sharing",
    sub_feature_name: "Real-time project sharing",
    tag: "op-f360-cloud-collaboration",
    category: "Data Management & Collaboration",
    total_count: 1737,
    distributions: {
      resolutions: {
        "1920x1200": 253,
        "1710x1112": 387,
        "1470x956": 575,
        "1280x832": 383,
        "1024x666": 139
      },
      os_types: {
        "macOS_Tahoe": 895,
        "macOS_Sequoia": 564,
        "Windows_11": 138,
        "Windows_10": 140
      },
      contextual: {
        contextual: 989,
        non_contextual: 748
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "cloud-collaboration",
    sub_feature_id: "version-control",
    sub_feature_name: "version control",
    tag: "op-f360-cloud-collaboration",
    category: "Data Management & Collaboration",
    total_count: 1042,
    distributions: {
      resolutions: {
        "1920x1200": 159,
        "1710x1112": 237,
        "1470x956": 328,
        "1280x832": 237,
        "1024x666": 81
      },
      os_types: {
        "macOS_Tahoe": 583,
        "macOS_Sequoia": 298,
        "Windows_11": 73,
        "Windows_10": 88
      },
      contextual: {
        contextual: 575,
        non_contextual: 467
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "cloud-collaboration",
    sub_feature_id: "commenting",
    sub_feature_name: "commenting for team collaboration",
    tag: "op-f360-cloud-collaboration",
    category: "Data Management & Collaboration",
    total_count: 696,
    distributions: {
      resolutions: {
        "1920x1200": 105,
        "1710x1112": 138,
        "1470x956": 243,
        "1280x832": 158,
        "1024x666": 52
      },
      os_types: {
        "macOS_Tahoe": 348,
        "macOS_Sequoia": 240,
        "Windows_11": 56,
        "Windows_10": 52
      },
      contextual: {
        contextual: 395,
        non_contextual: 301
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "data-management",
    sub_feature_id: "project-organization",
    sub_feature_name: "Integrated project and data organization within the Fusion 360 environment",
    tag: "op-f360-data-management",
    category: "Data Management & Collaboration",
    total_count: 1592,
    distributions: {
      resolutions: {
        "1920x1200": 226,
        "1710x1112": 349,
        "1470x956": 547,
        "1280x832": 342,
        "1024x666": 128
      },
      os_types: {
        "macOS_Tahoe": 809,
        "macOS_Sequoia": 543,
        "Windows_11": 118,
        "Windows_10": 122
      },
      contextual: {
        contextual: 852,
        non_contextual: 740
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "data-management",
    sub_feature_id: "inspect",
    sub_feature_name: "Inspect",
    tag: "op-f360-data-management",
    category: "Data Management & Collaboration",
    total_count: 1056,
    distributions: {
      resolutions: {
        "1920x1200": 164,
        "1710x1112": 217,
        "1470x956": 371,
        "1280x832": 221,
        "1024x666": 83
      },
      os_types: {
        "macOS_Tahoe": 570,
        "macOS_Sequoia": 334,
        "Windows_11": 76,
        "Windows_10": 76
      },
      contextual: {
        contextual: 584,
        non_contextual: 472
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "file-import-export",
    sub_feature_id: "industry-standard-formats",
    sub_feature_name: "Support for a wide range of industry-standard file formats (STEP, IGES, STL, DWG, etc.)",
    tag: "op-f360-file-import-export",
    category: "Data Management & Collaboration",
    total_count: 3036,
    distributions: {
      resolutions: {
        "1920x1200": 477,
        "1710x1112": 717,
        "1470x956": 967,
        "1280x832": 621,
        "1024x666": 254
      },
      os_types: {
        "macOS_Tahoe": 1617,
        "macOS_Sequoia": 916,
        "Windows_11": 231,
        "Windows_10": 272
      },
      contextual: {
        contextual: 1721,
        non_contextual: 1315
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "version-control",
    sub_feature_id: "design-versioning",
    sub_feature_name: "Automatic and manual versioning of designs to track changes and milestones",
    tag: "op-f360-version-control",
    category: "Data Management & Collaboration",
    total_count: 2010,
    distributions: {
      resolutions: {
        "1920x1200": 304,
        "1710x1112": 408,
        "1470x956": 706,
        "1280x832": 445,
        "1024x666": 147
      },
      os_types: {
        "macOS_Tahoe": 1004,
        "macOS_Sequoia": 635,
        "Windows_11": 189,
        "Windows_10": 182
      },
      contextual: {
        contextual: 1059,
        non_contextual: 951
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "settings",
    sub_feature_id: "settings",
    sub_feature_name: "Settings",
    tag: "op-f360-settings",
    category: "Data Management & Collaboration",
    total_count: 972,
    distributions: {
      resolutions: {
        "1920x1200": 137,
        "1710x1112": 216,
        "1470x956": 341,
        "1280x832": 202,
        "1024x666": 76
      },
      os_types: {
        "macOS_Tahoe": 544,
        "macOS_Sequoia": 293,
        "Windows_11": 69,
        "Windows_10": 66
      },
      contextual: {
        contextual: 554,
        non_contextual: 418
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "settings",
    sub_feature_id: "preferences",
    sub_feature_name: "Preferences",
    tag: "op-f360-settings",
    category: "Data Management & Collaboration",
    total_count: 810,
    distributions: {
      resolutions: {
        "1920x1200": 115,
        "1710x1112": 179,
        "1470x956": 260,
        "1280x832": 180,
        "1024x666": 76
      },
      os_types: {
        "macOS_Tahoe": 411,
        "macOS_Sequoia": 278,
        "Windows_11": 57,
        "Windows_10": 64
      },
      contextual: {
        contextual: 492,
        non_contextual: 318
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "settings",
    sub_feature_id: "viewport-appearance",
    sub_feature_name: "Viewport Appearance",
    tag: "op-f360-settings",
    category: "Data Management & Collaboration",
    total_count: 649,
    distributions: {
      resolutions: {
        "1920x1200": 95,
        "1710x1112": 136,
        "1470x956": 223,
        "1280x832": 141,
        "1024x666": 54
      },
      os_types: {
        "macOS_Tahoe": 343,
        "macOS_Sequoia": 191,
        "Windows_11": 55,
        "Windows_10": 60
      },
      contextual: {
        contextual: 351,
        non_contextual: 298
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "settings",
    sub_feature_id: "utility",
    sub_feature_name: "Utility",
    tag: "op-f360-settings",
    category: "Data Management & Collaboration",
    total_count: 811,
    distributions: {
      resolutions: {
        "1920x1200": 129,
        "1710x1112": 172,
        "1470x956": 257,
        "1280x832": 183,
        "1024x666": 70
      },
      os_types: {
        "macOS_Tahoe": 412,
        "macOS_Sequoia": 261,
        "Windows_11": 71,
        "Windows_10": 67
      },
      contextual: {
        contextual: 435,
        non_contextual: 376
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "2d-drawings",
    sub_feature_id: "associative-drawings",
    sub_feature_name: "Creation of associative 2D manufacturing drawings from 3D models",
    tag: "op-f360-2d-drawings",
    category: "Documentation & Visualization",
    total_count: 4357,
    distributions: {
      resolutions: {
        "1920x1200": 667,
        "1710x1112": 1000,
        "1470x956": 1473,
        "1280x832": 877,
        "1024x666": 340
      },
      os_types: {
        "macOS_Tahoe": 2346,
        "macOS_Sequoia": 1328,
        "Windows_11": 332,
        "Windows_10": 351
      },
      contextual: {
        contextual: 2302,
        non_contextual: 2055
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "rendering",
    sub_feature_id: "photorealistic-rendering",
    sub_feature_name: "Photorealistic rendering of designs with customizable materials",
    tag: "op-f360-rendering",
    category: "Documentation & Visualization",
    total_count: 2637,
    distributions: {
      resolutions: {
        "1920x1200": 405,
        "1710x1112": 565,
        "1470x956": 862,
        "1280x832": 580,
        "1024x666": 225
      },
      os_types: {
        "macOS_Tahoe": 1271,
        "macOS_Sequoia": 909,
        "Windows_11": 231,
        "Windows_10": 226
      },
      contextual: {
        contextual: 1456,
        non_contextual: 1181
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "rendering",
    sub_feature_id: "lighting",
    sub_feature_name: "lighting",
    tag: "op-f360-rendering",
    category: "Documentation & Visualization",
    total_count: 1317,
    distributions: {
      resolutions: {
        "1920x1200": 177,
        "1710x1112": 298,
        "1470x956": 433,
        "1280x832": 302,
        "1024x666": 107
      },
      os_types: {
        "macOS_Tahoe": 718,
        "macOS_Sequoia": 419,
        "Windows_11": 90,
        "Windows_10": 90
      },
      contextual: {
        contextual: 730,
        non_contextual: 587
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "rendering",
    sub_feature_id: "environments",
    sub_feature_name: "environments",
    tag: "op-f360-rendering",
    category: "Documentation & Visualization",
    total_count: 440,
    distributions: {
      resolutions: {
        "1920x1200": 59,
        "1710x1112": 103,
        "1470x956": 152,
        "1280x832": 91,
        "1024x666": 35
      },
      os_types: {
        "macOS_Tahoe": 220,
        "macOS_Sequoia": 135,
        "Windows_11": 43,
        "Windows_10": 42
      },
      contextual: {
        contextual: 253,
        non_contextual: 187
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "animation",
    sub_feature_id: "exploded-views",
    sub_feature_name: "Creation of exploded views",
    tag: "op-f360-animation",
    category: "Documentation & Visualization",
    total_count: 1401,
    distributions: {
      resolutions: {
        "1920x1200": 203,
        "1710x1112": 323,
        "1470x956": 456,
        "1280x832": 309,
        "1024x666": 110
      },
      os_types: {
        "macOS_Tahoe": 789,
        "macOS_Sequoia": 416,
        "Windows_11": 98,
        "Windows_10": 98
      },
      contextual: {
        contextual: 801,
        non_contextual: 600
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "animation",
    sub_feature_id: "assembly-sequences",
    sub_feature_name: "assembly sequences",
    tag: "op-f360-animation",
    category: "Documentation & Visualization",
    total_count: 840,
    distributions: {
      resolutions: {
        "1920x1200": 139,
        "1710x1112": 178,
        "1470x956": 271,
        "1280x832": 178,
        "1024x666": 74
      },
      os_types: {
        "macOS_Tahoe": 467,
        "macOS_Sequoia": 254,
        "Windows_11": 60,
        "Windows_10": 59
      },
      contextual: {
        contextual: 464,
        non_contextual: 376
      }
    }
  },
  {
    tool_id: "fusion-360",
    cycle_id: "ace-control-20250914",
    feature_id: "animation",
    sub_feature_id: "motion-studies",
    sub_feature_name: "motion studies",
    tag: "op-f360-animation",
    category: "Documentation & Visualization",
    total_count: 562,
    distributions: {
      resolutions: {
        "1920x1200": 79,
        "1710x1112": 137,
        "1470x956": 186,
        "1280x832": 114,
        "1024x666": 46
      },
      os_types: {
        "macOS_Tahoe": 269,
        "macOS_Sequoia": 198,
        "Windows_11": 46,
        "Windows_10": 49
      },
      contextual: {
        contextual: 318,
        non_contextual: 244
      }
    }
  },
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